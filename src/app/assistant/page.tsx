"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Bot, Send, Plus, BookMarked, CalendarClock, ExternalLink, LogIn, User, Sparkles } from "lucide-react";
import { apiFetch, ApiError, cn } from "@/lib/utils";
import { useAuth } from "@/components/providers";
import { CoverImage } from "@/components/books";
import { invalidate, toastError, toastSuccess } from "@/lib/api-client";
import { Badge, RatingStars, Skeleton } from "@/components/ui";

type AssistantBook = {
  id: number;
  title: string;
  author: string;
  genre: string;
  rating: number;
  coverUrl: string;
  availableCopies: number;
  totalCopies: number;
  pages: number;
  statusLabel: string;
  canBorrow: boolean;
  canReserve: boolean;
};

type Msg = {
  id: number;
  role: "user" | "assistant";
  content: string;
  books?: AssistantBook[];
  actions?: Array<{ type: string; bookId?: number; label: string }>;
  chips?: string[];
  pending?: boolean;
};

export default function AssistantPage() {
  return (
    <Suspense fallback={<AssistantSkeleton />}>
      <AssistantInner />
    </Suspense>
  );
}

function AssistantSkeleton() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Skeleton className="h-16 w-2/3 rounded-2xl" />
      <div className="mt-6 space-y-4">
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-32 w-4/5 rounded-2xl" />
        <Skeleton className="h-20 w-3/5 rounded-2xl" />
      </div>
    </div>
  );
}

