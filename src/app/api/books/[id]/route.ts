import { db } from "@/db";
import {
  books,
  genres,
  authors,
  publishers,
  bookCopies,
  reviews,
  profiles,
  favorites,
  loans,
  reservations,
  readingHistory,
} from "@/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { getSessionFromReq, jsonErr, jsonOk } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const bookId = Number(id);
    if (!Number.isFinite(bookId)) return jsonErr("کتاب یافت نشد.", 404);

    const rows = await db
      .select({
        id: books.id,
        title: books.title,
        author: authors.name,
        translator: books.translator,
        publisher: publishers.name,
        isbn: books.isbn,
        genre: genres.name,
        genreId: books.genreId,
        pubYear: books.pubYear,
        pages: books.pages,
        language: books.language,
        summary: books.summary,
        description: books.description,
        rating: books.rating,
        ratingCount: books.ratingCount,
        coverUrl: books.coverUrl,
        coverSource: books.coverSource,
        availableCopies: books.availableCopies,
        totalCopies: books.totalCopies,
        borrowedCopies: books.borrowedCopies,
        lostCopies: books.lostCopies,
        createdAt: books.createdAt,
      })
      .from(books)
      .innerJoin(authors, eq(authors.id, books.authorId))
      .innerJoin(genres, eq(genres.id, books.genreId))
      .innerJoin(publishers, eq(publishers.id, books.publisherId))
      .where(eq(books.id, bookId))
      .limit(1);

    if (!rows.length) return jsonErr("کتاب یافت نشد.", 404);
    const book = { ...rows[0], rating: Number(rows[0].rating) };

    // Copies breakdown
    const copies = await db
      .select({ status: bookCopies.status, c: sql<number>`count(*)::int` })
      .from(bookCopies)
      .where(eq(bookCopies.bookId, bookId))
      .groupBy(bookCopies.status);

    // Reviews
    const reviewRows = await db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
        firstName: profiles.firstName,
        lastName: profiles.lastName,
      })
      .from(reviews)
      .innerJoin(profiles, eq(profiles.userId, reviews.userId))
      .where(eq(reviews.bookId, bookId))
      .orderBy(desc(reviews.createdAt))
      .limit(20);

    // Similar books (same genre)
    const similar = await db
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
      })
      .from(books)
      .innerJoin(authors, eq(authors.id, books.authorId))
      .innerJoin(genres, eq(genres.id, books.genreId))
      .where(and(eq(books.genreId, book.genreId), sql`books.id <> ${bookId}`))
      .orderBy(desc(books.rating))
      .limit(5);

    // User context
    const session = await getSessionFromReq(req);
    let userContext = null;
    if (session) {
      const [fav] = await db
        .select()
        .from(favorites)
        .where(and(eq(favorites.userId, session.uid), eq(favorites.bookId, bookId)))
        .limit(1);
      const [activeLoan] = await db
        .select({ id: loans.id, status: loans.status })
        .from(loans)
        .where(
          and(eq(loans.userId, session.uid), eq(loans.bookId, bookId), sql`${loans.status} in ('active','overdue')`)
        )
        .limit(1);
      const [reservation] = await db
        .select({ id: reservations.id, status: reservations.status })
        .from(reservations)
        .where(
          and(
            eq(reservations.userId, session.uid),
            eq(reservations.bookId, bookId),
            sql`${reservations.status} in ('waiting','ready')`
          )
        )
        .limit(1);
      const [myReview] = await db
        .select({ id: reviews.id, rating: reviews.rating, comment: reviews.comment })
        .from(reviews)
        .where(and(eq(reviews.userId, session.uid), eq(reviews.bookId, bookId)))
        .limit(1);
      userContext = {
        isFavorite: Boolean(fav),
        activeLoan: activeLoan ?? null,
        reservation: reservation ?? null,
        myReview: myReview ?? null,
      };

      // Record view in reading history (dedupe recent views)
      const recent = await db
        .select()
        .from(readingHistory)
        .where(
          and(
            eq(readingHistory.userId, session.uid),
            eq(readingHistory.bookId, bookId),
            eq(readingHistory.type, "view"),
            sql`${readingHistory.createdAt} > now() - interval '30 minutes'`
          )
        )
        .limit(1);
      if (!recent.length) {
        await db.insert(readingHistory).values({
          userId: session.uid,
          bookId,
          type: "view",
          detail: book.title,
        });
      }
    }

    return jsonOk({
      book,
      copies,
      reviews: reviewRows,
      similar: similar.map((s) => ({ ...s, rating: Number(s.rating) })),
      user: userContext,
    });
  } catch (e) {
    console.error("book detail error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
