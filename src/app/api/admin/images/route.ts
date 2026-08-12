import { db } from "@/db";
import { books, genres } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { jsonErr, jsonOk, requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  try {
    const rows = await db
      .select({
        id: books.id,
        title: books.title,
        coverUrl: books.coverUrl,
        coverSource: books.coverSource,
        genre: genres.name,
      })
      .from(books)
      .innerJoin(genres, eq(genres.id, books.genreId))
      .orderBy(asc(books.id));

    // Server-side verification: fetch each cover URL through the backend
    const origin = new URL(req.url).origin;
    const items = await Promise.all(
      rows.map(async (r) => {
        let healthy = Boolean(r.coverUrl);
        let httpStatus: number | null = null;
        if (r.coverUrl) {
          try {
            const target = r.coverUrl.startsWith("http") ? r.coverUrl : `${origin}${r.coverUrl}`;
            const res = await fetch(target, { method: "GET", signal: AbortSignal.timeout(5000) });
            httpStatus = res.status;
            healthy = res.ok;
          } catch {
            healthy = false;
          }
        }
        return { ...r, healthy, httpStatus };
      })
    );

    return jsonOk({
      total: items.length,
      healthy: items.filter((i) => i.healthy).length,
      broken: items.filter((i) => !i.healthy).length,
      missing: items.filter((i) => !i.coverUrl).length,
      items,
    });
  } catch (e) {
    console.error("admin images error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  const b = await req.json().catch(() => null);
  const id = Number(b?.id);
  const coverUrl = String(b?.coverUrl ?? "").trim();
  if (!Number.isFinite(id)) return jsonErr("کتاب نامعتبر است.");
  if (coverUrl.length < 5) return jsonErr("نشانی تصویر نامعتبر است.");

  try {
    const [book] = await db.select().from(books).where(eq(books.id, id)).limit(1);
    if (!book) return jsonErr("کتاب یافت نشد.", 404);

    await db
      .update(books)
      .set({ coverUrl, coverSource: "custom", updatedAt: new Date() })
      .where(eq(books.id, id));

    return jsonOk({ message: "نشانی جلد کتاب اصلاح شد." });
  } catch (e) {
    console.error("admin fix cover error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
