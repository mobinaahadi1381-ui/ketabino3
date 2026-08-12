import { db } from "@/db";
import { fines, books, profiles, users, payments } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { jsonErr, jsonOk, requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  try {
    const url = new URL(req.url);
    const status = url.searchParams.get("status") ?? "";

    const rows = await db
      .select({
        id: fines.id,
        amount: fines.amount,
        lateDays: fines.lateDays,
        status: fines.status,
        createdAt: fines.createdAt,
        paidAt: fines.paidAt,
        bookTitle: books.title,
        email: users.email,
        firstName: profiles.firstName,
        lastName: profiles.lastName,
      })
      .from(fines)
      .innerJoin(books, eq(books.id, fines.bookId))
      .innerJoin(users, eq(users.id, fines.userId))
      .innerJoin(profiles, eq(profiles.userId, fines.userId))
      .where(status ? eq(fines.status, status as never) : undefined)
      .orderBy(desc(fines.createdAt))
      .limit(200);

    return jsonOk({ items: rows });
  } catch (e) {
    console.error("admin fines error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  const b = await req.json().catch(() => null);
  const id = Number(b?.id);
  const action = String(b?.action ?? "");
  if (!Number.isFinite(id) || !["paid", "waived"].includes(action)) return jsonErr("درخواست نامعتبر است.");

  try {
    const [fine] = await db.select().from(fines).where(eq(fines.id, id)).limit(1);
    if (!fine) return jsonErr("جریمه یافت نشد.", 404);
    if (fine.status !== "unpaid") return jsonErr("این جریمه قبلاً تعیین تکلیف شده است.");

    if (action === "paid") {
      await db.insert(payments).values({
        fineId: fine.id,
        userId: fine.userId,
        amount: fine.amount,
        method: "ثبت دستی مدیر",
        refCode: `ADM-${Date.now().toString().slice(-8)}`,
        status: "success",
        paidAt: new Date(),
      });
      await db.update(fines).set({ status: "paid", paidAt: new Date() }).where(eq(fines.id, id));
    } else {
      await db.update(fines).set({ status: "waived", waivedAt: new Date() }).where(eq(fines.id, id));
    }

    return jsonOk({ message: action === "paid" ? "جریمه به عنوان پرداخت‌شده ثبت شد." : "جریمه بخشیده شد." });
  } catch (e) {
    console.error("admin fine action error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
