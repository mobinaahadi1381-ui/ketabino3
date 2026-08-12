import { db } from "@/db";
import { books, bookCopies } from "@/db/schema";
import { and, asc, eq, sql } from "drizzle-orm";
import { jsonErr, jsonOk, requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const VALID_STATUSES = ["available", "borrowed", "reserved", "lost", "damaged", "maintenance"];

async function recountBook(bookId: number) {
  const rows = await db
    .select({ status: bookCopies.status, c: sql<number>`count(*)::int` })
    .from(bookCopies)
    .where(eq(bookCopies.bookId, bookId))
    .groupBy(bookCopies.status);
  const m = new Map(rows.map((r) => [r.status, r.c]));
  const total = [...m.values()].reduce((s, c) => s + c, 0);
  const available = m.get("available") ?? 0;
  const borrowed = (m.get("borrowed") ?? 0) + (m.get("reserved") ?? 0);
  const lost = m.get("lost") ?? 0;
  await db
    .update(books)
    .set({
      totalCopies: total,
      availableCopies: available,
      borrowedCopies: borrowed,
      lostCopies: lost,
      updatedAt: new Date(),
    })
    .where(eq(books.id, bookId));
}

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  const url = new URL(req.url);
  const bookId = Number(url.searchParams.get("bookId"));
  if (!Number.isFinite(bookId)) return jsonErr("کتاب نامعتبر است.");

  const rows = await db
    .select()
    .from(bookCopies)
    .where(eq(bookCopies.bookId, bookId))
    .orderBy(asc(bookCopies.id));
  return jsonOk({ items: rows });
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  const b = await req.json().catch(() => null);
  const bookId = Number(b?.bookId);
  const count = Math.min(20, Math.max(1, Number(b?.count) || 1));
  if (!Number.isFinite(bookId)) return jsonErr("کتاب نامعتبر است.");

  try {
    const [book] = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
    if (!book) return jsonErr("کتاب یافت نشد.", 404);

    const last = await db
      .select({ id: bookCopies.id })
      .from(bookCopies)
      .where(eq(bookCopies.bookId, bookId))
      .orderBy(sql`${bookCopies.id} desc`)
      .limit(1);
    const startIndex = (last[0]?.id ?? 0) + 1;

    for (let i = 0; i < count; i++) {
      await db.insert(bookCopies).values({
        code: `KB-${String(bookId).padStart(4, "0")}-${startIndex + i}`,
        bookId,
        status: "available",
        condition: String(b?.condition ?? "نو").trim() || "نو",
        location: String(b?.location ?? "قفسه اصلی").trim() || "قفسه اصلی",
      });
    }
    await recountBook(bookId);

    return jsonOk({ message: `${count} نسخه جدید اضافه شد.` });
  } catch (e) {
    console.error("admin add copies error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  const b = await req.json().catch(() => null);
  const id = Number(b?.id);
  if (!Number.isFinite(id)) return jsonErr("نسخه نامعتبر است.");

  try {
    const [copy] = await db.select().from(bookCopies).where(eq(bookCopies.id, id)).limit(1);
    if (!copy) return jsonErr("نسخه یافت نشد.", 404);

    const status = String(b?.status ?? "");
    if (status && !VALID_STATUSES.includes(status)) return jsonErr("وضعیت نامعتبر است.");

    await db
      .update(bookCopies)
      .set({
        ...(status ? { status: status as never } : {}),
        ...(b?.condition !== undefined ? { condition: String(b.condition).trim() } : {}),
        ...(b?.location !== undefined ? { location: String(b.location).trim() } : {}),
      })
      .where(eq(bookCopies.id, id));

    await recountBook(copy.bookId);

    return jsonOk({ message: "وضعیت نسخه به‌روزرسانی شد." });
  } catch (e) {
    console.error("admin update copy error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
