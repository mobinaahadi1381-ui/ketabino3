import { db } from "@/db";
import { readingHistory, searchHistory, books } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { getSessionFromReq, jsonErr, jsonOk } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  try {
    const [reads, searches] = await Promise.all([
      db
        .select({
          id: readingHistory.id,
          type: readingHistory.type,
          detail: readingHistory.detail,
          createdAt: readingHistory.createdAt,
          bookId: readingHistory.bookId,
          bookTitle: books.title,
          coverUrl: books.coverUrl,
        })
        .from(readingHistory)
        .leftJoin(books, eq(books.id, readingHistory.bookId))
        .where(eq(readingHistory.userId, session.uid))
        .orderBy(desc(readingHistory.createdAt))
        .limit(40),
      db
        .select()
        .from(searchHistory)
        .where(eq(searchHistory.userId, session.uid))
        .orderBy(desc(searchHistory.createdAt))
        .limit(10),
    ]);

    const items = [
      ...reads.map((r) => ({
        id: `r${r.id}`,
        type: r.type,
        title: r.bookTitle ?? r.detail ?? "",
        detail: r.detail ?? "",
        bookId: r.bookId,
        coverUrl: r.coverUrl,
        createdAt: r.createdAt,
      })),
      ...searches.map((s) => ({
        id: `s${s.id}`,
        type: "search" as const,
        title: s.query,
        detail: s.query,
        bookId: null,
        coverUrl: null,
        createdAt: s.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 40);

    return jsonOk({ items });
  } catch (e) {
    console.error("history error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function POST(req: Request) {
  const session = await getSessionFromReq(req);
  if (!session) return jsonErr("ابتدا وارد حساب کاربری شوید.", 401);

  const body = await req.json().catch(() => null);
  if (body?.type === "search") {
    const query = String(body.query ?? "").trim();
    if (query.length >= 2) {
      await db.insert(searchHistory).values({ userId: session.uid, query });
    }
    return jsonOk({ ok: true });
  }
  return jsonOk({ ok: true });
}
