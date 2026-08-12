import { db } from "@/db";
import { books, bookCopies, users, loans, reservations, fines, payments, genres } from "@/db/schema";
import { sql } from "drizzle-orm";
import { jsonErr, jsonOk, requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  try {
    // ---------- Counts
    const [booksCount] = await db.select({ c: sql<number>`count(*)::int` }).from(books);
    const [copiesCount] = await db.select({ c: sql<number>`count(*)::int` }).from(bookCopies);
    const [copiesAvailable] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(bookCopies)
      .where(sql`${bookCopies.status} = 'available'`);
    const [copiesBorrowed] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(bookCopies)
      .where(sql`${bookCopies.status} = 'borrowed'`);
    const [copiesLost] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(bookCopies)
      .where(sql`${bookCopies.status} = 'lost'`);
    const [usersCount] = await db.select({ c: sql<number>`count(*)::int` }).from(users);
    const [activeLoans] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(loans)
      .where(sql`${loans.status} = 'active'`);
    const [overdueLoans] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(loans)
      .where(sql`${loans.status} = 'overdue'`);
    const [reservationsCount] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(reservations)
      .where(sql`${reservations.status} in ('waiting','ready')`);
    const [finesUnpaid] = await db
      .select({ c: sql<number>`count(*)::int`, sum: sql<number>`coalesce(sum(amount),0)::int` })
      .from(fines)
      .where(sql`${fines.status} = 'unpaid'`);
    const [paymentsCount] = await db.select({ c: sql<number>`count(*)::int` }).from(payments);
    const [genresCount] = await db.select({ c: sql<number>`count(*)::int` }).from(genres);

    // ---------- Charts
    const loansByDay = await db.execute<{ d: string; c: number }>(
      sql`select to_char(date_trunc('day', borrowed_at), 'YYYY-MM-DD') as d, count(*)::int as c from loans group by 1 order by 1`
    );
    const loansByDayMap = new Map(loansByDay.rows.map((r) => [r.d, r.c]));
    const loansByDayFilled: Array<{ d: string; c: number }> = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      loansByDayFilled.push({ d: key, c: loansByDayMap.get(key) ?? 0 });
    }

    const usersByMonth = await db.execute<{ m: string; c: number }>(
      sql`select to_char(date_trunc('month', created_at), 'YYYY-MM') as m, count(*)::int as c from users group by 1 order by 1`
    );

    const topBooks = await db.execute<{ title: string; c: number }>(
      sql`select b.title as title, count(l.id)::int as c from loans l join books b on b.id = l.book_id group by b.title order by c desc limit 8`
    );

    const topGenres = await db.execute<{ name: string; c: number }>(
      sql`select g.name as name, count(l.id)::int as c from loans l join books b on b.id = l.book_id join genres g on g.id = b.genre_id group by g.name order by c desc limit 12`
    );

    const loanStatus = await db.execute<{ status: string; c: number }>(
      sql`select status::text as status, count(*)::int as c from loans group by status`
    );

    // ---------- Health
    const imagesHealthy = await db.execute<{ c: number }>(
      sql`select count(*)::int as c from books where cover_url is not null and cover_url <> ''`
    );
    const imagesMissing = await db.execute<{ c: number }>(
      sql`select count(*)::int as c from books where cover_url is null or cover_url = ''`
    );

    return jsonOk({
      counts: {
        books: booksCount?.c ?? 0,
        copies: copiesCount?.c ?? 0,
        copiesAvailable: copiesAvailable?.c ?? 0,
        copiesBorrowed: copiesBorrowed?.c ?? 0,
        copiesLost: copiesLost?.c ?? 0,
        users: usersCount?.c ?? 0,
        activeLoans: activeLoans?.c ?? 0,
        overdueLoans: overdueLoans?.c ?? 0,
        reservations: reservationsCount?.c ?? 0,
        finesUnpaidCount: finesUnpaid?.c ?? 0,
        finesUnpaidSum: finesUnpaid?.sum ?? 0,
        payments: paymentsCount?.c ?? 0,
        genres: genresCount?.c ?? 0,
      },
      charts: {
        loansByDay: loansByDayFilled,
        usersByMonth: usersByMonth.rows,
        topBooks: topBooks.rows,
        topGenres: topGenres.rows,
        loanStatus: loanStatus.rows,
      },
      health: {
        db: true,
        backend: true,
        books: booksCount?.c ?? 0,
        genres: genresCount?.c ?? 0,
        imagesHealthy: imagesHealthy.rows[0]?.c ?? 0,
        imagesMissing: imagesMissing.rows[0]?.c ?? 0,
      },
    });
  } catch (e) {
    console.error("admin stats error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
