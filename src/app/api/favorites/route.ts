import { db } from "@/db";
import { favorites, books, genres, authors, readingHistory } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSessionFromReq, jsonErr, jsonOk } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  const url = new URL(req.url);
  if (url.searchParams.get("ids") === "1") {
    const rows = await db
      .select({ bookId: favorites.bookId })
      .from(favorites)
      .where(eq(favorites.userId, session.uid));
    return jsonOk({ ids: rows.map((r) => r.bookId) });
  }

  const rows = await db
    .select({
      id: books.id,
      title: books.title,
      author: authors.name,
      genre: genres.name,
      pubYear: books.pubYear,
      pages: books.pages,
      rating: books.rating,
      ratingCount: books.ratingCount,
      coverUrl: books.coverUrl,
      availableCopies: books.availableCopies,
      totalCopies: books.totalCopies,
      borrowedCopies: books.borrowedCopies,
      lostCopies: books.lostCopies,
      favoriteAt: favorites.createdAt,
    })
    .from(favorites)
    .innerJoin(books, eq(books.id, favorites.bookId))
    .innerJoin(authors, eq(authors.id, books.authorId))
    .innerJoin(genres, eq(genres.id, books.genreId))
    .where(eq(favorites.userId, session.uid))
    .orderBy(desc(favorites.createdAt));

  return jsonOk({ items: rows.map((r) => ({ ...r, rating: Number(r.rating) })) });
}

export async function POST(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("برای افزودن کتاب به علاقه‌مندی‌ها ابتدا وارد حساب کاربری شوید.", 401);

  const body = await req.json().catch(() => null);
  const bookId = Number(body?.bookId);
  if (!Number.isFinite(bookId)) return jsonErr("کتاب نامعتبر است.");

  try {
    const [book] = await db.select({ id: books.id, title: books.title }).from(books).where(eq(books.id, bookId)).limit(1);
    if (!book) return jsonErr("کتاب یافت نشد.", 404);

    const [existing] = await db
      .select()
      .from(favorites)
      .where(and(eq(favorites.userId, session.uid), eq(favorites.bookId, bookId)))
      .limit(1);

    if (existing) {
      await db.delete(favorites).where(eq(favorites.id, existing.id));
      return jsonOk({ favorited: false, message: "کتاب از علاقه‌مندی‌ها حذف شد." });
    }

    await db.insert(favorites).values({ userId: session.uid, bookId });
    await db.insert(readingHistory).values({
      userId: session.uid,
      bookId,
      type: "favorite",
      detail: book.title,
    });
    return jsonOk({ favorited: true, message: "کتاب به علاقه‌مندی‌ها اضافه شد." });
  } catch (e) {
    console.error("favorite error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
