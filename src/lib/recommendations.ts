import { db } from "@/db";
import {
  books,
  genres,
  authors,
  favorites,
  loans,
  reviews,
  readingHistory,
  searchHistory,
  recommendations,
} from "@/db/schema";
import { eq, desc, and, notInArray } from "drizzle-orm";

// ---------------------------------------------------------------------------
// Content-based recommendation engine
// Signals: favorites, borrow history, viewed books, reviews, search history
// ---------------------------------------------------------------------------

export type RecommendedBook = {
  id: number;
  title: string;
  authorName: string;
  genreName: string;
  rating: number;
  ratingCount: number;
  coverUrl: string;
  availableCopies: number;
  totalCopies: number;
  pubYear: number;
  pages: number;
  reason: string;
  score: number;
};

type GenreScore = { genreId: number; weight: number; label: string };

export async function buildRecommendations(userId: string, limit = 10): Promise<RecommendedBook[]> {
  const genreWeights = new Map<number, number>();
  const authorWeights = new Map<number, number>();
  const reasonByGenre = new Map<number, string>();

  const bump = (g: number, w: number, label: string) => {
    genreWeights.set(g, (genreWeights.get(g) ?? 0) + w);
    if (!reasonByGenre.has(g) || w >= (genreWeights.get(g) ?? 0)) reasonByGenre.set(g, label);
  };

  // 1. Favorites (strongest signal)
  const favRows = await db
    .select({ bookId: favorites.bookId, genreId: books.genreId, authorId: books.authorId })
    .from(favorites)
    .innerJoin(books, eq(books.id, favorites.bookId))
    .where(eq(favorites.userId, userId));
  for (const f of favRows) {
    bump(f.genreId, 3, "علاقه شما به این ژانر");
    authorWeights.set(f.authorId, (authorWeights.get(f.authorId) ?? 0) + 2);
  }

  // 2. Borrow history
  const loanRows = await db
    .select({ bookId: loans.bookId, genreId: books.genreId })
    .from(loans)
    .innerJoin(books, eq(books.id, loans.bookId))
    .where(eq(loans.userId, userId));
  for (const l of loanRows) bump(l.genreId, 2.5, "سابقه امانت شما از این ژانر");

  // 3. Viewed books
  const viewRows = await db
    .select({ bookId: readingHistory.bookId, genreId: books.genreId })
    .from(readingHistory)
    .innerJoin(books, eq(books.id, readingHistory.bookId))
    .where(and(eq(readingHistory.userId, userId), eq(readingHistory.type, "view")));
  for (const v of viewRows) bump(v.genreId, 1.5, "کتاب‌هایی که مشاهده کرده‌اید");

  // 4. User reviews
  const reviewRows = await db
    .select({ rating: reviews.rating, genreId: books.genreId, authorId: books.authorId })
    .from(reviews)
    .innerJoin(books, eq(books.id, reviews.bookId))
    .where(eq(reviews.userId, userId));
  for (const r of reviewRows) {
    bump(r.genreId, Math.max(0, r.rating - 2.5) * 1.2, "امتیازهایی که ثبت کرده‌اید");
    if (r.rating >= 4) authorWeights.set(r.authorId, (authorWeights.get(r.authorId) ?? 0) + 1.5);
  }

  // 5. Search history → match against genre names
  const searchRows = await db
    .select({ query: searchHistory.query })
    .from(searchHistory)
    .where(eq(searchHistory.userId, userId))
    .orderBy(desc(searchHistory.createdAt))
    .limit(15);
  const genreList = await db.select().from(genres);
  for (const s of searchRows) {
    const q = String(s.query);
    for (const g of genreList) {
      if (q.includes(g.name) || g.name.includes(q)) {
        bump(g.id, 1.2, "جست‌وجوهای اخیر شما");
      }
    }
  }

  const hasSignals = favRows.length + loanRows.length + viewRows.length + reviewRows.length > 0;

  // Candidate books (exclude ones the user currently has on loan)
  const activeLoanBookIds = (
    await db
      .select({ bookId: loans.bookId })
      .from(loans)
      .where(and(eq(loans.userId, userId), eq(loans.status, "active")))
  ).map((r) => r.bookId);

  const cond = activeLoanBookIds.length
    ? notInArray(books.id, activeLoanBookIds)
    : undefined;
  const candidateBooks = await db
    .select({
      id: books.id,
      title: books.title,
      authorId: books.authorId,
      genreId: books.genreId,
      rating: books.rating,
      ratingCount: books.ratingCount,
      coverUrl: books.coverUrl,
      availableCopies: books.availableCopies,
      totalCopies: books.totalCopies,
      pubYear: books.pubYear,
      pages: books.pages,
      genreName: genres.name,
      authorName: authors.name,
    })
    .from(books)
    .innerJoin(genres, eq(genres.id, books.genreId))
    .innerJoin(authors, eq(authors.id, books.authorId))
    .where(cond)
    .limit(500);

  const scored: RecommendedBook[] = candidateBooks.map((b) => {
    let score = 0;
    let reason = "پیشنهاد محبوب کتابخانه";
    if (hasSignals) {
      score += genreWeights.get(b.genreId) ?? 0;
      score += authorWeights.get(b.authorId) ?? 0;
      reason = reasonByGenre.get(b.genreId) ?? reason;
    }
    score += Number(b.rating) * 0.35;
    score += Math.min(b.ratingCount, 1000) / 1000; // popularity
    if (b.availableCopies > 0) score += 0.4;
    if (b.pages < 300) score += 0.15; // shorter books slightly preferred
    return {
      ...b,
      rating: Number(b.rating),
      reason,
      score: Math.round(score * 100) / 100,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, limit);

  // Persist the fresh recommendations
  await db.delete(recommendations).where(eq(recommendations.userId, userId));
  if (top.length) {
    await db.insert(recommendations).values(
      top.map((r) => ({
        userId,
        bookId: r.id,
        reason: r.reason,
        score: String(r.score),
      }))
    );
  }

  return top;
}

/** Cold-start recommendations for guests / brand-new users. */
export async function popularRecommendations(limit = 8): Promise<RecommendedBook[]> {
  const rows = await db
    .select({
      id: books.id,
      title: books.title,
      authorId: books.authorId,
      genreId: books.genreId,
      rating: books.rating,
      ratingCount: books.ratingCount,
      coverUrl: books.coverUrl,
      availableCopies: books.availableCopies,
      totalCopies: books.totalCopies,
      pubYear: books.pubYear,
      pages: books.pages,
      genreName: genres.name,
      authorName: authors.name,
    })
    .from(books)
    .innerJoin(genres, eq(genres.id, books.genreId))
    .innerJoin(authors, eq(authors.id, books.authorId))
    .orderBy(desc(books.rating), desc(books.ratingCount))
    .limit(limit);

  return rows.map((b) => ({
    ...b,
    rating: Number(b.rating),
    reason: "پیشنهاد محبوب کتابخانه",
    score: 0,
  }));
}
