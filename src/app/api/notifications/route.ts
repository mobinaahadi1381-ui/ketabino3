import { db } from "@/db";
import { notifications, books } from "@/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { getSessionFromReq, jsonErr, jsonOk } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  try {
    const url = new URL(req.url);
    if (url.searchParams.get("unread") === "1") {
      const [row] = await db
        .select({ c: sql<number>`count(*)::int` })
        .from(notifications)
        .where(and(eq(notifications.userId, session.uid), eq(notifications.read, false)));
      return jsonOk({ count: row?.c ?? 0 });
    }

    const rows = await db
      .select({
        id: notifications.id,
        type: notifications.type,
        title: notifications.title,
        message: notifications.message,
        read: notifications.read,
        createdAt: notifications.createdAt,
        bookId: notifications.bookId,
        bookTitle: books.title,
      })
      .from(notifications)
      .leftJoin(books, eq(books.id, notifications.bookId))
      .where(eq(notifications.userId, session.uid))
      .orderBy(desc(notifications.createdAt))
      .limit(30);

    return jsonOk({ items: rows });
  } catch (e) {
    console.error("notifications error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function PATCH(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  const body = await req.json().catch(() => null);
  const id = Number(body?.id);
  if (!Number.isFinite(id)) return jsonErr("اعلان نامعتبر است.");

  await db
    .update(notifications)
    .set({ read: true })
    .where(and(eq(notifications.id, id), eq(notifications.userId, session.uid)));
  return jsonOk({ ok: true });
}

export async function POST(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  const body = await req.json().catch(() => null);
  if (body?.all === true) {
    await db
      .update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.userId, session.uid), eq(notifications.read, false)));
  }
  return jsonOk({ ok: true });
}
