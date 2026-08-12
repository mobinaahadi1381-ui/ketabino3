import { db } from "@/db";
import {
  loans,
  books,
  bookCopies,
  fines,
  reservations,
  notifications,
  readingHistory,
  users,
} from "@/db/schema";
import { and, asc, eq, sql } from "drizzle-orm";
import { getSessionFromReq, jsonErr, jsonOk } from "@/lib/auth";
import { getSystemConfig } from "@/lib/rules";
import { BizError } from "@/lib/biz-error";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  const { id } = await params;
  const loanId = Number(id);
  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? "");

  if (!Number.isFinite(loanId)) return jsonErr("امانت یافت نشد.", 404);
  if (action !== "return" && action !== "renew") return jsonErr("عملیات نامعتبر است.");

  try {
    const config = await getSystemConfig();
    const day = 86400000;

    if (action === "return") {
      const result = await db.transaction(async (tx) => {
        const [loan] = await tx
          .select()
          .from(loans)
          .where(and(eq(loans.id, loanId), eq(loans.userId, session.uid)))
          .for("update")
          .limit(1);
        if (!loan) throw new BizError("امانت یافت نشد.", 404);
        if (loan.status === "returned") throw new BizError("این کتاب قبلاً بازگردانده شده است.");

        const [book] = await tx.select().from(books).where(eq(books.id, loan.bookId)).for("update").limit(1);

        const returnedAt = new Date();
        const dueMs = new Date(loan.dueAt).getTime();
        let lateDays = 0;
        let fineAmount = 0;

        // Update loan + copy + book counters
        await tx
          .update(loans)
          .set({ status: "returned", returnedAt })
          .where(eq(loans.id, loanId));
        await tx.update(bookCopies).set({ status: "available" }).where(eq(bookCopies.id, loan.copyId));
        await tx
          .update(books)
          .set({
            availableCopies: sql`${books.availableCopies} + 1`,
            borrowedCopies: sql`greatest(${books.borrowedCopies} - 1, 0)`,
            updatedAt: new Date(),
          })
          .where(eq(books.id, loan.bookId));

        // Late fine
        if (returnedAt.getTime() > dueMs) {
          lateDays = Math.max(1, Math.ceil((returnedAt.getTime() - dueMs) / day));
          fineAmount = lateDays * config.dailyFine;
          await tx.insert(fines).values({
            userId: session.uid,
            loanId,
            bookId: loan.bookId,
            amount: fineAmount,
            lateDays,
            status: "unpaid",
          });
        }

        await tx.insert(notifications).values({
          userId: session.uid,
          type: "return",
          title: "کتاب بازگردانده شد",
          message:
            fineAmount > 0
              ? `کتاب «${book?.title ?? ""}» بازگردانده شد. به دلیل ${lateDays} روز دیرکرد، جریمه ${fineAmount.toLocaleString("fa-IR")} تومان ثبت شد.`
              : `کتاب «${book?.title ?? ""}» با موفقیت بازگردانده شد.`,
          bookId: loan.bookId,
        });

        await tx.insert(readingHistory).values({
          userId: session.uid,
          bookId: loan.bookId,
          type: "return",
          detail: book?.title ?? "",
        });

        // Notify the first waiting reservation
        const [waiting] = await tx
          .select()
          .from(reservations)
          .where(
            and(eq(reservations.bookId, loan.bookId), sql`${reservations.status} in ('waiting','ready')`)
          )
          .orderBy(asc(reservations.id))
          .limit(1);
        if (waiting) {
          await tx
            .update(reservations)
            .set({ status: "ready", readyAt: new Date() })
            .where(eq(reservations.id, waiting.id));
          const [resUser] = await tx
            .select()
            .from(users)
            .where(eq(users.id, waiting.userId))
            .limit(1);
          if (resUser && waiting.userId !== session.uid) {
            await tx.insert(notifications).values({
              userId: waiting.userId,
              type: "book_available",
              title: "کتاب رزرو شده شما موجود شد",
              message: `کتاب «${book?.title ?? ""}» که رزرو کرده بودید، آزاد شد. برای دریافت آن اقدام کنید.`,
              bookId: loan.bookId,
            });
          }
        }

        return { fineAmount, lateDays, title: book?.title ?? "" };
      });

      return jsonOk({
        message:
          result.fineAmount > 0
            ? `کتاب بازگردانده شد. جریمه ${result.lateDays} روز دیرکرد ثبت شد.`
            : "کتاب با موفقیت بازگردانده شد.",
        fineAmount: result.fineAmount,
      });
    }

    // ---- renew
    const result = await db.transaction(async (tx) => {
      const [loan] = await tx
        .select()
        .from(loans)
        .where(and(eq(loans.id, loanId), eq(loans.userId, session.uid)))
        .for("update")
        .limit(1);
      if (!loan) throw new BizError("امانت یافت نشد.", 404);
      if (loan.status === "returned") throw new BizError("این کتاب بازگردانده شده است.");
      if (loan.status === "overdue") throw new BizError("امانت دارای دیرکرد است و قابل تمدید نیست.");

      const [book] = await tx.select().from(books).where(eq(books.id, loan.bookId)).limit(1);
      const [waiting] = await tx
        .select()
        .from(reservations)
        .where(
          and(
            eq(reservations.bookId, loan.bookId),
            sql`${reservations.status} in ('waiting','ready')`
          )
        )
        .limit(1);
      if (waiting) throw new BizError("این کتاب توسط کاربر دیگری رزرو شده است و قابل تمدید نیست.");
      if (loan.renewals >= config.renewLimit)
        throw new BizError(`حداکثر تعداد تمدید (${config.renewLimit} بار) استفاده شده است.`);

      const newDue = new Date(new Date(loan.dueAt).getTime() + config.renewDays * day);
      await tx
        .update(loans)
        .set({ dueAt: newDue, renewals: loan.renewals + 1 })
        .where(eq(loans.id, loanId));

      await tx.insert(notifications).values({
        userId: session.uid,
        type: "loan",
        title: "امانت تمدید شد",
        message: `مهلت بازگشت کتاب «${book?.title ?? ""}» به مدت ${config.renewDays} روز تمدید شد.`,
        bookId: loan.bookId,
      });

      return { title: book?.title ?? "", dueAt: newDue };
    });

    return jsonOk({
      message: "امانت با موفقیت تمدید شد.",
      dueAt: result.dueAt,
    });
  } catch (e) {
    if (e instanceof BizError) return jsonErr(e.message, e.status);
    console.error("loan action error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
