import { db } from "@/db";
import { users, profiles, loans, fines, books, favorites, reservations } from "@/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { jsonErr, jsonOk, requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  const { id } = await params;

  try {
    const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!user) return jsonErr("کاربر یافت نشد.", 404);

    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, id)).limit(1);

    const loanRows = await db
      .select({
        id: loans.id,
        status: loans.status,
        borrowedAt: loans.borrowedAt,
        dueAt: loans.dueAt,
        returnedAt: loans.returnedAt,
        renewals: loans.renewals,
        title: books.title,
      })
      .from(loans)
      .innerJoin(books, eq(books.id, loans.bookId))
      .where(eq(loans.userId, id))
      .orderBy(desc(loans.borrowedAt))
      .limit(30);

    const fineRows = await db
      .select({
        id: fines.id,
        amount: fines.amount,
        status: fines.status,
        lateDays: fines.lateDays,
        createdAt: fines.createdAt,
        title: books.title,
      })
      .from(fines)
      .innerJoin(books, eq(books.id, fines.bookId))
      .where(eq(fines.userId, id))
      .orderBy(desc(fines.createdAt))
      .limit(30);

    const [favCount] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(favorites)
      .where(eq(favorites.userId, id));
    const [resCount] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(reservations)
      .where(and(eq(reservations.userId, id), sql`${reservations.status} in ('waiting','ready')`));

    return jsonOk({
      user: { id: user.id, email: user.email, role: user.role, status: user.status, createdAt: user.createdAt, lastLoginAt: user.lastLoginAt },
      profile: profile ?? null,
      loans: loanRows,
      fines: fineRows,
      favoritesCount: favCount?.c ?? 0,
      reservationsCount: resCount?.c ?? 0,
    });
  } catch (e) {
    console.error("admin user detail error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