function AssistantInner() {
  const { user } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [conversationId, setConversationId] = useState<string>("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const initialSent = useRef(false);

  const lastBookId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.role === "assistant" && m.books?.length) return m.books[0].id;
    }
    return null;
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const q = params.get("q");
    if (q && !initialSent.current) {
      initialSent.current = true;
      send(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    setInput("");
    setSending(true);
    const userMsg: Msg = { id: Date.now(), role: "user", content };
    setMessages((prev) => [...prev, userMsg, { id: Date.now() + 1, role: "assistant", content: "…", pending: true }]);
    try {
      const res = await apiFetch<{ conversationId: string; reply: string; books: AssistantBook[]; actions: Array<{ type: string; bookId?: number; label: string }>; chips: string[] }>(
        "/api/assistant",
        {
          method: "POST",
          body: JSON.stringify({ message: content, conversationId: conversationId || undefined, lastBookId: lastBookId ?? undefined }),
        }
      );
      setConversationId(res.conversationId);
      setMessages((prev) =>
        prev.map((m, i) =>
          i === prev.length - 1
            ? { ...m, content: res.reply, books: res.books, actions: res.actions, chips: res.chips, pending: false }
            : m
        )
      );
    } catch (e) {
      setMessages((prev) => prev.slice(0, -1));
      toastError("خطا", e instanceof ApiError ? e.message : "ارتباط با کتابیار برقرار نشد.");
    } finally {
      setSending(false);
    }
  }

  async function doAction(type: string, bookId?: number) {
    setActionBusy(true);
    try {
      if (type === "open" && bookId) {
        router.push(`/books/${bookId}`);
        return;
      }
      if (type === "login") {
        router.push("/auth?tab=login");
        return;
      }
      if (type === "borrow" && bookId) {
        const res = await apiFetch<{ message: string }>("/api/loans", {
          method: "POST",
          body: JSON.stringify({ bookId }),
        });
        invalidate("*");
        toastSuccess("امانت موفق", res.message);
        setMessages((prev) => [...prev, { id: Date.now(), role: "assistant", content: "کتاب با موفقیت به امانت شما ثبت شد. می‌توانید از بخش «کتابخانه من» وضعیت را دنبال کنید." }]);
        return;
      }
      if (type === "reserve" && bookId) {
        const res = await apiFetch<{ message: string }>("/api/reservations", {
          method: "POST",
          body: JSON.stringify({ bookId }),
        });
        invalidate("*");
        toastSuccess("رزرو موفق", res.message);
        setMessages((prev) => [...prev, { id: Date.now(), role: "assistant", content: "کتاب رزرو شد. به محض آزاد شدن نسخه، به شما اطلاع می‌دهیم." }]);
        return;
      }
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setActionBusy(false);
    }
  }

  function newChat() {
    setConversationId("");
    setMessages([]);
    setInput("");
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col px-4 py-8 sm:px-6" style={{ minHeight: "calc(100vh - 16rem)" }}>
      {/* Head */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
            <Bot className="h-6 w-6" aria-hidden />
          </span>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">کتابیار</h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
              آنلاین — دستیار هوشمند کتابخانه
            </p>
          </div>
        </div>
        <button
          onClick={newChat}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          گفت‌وگوی جدید
        </button>
      </div>

      {/* Messages */}
      <div className="mt-6 flex-1 space-y-5" aria-live="polite">
        {messages.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
            <Sparkles className="mx-auto h-8 w-8 text-slate-300" aria-hidden />
            <h2 className="mt-3 text-sm font-extrabold text-slate-900 dark:text-slate-100">از کتابیار چه می‌پرسید؟</h2>
            <p className="mx-auto mt-1.5 max-w-sm text-xs leading-6 text-slate-400">
              کتابیار فقط از کتاب‌های موجود در پایگاه داده کتابخانه پیشنهاد می‌دهد و وضعیت واقعی امانت‌ها را می‌داند.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {[
                "یه کتاب روان‌شناسی برای شروع می‌خوام",
                "یک رمان کوتاه پیشنهاد بده",
                "کتابی درباره هوش مصنوعی می‌خوام",
                "قوانین امانت چیست؟",
              ].map((c) => (
                <button
                  key={c}
                  onClick={() => send(c)}
                  className="rounded-full border border-slate-200 px-3.5 py-1.5 text-xs text-slate-600 transition-colors hover:border-slate-900 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-400 dark:hover:text-white"
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={cn("flex", m.role === "user" ? "justify-start flex-row-reverse" : "justify-start")}>
            <div className={cn("max-w-[85%] sm:max-w-[75%]", m.role === "user" && "ml-auto")}>
              {m.role === "user" ? (
                <div className="flex flex-row-reverse items-end gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {user ? (user.firstName?.[0] ?? "ک") : <User className="h-4 w-4" aria-hidden />}
                  </span>
                  <div className="rounded-2xl rounded-br-md bg-slate-900 px-4 py-3 text-sm leading-7 text-white dark:bg-slate-100 dark:text-slate-900">
                    {m.content}
                  </div>
                </div>
              ) : (
                <div className="flex items-end gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                    <Bot className="h-4 w-4" aria-hidden />
                  </span>
                  <div className="flex-1 space-y-3">
                    <div className="rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-sm leading-7 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                      {m.pending ? <Skeleton className="h-4 w-full max-w-48" /> : <span className="whitespace-pre-wrap">{m.content}</span>}
                    </div>

                    {/* Book cards */}
                    {(m.books?.length ?? 0) > 0 && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {m.books!.map((b) => (
                          <div key={b.id} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                            <Link href={`/books/${b.id}`} className="w-16 shrink-0" aria-label={`مشاهده ${b.title}`}>
                              <CoverImage book={b} className="rounded-lg" />
                            </Link>
                            <div className="min-w-0 flex-1">
                              <Link href={`/books/${b.id}`} className="line-clamp-2 text-sm font-bold leading-6 text-slate-900 hover:underline dark:text-slate-100">
                                {b.title}
                              </Link>
                              <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{b.author}</p>
                              <div className="mt-1.5 flex items-center gap-2">
                                <RatingStars rating={b.rating} />
                                <Badge color={b.canBorrow ? "emerald" : b.canReserve ? "amber" : "red"}>{b.statusLabel}</Badge>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Actions */}
                    {(m.actions?.length ?? 0) > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {m.actions!.map((a, i) => (
                          <button
                            key={i}
                            disabled={actionBusy}
                            onClick={() => doAction(a.type, a.bookId)}
                            className={cn(
                              "flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors disabled:opacity-50",
                              a.type === "borrow" && "bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900",
                              a.type === "reserve" && "border border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white dark:border-slate-100 dark:text-slate-100 dark:hover:bg-slate-100 dark:hover:text-slate-900",
                              a.type === "open" && "border border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800",
                              a.type === "login" && "bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                            )}
                          >
                            {a.type === "borrow" && <BookMarked className="h-3.5 w-3.5" aria-hidden />}
                            {a.type === "reserve" && <CalendarClock className="h-3.5 w-3.5" aria-hidden />}
                            {a.type === "open" && <ExternalLink className="h-3.5 w-3.5" aria-hidden />}
                            {a.type === "login" && <LogIn className="h-3.5 w-3.5" aria-hidden />}
                            {a.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Chips */}
                    {(m.chips?.length ?? 0) > 0 && !m.pending && (
                      <div className="flex flex-wrap gap-1.5">
                        {m.chips!.map((c) => (
                          <button
                            key={c}
                            onClick={() => send(c)}
                            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] text-slate-500 transition-colors hover:border-slate-900 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-400 dark:hover:text-white"
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="sticky bottom-4 mt-6 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg shadow-slate-200/50 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/30"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="پیام خود را برای کتابیار بنویسید..."
          aria-label="پیام به کتابیار"
          className="h-11 w-full bg-transparent px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          maxLength={1000}
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white transition-colors hover:bg-slate-800 disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          aria-label="ارسال پیام"
        >
          <Send className="h-5 w-5 -scale-x-100" aria-hidden />
        </button>
      </form>
    </div>
  );
}
