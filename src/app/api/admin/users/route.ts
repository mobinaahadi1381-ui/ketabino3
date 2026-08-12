import { db } from "@/db";
import { users, profiles, loans, fines } from "@/db/schema";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { jsonErr, jsonOk, requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  try {
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim();
    const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
    const perPage = 15;

    const cond = q
      ? or(
          ilike(users.email, `%${q}%`),
          ilike(profiles.firstName, `%${q}%`),
          ilike(profiles.lastName, `%${q}%`),
          ilike(profiles.phone, `%${q}%`)
        )
      : undefined;

    const [totalRow] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(users)
      .innerJoin(profiles, eq(profiles.userId, users.id))
      .where(cond);

    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        status: users.status,
        createdAt: users.createdAt,
        lastLoginAt: users.lastLoginAt,
        firstName: profiles.firstName,
        lastName: profiles.lastName,
        phone: profiles.phone,
        activeLoans: sql<number>`(select count(*)::int from loans l where l.user_id = users.id and l.status in ('active','overdue'))`,
        unpaidFines: sql<number>`(select coalesce(sum(amount),0)::int from fines f where f.user_id = users.id and f.status = 'unpaid')`,
      })
      .from(users)
      .innerJoin(profiles, eq(profiles.userId, users.id))
      .where(cond)
      .orderBy(desc(users.createdAt))
      .limit(perPage)
      .offset((page - 1) * perPage);

    return jsonOk({
      items: rows,
      total: totalRow?.c ?? 0,
      page,
      totalPages: Math.max(1, Math.ceil((totalRow?.c ?? 0) / perPage)),
    });
  } catch (e) {
    console.error("admin users error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  const b = await req.json().catch(() => null);
  const id = String(b?.id ?? "");
  const status = String(b?.status ?? "");
  if (!id || !["active", "suspended"].includes(status)) return jsonErr("درخواست نامعتبر است.");

  try {
    const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!user) return jsonErr("کاربر یافت نشد.", 404);
    if (user.role === "admin" && status === "suspended")
      return jsonErr("حساب مدیر سامانه را نمی‌توان غیرفعال کرد.");

    await db
      .update(users)
      .set({ status: status as never, updatedAt: new Date() })
      .where(eq(users.id, id));

    return jsonOk({ message: status === "active" ? "حساب کاربر فعال شد." : "حساب کاربر غیرفعال شد." });
  } catch (e) {
    console.error("admin user toggle error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
