import { db } from "@/db";
import { assistantConversations, assistantMessages } from "@/db/schema";
import { desc, eq, asc } from "drizzle-orm";
import { getSessionFromReq, jsonErr, jsonOk } from "@/lib/auth";
import { handleAssistantMessage } from "@/lib/assistant";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getSessionFromReq(req);
  const url = new URL(req.url);
  const conversationId = url.searchParams.get("conversationId");

  try {
    if (!conversationId) {
      if (!session) return jsonOk({ conversations: [] });
      const convs = await db
        .select({ id: assistantConversations.id, title: assistantConversations.title, createdAt: assistantConversations.createdAt })
        .from(assistantConversations)
        .where(eq(assistantConversations.userId, session.uid))
        .orderBy(desc(assistantConversations.createdAt))
        .limit(20);
      return jsonOk({ conversations: convs });
    }

    const [conv] = await db
      .select()
      .from(assistantConversations)
      .where(eq(assistantConversations.id, conversationId))
      .limit(1);
    if (!conv) return jsonOk({ messages: [] });
    if (session && conv.userId && conv.userId !== session.uid)
      return jsonErr("دسترسی غیرمجاز.", 403);

    const messages = await db
      .select()
      .from(assistantMessages)
      .where(eq(assistantMessages.conversationId, conversationId))
      .orderBy(asc(assistantMessages.id));
    return jsonOk({ messages });
  } catch (e) {
    console.error("assistant get error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function POST(req: Request) {
  const session = await getSessionFromReq(req);
  const body = await req.json().catch(() => null);
  const message = String(body?.message ?? "").trim();
  if (!message || message.length > 1000) return jsonErr("پیام نامعتبر است.");

  try {
    let conversationId = String(body?.conversationId ?? "");
    const lastBookId = body?.lastBookId ? Number(body.lastBookId) : null;

    // find or create conversation
    if (conversationId) {
      const [conv] = await db
        .select()
        .from(assistantConversations)
        .where(eq(assistantConversations.id, conversationId))
        .limit(1);
      if (!conv) conversationId = "";
    }
    if (!conversationId) {
      const [conv] = await db
        .insert(assistantConversations)
        .values({
          userId: session?.uid ?? null,
          title: message.length > 40 ? `${message.slice(0, 40)}…` : message,
        })
        .returning({ id: assistantConversations.id });
      conversationId = conv.id;
    }

    // last assistant message with books → context for "این کتاب"
    let contextBookId = lastBookId;
    if (!contextBookId) {
      const [prev] = await db
        .select()
        .from(assistantMessages)
        .where(eq(assistantMessages.conversationId, conversationId))
        .orderBy(desc(assistantMessages.id))
        .limit(5)
        .then((rows) => rows.filter((r) => r.role === "assistant" && r.bookIds));
      if (prev && Array.isArray(prev.bookIds) && prev.bookIds.length) {
        contextBookId = Number((prev.bookIds as number[])[0]);
      }
    }

    await db.insert(assistantMessages).values({
      conversationId,
      role: "user",
      content: message,
    });

    const reply = await handleAssistantMessage(session?.uid ?? null, message, contextBookId);

    await db.insert(assistantMessages).values({
      conversationId,
      role: "assistant",
      content: reply.reply,
      bookIds: reply.books.map((b) => b.id),
      actions: reply.actions,
    });

    return jsonOk({ conversationId, ...reply });
  } catch (e) {
    console.error("assistant error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
