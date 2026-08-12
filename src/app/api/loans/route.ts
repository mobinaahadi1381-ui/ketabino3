import { db } from "@/db";
import {
  loans,
  books,
  genres,
  authors,
  bookCopies,
  users,
  fines,
  reservations,
  notifications,
} from "@/db/schema";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getSessionFromReq, jsonErr, jsonOk } from "@/lib/auth";
import { getSystemConfig } from "@/lib/rules";
import { BizError } from "@/lib/biz-error";

export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// GET — user's loans (with dynamic fine preview for overdue items)
// ---------------------------------------------------------------------------
export async function GET(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  try {
    const config = await getSystemConfig();
    const rows = await db
      .select({
        id: loans.id,
        status: loans.status,
        borrowedAt: loans.borrowedAt,
        dueAt: loans.dueAt,
        returnedAt: loans.returnedAt,
        renewals: loans.renewals,
        bookId: books.id,
        title: books.title,
        author: authors.name,
        coverUrl: books.coverUrl,
        genre: genres.name,
        copyCode: bookCopies.code,
      })
      .from(loans)
      .innerJoin(books, eq(books.id, loans.bookId))
      .innerJoin(authors, eq(authors.id, books.authorId))
      .innerJoin(genres, eq(genres.id, books.genreId))
      .innerJoin(bookCopies, eq(bookCopies.id, loans.copyId))
      .where(and(eq(loans.userId, session.uid), sql`loans.status in ('active','overdue','returned')`))
      .orderBy(desc(loans.borrowedAt))
      .limit(50);

    const day = 86400000;
    const now = Date.now();
    const items = await Promise.all(
      rows.map(async (l) => {
        const dueMs = new Date(l.dueAt).getTime();
        let lateDays = 0;
        let dynamicFine = 0;
        if (l.status !== "returned" && dueMs < now) {
          lateDays = Math.max(1, Math.ceil((now - dueMs) / day));
          dynamicFine = lateDays * config.dailyFine;
        }
        // canRenew: no waiting reservations + below renew limit + not overdue
        let canRenew = false;
        if (l.status === "active" && l.renewals < config.renewLimit) {
          const [waiting] = await db
            .select({ c: sql<number>`count(*)::int` })
            .from(reservations)
            .where(
              and(
                eq(reservations.bookId, l.bookId),
                sql`${reservations.status} in ('waiting','ready')`
              )
            );
          canRenew = (waiting?.c ?? 0) === 0;
        }
        return { ...l, lateDays, dynamicFine, canRenew };
      })
    );

    return jsonOk({ items, config });
  } catch (e) {
    console.error("loans error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

// ---------------------------------------------------------------------------
// POST — borrow a book (atomic, race-safe)
// ---------------------------------------------------------------------------
export async function POST(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("برای امانت گرفتن کتاب ابتدا وارد حساب کاربری شوید.", 401);

  const body = await req.json().catch(() => null);
  const bookId = Number(body?.bookId);
  if (!Number.isFinite(bookId)) return jsonErr("کتاب نامعتبر است.");

  try {
    const config = await getSystemConfig();
    const day = 86400000;

    const result = await db.transaction(async (tx) => {
      // 1. User state
      const [user] = await tx.select().from(users).where(eq(users.id, session.uid)).limit(1);
      if (!user) throw new BizError("کاربر یافت نشد.", 404);
      if (user.status === "suspended")
        throw new BizError("حساب کاربری شما غیرفعال شده است و امکان امانت ندارید.");

      // 2. Book exists
      const [book] = await tx
        .select()
        .from(books)
        .where(eq(books.id, bookId))
        .for("update")
        .limit(1);
      if (!book) throw new BizError("کتاب یافت نشد.", 404);

      // 3. Unpaid fines block borrowing
      const unpaidFines = await tx
        .select({ c: sql<number>`count(*)::int` })
        .from(fines)
        .where(and(eq(fines.userId, session.uid), eq(fines.status, "unpaid")));
      if ((unpaidFines[0]?.c ?? 0) > 0)
        throw new BizError("برای امانت جدید ابتدا جریمه‌های پرداخت‌نشده خود را تسویه کنید.");

      // 4. Existing active loan of the same book
      const [existing] = await tx
        .select()
        .from(loans)
        .where(
          and(
            eq(loans.userId, session.uid),
            eq(loans.bookId, bookId),
            sql`${loans.status} in ('active','overdue')`
          )
        )
        .limit(1);
      if (existing) throw new BizError("شما همین کتاب را در امانت دارید و باید ابتدا آن را بازگردانید.");

      // 5. Borrow limit
      const activeCount = await tx
        .select({ c: sql<number>`count(*)::int` })
        .from(loans)
        .where(and(eq(loans.userId, session.uid), sql`${loans.status} in ('active','overdue')`));
      if ((activeCount[0]?.c ?? 0) >= config.maxActiveLoans)
        throw new BizError(`حداکثر امانت هم‌زمان ${config.maxActiveLoans} کتاب است. ابتدا یکی از کتاب‌ها را بازگردانید.`);

      // 6. Available copy — locked row prevents concurrent borrowing of the same copy
      const [copy] = await tx
        .select()
        .from(bookCopies)
        .where(and(eq(bookCopies.bookId, bookId), eq(bookCopies.status, "available")))
        .orderBy(asc(bookCopies.id))
        .for("update")
        .limit(1);
      if (!copy) {
        throw new BizError(
          "در حال حاضر همه نسخه‌های این کتاب امانت داده شده است. می‌توانید کتاب را رزرو کنید.",
          409
        );
      }

      // 7. Create the loan
      const dueAt = new Date(Date.now() + config.loanDays * day);
      await tx.insert(loans).values({
        userId: session.uid,
        bookId,
        copyId: copy.id,
        status: "active",
        borrowedAt: new Date(),
        dueAt,
      });

      // 8. Update copy + book counters
      await tx.update(bookCopies).set({ status: "borrowed" }).where(eq(bookCopies.id, copy.id));
      await tx
        .update(books)
        .set({
          availableCopies: sql`${books.availableCopies} - 1`,
          borrowedCopies: sql`${books.borrowedCopies} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(books.id, bookId));

      // 9. Fulfill the user's waiting reservation if any
      await tx
        .update(reservations)
        .set({ status: "fulfilled", fulfilledAt: new Date() })
        .where(
          and(
            eq(reservations.userId, session.uid),
            eq(reservations.bookId, bookId),
            sql`${reservations.status} in ('waiting','ready')`
          )
        );

      // 10. Notification
      await tx.insert(notifications).values({
        userId: session.uid,
        type: "loan",
        title: "امانت با موفقیت ثبت شد",
        message: `کتاب «${book.title}» به امانت شما ثبت شد. موعد بازگشت: ${dueAt.toLocaleDateString("fa-IR")}.`,
        bookId,
      });

      return { title: book.title, dueAt };
    });

    return jsonOk({
      message: "کتاب با موفقیت به امانت شما ثبت شد.",
      bookTitle: result.title,
      dueAt: result.dueAt,
    });
  } catch (e) {
    if (e instanceof BizError) return jsonErr(e.message, e.status);
    console.error("borrow error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
