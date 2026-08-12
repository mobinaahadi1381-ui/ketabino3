import { db } from "@/db";
import { books, reviews } from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { getSessionFromReq, jsonErr, jsonOk } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("برای ثبت نظر ابتدا وارد حساب کاربری شوید.", 401);

  const { id } = await params;
  const bookId = Number(id);
  if (!Number.isFinite(bookId)) return jsonErr("کتاب یافت نشد.", 404);

  const body = await req.json().catch(() => null);
  const rating = Number(body?.rating);
  const comment = String(body?.comment ?? "").trim();

  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return jsonErr("امتیاز باید عددی بین ۱ تا ۵ باشد.");
  if (comment.length < 3) return jsonErr("متن نظر را بنویسید (حداقل ۳ حرف).");
  if (comment.length > 1000) return jsonErr("نظر حداکثر ۱۰۰۰ حرف می‌تواند باشد.");

  try {
    const [book] = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
    if (!book) return jsonErr("کتاب یافت نشد.", 404);

    const [existing] = await db
      .select()
      .from(reviews)
      .where(and(eq(reviews.userId, session.uid), eq(reviews.bookId, bookId)))
      .limit(1);
    if (existing) return jsonErr("شما قبلاً برای این کتاب نظر ثبت کرده‌اید.");

    await db.insert(reviews).values({
      userId: session.uid,
      bookId,
      rating,
      comment,
    });

    // Update aggregate rating
    const newCount = book.ratingCount + 1;
    const newRating = (Number(book.rating) * book.ratingCount + rating) / newCount;
    await db
      .update(books)
      .set({ rating: String(Math.round(newRating * 100) / 100), ratingCount: newCount, updatedAt: new Date() })
      .where(eq(books.id, bookId));

    return jsonOk({ message: "نظر شما با موفقیت ثبت شد." });
  } catch (e) {
    console.error("review error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
