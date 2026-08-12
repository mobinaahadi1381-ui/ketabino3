import { db } from "@/db";
import { books, genres, authors, publishers, loans } from "@/db/schema";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { jsonErr, jsonOk } from "@/lib/auth";

export const dynamic = "force-dynamic";

const PER_PAGE = 12;

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim();
    const genreId = url.searchParams.get("genre");
    const authorId = url.searchParams.get("author");
    const publisherId = url.searchParams.get("publisher");
    const yearMin = url.searchParams.get("yearMin");
    const yearMax = url.searchParams.get("yearMax");
    const ratingMin = url.searchParams.get("ratingMin");
    const availability = url.searchParams.get("availability");
    const language = url.searchParams.get("language");
    const sort = url.searchParams.get("sort") ?? "newest";
    const page = Math.max(1, Number(url.searchParams.get("page")) || 1);

    const conditions: SQL[] = [];

    if (q.length >= 2) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(books.title, pattern),
          ilike(authors.name, pattern),
          ilike(books.isbn, pattern),
          ilike(genres.name, pattern),
          ilike(books.summary, pattern),
          ilike(books.description, pattern)
        )!
      );
    }
    if (genreId) conditions.push(eq(books.genreId, Number(genreId)));
    if (authorId) conditions.push(eq(books.authorId, Number(authorId)));
    if (publisherId) conditions.push(eq(books.publisherId, Number(publisherId)));
    if (yearMin) conditions.push(gte(books.pubYear, Number(yearMin)));
    if (yearMax) conditions.push(lte(books.pubYear, Number(yearMax)));
    if (ratingMin) conditions.push(gte(books.rating, String(Number(ratingMin))));
    if (availability === "available") conditions.push(sql`${books.availableCopies} > 0`);
    if (availability === "unavailable") conditions.push(sql`${books.availableCopies} = 0`);
    if (language) conditions.push(eq(books.language, language));

    const where = conditions.length ? and(...conditions) : undefined;

    // Loan counts for "most borrowed" sorting
    const loanCounts = db
      .select({ bookId: loans.bookId, c: count() })
      .from(loans)
      .groupBy(loans.bookId)
      .as("loan_counts");

    const orderMap: Record<string, SQL> = {
      newest: desc(books.createdAt),
      popular: desc(books.ratingCount),
      rating: desc(books.rating),
      title: asc(books.title),
      loans: sql`coalesce(loan_counts.c, 0) desc, ${books.rating} desc`,
    };
    const orderBy = orderMap[sort] ?? orderMap.newest;

    const [{ total }] = await db
      .select({ total: count() })
      .from(books)
      .innerJoin(authors, eq(authors.id, books.authorId))
      .innerJoin(genres, eq(genres.id, books.genreId))
      .where(where);

    const rows = await db
      .select({
        id: books.id,
        title: books.title,
        author: authors.name,
        translator: books.translator,
        publisher: publishers.name,
        isbn: books.isbn,
        genre: genres.name,
        pubYear: books.pubYear,
        pages: books.pages,
        language: books.language,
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
      .innerJoin(publishers, eq(publishers.id, books.publisherId))
      .leftJoin(loanCounts, eq(loanCounts.bookId, books.id))
      .where(where)
      .orderBy(orderBy)
      .limit(PER_PAGE)
      .offset((page - 1) * PER_PAGE);

    return jsonOk({
      items: rows.map((r) => ({ ...r, rating: Number(r.rating) })),
      total,
      page,
      perPage: PER_PAGE,
      totalPages: Math.max(1, Math.ceil(total / PER_PAGE)),
    });
  } catch (e) {
    console.error("books error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
