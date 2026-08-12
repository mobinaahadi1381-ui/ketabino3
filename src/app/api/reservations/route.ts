import { db } from "@/db";
import {
  reservations,
  books,
  genres,
  authors,
  notifications,
  readingHistory,
} from "@/db/schema";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getSessionFromReq, jsonErr, jsonOk } from "@/lib/auth";
import { getSystemConfig } from "@/lib/rules";
import { BizError } from "@/lib/biz-error";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  try {
    const rows = await db
      .select({
        id: reservations.id,
        status: reservations.status,
        reservedAt: reservations.reservedAt,
        bookId: books.id,
        title: books.title,
        author: authors.name,
        coverUrl: books.coverUrl,
        genre: genres.name,
        availableCopies: books.availableCopies,
        totalCopies: books.totalCopies,
      })
      .from(reservations)
      .innerJoin(books, eq(books.id, reservations.bookId))
      .innerJoin(authors, eq(authors.id, books.authorId))
      .innerJoin(genres, eq(genres.id, books.genreId))
      .where(
        and(eq(reservations.userId, session.uid), sql`${reservations.status} in ('waiting','ready')`)
      )
      .orderBy(desc(reservations.reservedAt));

    // Queue position = number of waiting/ready reservations with equal or smaller id on the same book
    const items = await Promise.all(
      rows.map(async (r) => {
        const [pos] = await db
          .select({ c: sql<number>`count(*)::int` })
          .from(reservations)
          .where(
            and(
              eq(reservations.bookId, r.bookId),
              sql`${reservations.status} in ('waiting','ready')`,
              sql`${reservations.id} <= ${r.id}`
            )
          );
        return { ...r, queuePosition: pos?.c ?? 1 };
      })
    );

    return jsonOk({ items });
  } catch (e) {
    console.error("reservations error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function POST(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("برای رزرو کتاب ابتدا وارد حساب کاربری شوید.", 401);

  const body = await req.json().catch(() => null);
  const bookId = Number(body?.bookId);
  if (!Number.isFinite(bookId)) return jsonErr("کتاب نامعتبر است.");

  try {
    const config = await getSystemConfig();

    const result = await db.transaction(async (tx) => {
      const [book] = await tx.select().from(books).where(eq(books.id, bookId)).for("update").limit(1);
      if (!book) throw new BizError("کتاب یافت نشد.", 404);

      if (book.availableCopies > 0)
        throw new BizError("این کتاب هم‌اکنون نسخه موجود دارد؛ مستقیماً می‌توانید آن را امانت بگیرید.");

      const [dup] = await tx
        .select()
        .from(reservations)
        .where(
          and(
            eq(reservations.userId, session.uid),
            eq(reservations.bookId, bookId),
            sql`${reservations.status} in ('waiting','ready')`
          )
        )
        .limit(1);
      if (dup) throw new BizError("شما قبلاً این کتاب را رزرو کرده‌اید.");

      const myCount = await tx
        .select({ c: sql<number>`count(*)::int` })
        .from(reservations)
        .where(and(eq(reservations.userId, session.uid), sql`${reservations.status} in ('waiting','ready')`));
      if ((myCount[0]?.c ?? 0) >= config.maxReservations)
        throw new BizError(`حداکثر رزرو هم‌زمان ${config.maxReservations} کتاب است.`);

      await tx.insert(reservations).values({ userId: session.uid, bookId, status: "waiting" });
      await tx.insert(notifications).values({
        userId: session.uid,
        type: "reservation",
        title: "کتاب رزرو شد",
        message: `کتاب «${book.title}» در صف رزرو شما ثبت شد. به محض آزاد شدن نسخه، به شما اطلاع می‌دهیم.`,
        bookId,
      });
      await tx.insert(readingHistory).values({
        userId: session.uid,
        bookId,
        type: "search",
        detail: `رزرو: ${book.title}`,
      });
      return book.title;
    });

    return jsonOk({ message: "کتاب با موفقیت رزرو شد. به محض آزاد شدن نسخه، به شما اطلاع می‌دهیم." });
  } catch (e) {
    if (e instanceof BizError) return jsonErr(e.message, e.status);
    console.error("reserve error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function DELETE(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  const url = new URL(req.url);
  const id = Number(url.searchParams.get("id"));
  if (!Number.isFinite(id)) return jsonErr("رزرو نامعتبر است.");

  try {
    const [res] = await db
      .select()
      .from(reservations)
      .where(and(eq(reservations.id, id), eq(reservations.userId, session.uid)))
      .limit(1);
    if (!res) return jsonErr("رزرو یافت نشد.", 404);

    await db
      .update(reservations)
      .set({ status: "canceled", canceledAt: new Date() })
      .where(eq(reservations.id, id));

    return jsonOk({ message: "رزرو لغو شد." });
  } catch (e) {
    console.error("cancel reservation error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
