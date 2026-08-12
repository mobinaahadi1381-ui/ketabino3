import { db } from "@/db";
import { books, genres, authors, publishers, users, loans } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { jsonErr, jsonOk } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [genreRows, authorRows, publisherRows, stats] = await Promise.all([
      db
        .select({
          id: genres.id,
          name: genres.name,
          slug: genres.slug,
          description: genres.description,
          color: genres.color,
          bookCount: sql<number>`(select count(*)::int from books b where b.genre_id = genres.id)`.as("book_count"),
        })
        .from(genres)
        .orderBy(sql`book_count desc`),
      db
        .select({
          id: authors.id,
          name: authors.name,
          bookCount: sql<number>`(select count(*)::int from books b where b.author_id = authors.id)`.as("book_count"),
        })
        .from(authors)
        .orderBy(sql`book_count desc`, authors.name)
        .limit(40),
      db.select().from(publishers).orderBy(publishers.name),
      (async () => {
        const [booksCount] = await db.select({ c: sql<number>`count(*)::int` }).from(books);
        const [usersCount] = await db.select({ c: sql<number>`count(*)::int` }).from(users);
        const [activeLoans] = await db
          .select({ c: sql<number>`count(*)::int` })
          .from(loans)
          .where(sql`${loans.status} in ('active','overdue')`);
        const [totalLoans] = await db.select({ c: sql<number>`count(*)::int` }).from(loans);
        return {
          books: booksCount?.c ?? 0,
          users: usersCount?.c ?? 0,
          activeLoans: activeLoans?.c ?? 0,
          totalLoans: totalLoans?.c ?? 0,
        };
      })(),
    ]);

    return jsonOk({
      genres: genreRows,
      authors: authorRows,
      publishers: publisherRows,
      stats,
    });
  } catch (e) {
    console.error("meta error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
