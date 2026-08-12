import { db } from "@/db";
import { fines, loans, books, payments, notifications } from "@/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { getSessionFromReq, jsonErr, jsonOk } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  try {
    const rows = await db
      .select({
        id: fines.id,
        amount: fines.amount,
        lateDays: fines.lateDays,
        status: fines.status,
        createdAt: fines.createdAt,
        paidAt: fines.paidAt,
        bookTitle: books.title,
        bookId: books.id,
        loanId: fines.loanId,
      })
      .from(fines)
      .innerJoin(books, eq(books.id, fines.bookId))
      .where(eq(fines.userId, session.uid))
      .orderBy(desc(fines.createdAt));

    const unpaidTotal = rows.filter((r) => r.status === "unpaid").reduce((s, r) => s + r.amount, 0);

    return jsonOk({ items: rows, unpaidTotal });
  } catch (e) {
    console.error("fines error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function POST(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  const body = await req.json().catch(() => null);
  const fineId = Number(body?.fineId);
  if (!Number.isFinite(fineId)) return jsonErr("جریمه نامعتبر است.");

  try {
    const result = await db.transaction(async (tx) => {
      const [fine] = await tx
        .select()
        .from(fines)
        .where(and(eq(fines.id, fineId), eq(fines.userId, session.uid)))
        .for("update")
        .limit(1);
      if (!fine) throw new Error("جریمه یافت نشد.");
      if (fine.status === "paid") throw new Error("این جریمه قبلاً پرداخت شده است.");
      if (fine.status === "waived") throw new Error("این جریمه بخشیده شده است.");

      const refCode = `PAY-${Date.now().toString().slice(-8)}-${Math.floor(100 + Math.random() * 900)}`;
      await tx.insert(payments).values({
        fineId: fine.id,
        userId: session.uid,
        amount: fine.amount,
        method: "درگاه آزمایشی",
        refCode,
        status: "success",
        paidAt: new Date(),
      });
      await tx
        .update(fines)
        .set({ status: "paid", paidAt: new Date() })
        .where(eq(fines.id, fine.id));

      const [book] = await tx.select({ title: books.title }).from(books).where(eq(books.id, fine.bookId)).limit(1);
      await tx.insert(notifications).values({
        userId: session.uid,
        type: "payment",
        title: "پرداخت جریمه انجام شد",
        message: `جریمه کتاب «${book?.title ?? ""}» به مبلغ ${fine.amount.toLocaleString("fa-IR")} تومان پرداخت شد. کد رهگیری: ${refCode}`,
        bookId: fine.bookId,
      });

      return { refCode, amount: fine.amount };
    });

    return jsonOk({
      message: "پرداخت جریمه با موفقیت انجام شد.",
      refCode: result.refCode,
      amount: result.amount,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "خطایی رخ داد.";
    console.error("pay error:", e);
    return jsonErr(msg, 400);
  }
}
