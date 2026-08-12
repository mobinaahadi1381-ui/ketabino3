"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  BookMarked,
  RotateCcw,
  RefreshCw,
  CalendarClock,
  Heart,
  History,
  Bell,
  Banknote,
  User,
  Settings,
  Sparkles,
  Search,
  CreditCard,
  CheckCircle2,
  X,
  Monitor,
  Sun,
  Moon,
  ShieldCheck,
  Loader2,
  Clock,
} from "lucide-react";
import { useData, invalidate, toastSuccess, toastError } from "@/lib/api-client";
import { apiFetch, ApiError, cn, faCurrency, faDate, faNumber, faTimeAgo, daysUntil } from "@/lib/utils";
import { useAuth, useTheme } from "@/components/providers";
import { BookCard, CoverImage, type BookListItem } from "@/components/books";
import { Badge, Button, EmptyState, Field, Input, Modal, Pagination, RatingStars, Skeleton, Switch, Textarea } from "@/components/ui";

type LoanItem = {
  id: number;
  status: "active" | "overdue" | "returned";
  borrowedAt: string;
  dueAt: string;
  returnedAt: string | null;
  renewals: number;
  bookId: number;
  title: string;
  author: string;
  coverUrl: string;
  genre: string;
  copyCode: string;
  lateDays: number;
  dynamicFine: number;
  canRenew: boolean;
};

export default function DashboardSectionPage() {
  const { section } = useParams<{ section: string }>();
  switch (section) {
    case "library":
      return <LibrarySection />;
    case "loans":
      return <LoansSection />;
    case "reservations":
      return <ReservationsSection />;
    case "favorites":
      return <FavoritesSection />;
    case "history":
      return <HistorySection />;
    case "recommendations":
      return <RecommendationsSection />;
    case "notifications":
      return <NotificationsSection />;
    case "fines":
      return <FinesSection />;
    case "profile":
      return <ProfileSection />;
    case "settings":
      return <SettingsSection />;
    default:
      return (
        <EmptyState
          icon={Settings}
          title="صفحه پیدا نشد"
          description="این بخش در پنل کاربری وجود ندارد."
        />
      );
  }
}

// ---------------------------------------------------------------------------
// کتابخانه من — active loans with return / renew
// ---------------------------------------------------------------------------

function LibrarySection() {
  const loans = useData<{ items: LoanItem[] }>(
    "loans",
    useMemo(() => () => apiFetch<{ items: LoanItem[] }>("/api/loans"), [])
  );
  const [busyId, setBusyId] = useState<number | null>(null);

  const active = (loans.data?.items ?? []).filter((l) => l.status !== "returned");

  async function action(id: number, kind: "return" | "renew") {
    setBusyId(id);
    try {
      const res = await apiFetch<{ message: string }>(`/api/loans/${id}`, {
        method: "POST",
        body: JSON.stringify({ action: kind }),
      });
      invalidate("*");
      toastSuccess(kind === "return" ? "بازگشت کتاب" : "تمدید امانت", res.message);
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHead title="کتابخانه من" description="کتاب‌هایی که هم‌اکنون در امانت شما هستند" />
      {loans.loading ? (
        <SkeletonRows />
      ) : active.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title="هنوز کتابی امانت نگرفته‌اید"
          description="از کتابخانه کتابی انتخاب کنید و آن را امانت بگیرید؛ اینجا همیشه قابل مدیریت خواهد بود."
          action={
            <Link href="/books">
              <Button icon={BookMarked}>مرور کتابخانه</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {active.map((l) => {
            const total = new Date(l.dueAt).getTime() - new Date(l.borrowedAt).getTime();
            const elapsed = Date.now() - new Date(l.borrowedAt).getTime();
            const pct = Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)));
            const daysLeft = daysUntil(l.dueAt);
            return (
              <div key={l.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-start gap-4">
                  <div className="w-24 shrink-0 sm:w-28">
                    <CoverImage book={{ id: l.bookId, title: l.title, author: l.author, coverUrl: l.coverUrl }} className="rounded-xl" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/books/${l.bookId}`} className="text-base font-extrabold text-slate-900 hover:underline dark:text-slate-100">
                        {l.title}
                      </Link>
                      <Badge color={l.status === "overdue" ? "red" : "emerald"}>
                        {l.status === "overdue" ? "دیرکرد" : "در امانت"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">{l.author} · کد نسخه: <span dir="ltr">{l.copyCode}</span></p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <BookMarked className="h-3.5 w-3.5" aria-hidden />
                        امانت: {faDate(l.borrowedAt)}
                      </span>
                      <span className={cn("flex items-center gap-1.5", l.status === "overdue" && "text-red-600 dark:text-red-400")}>
                        <Clock className="h-3.5 w-3.5" aria-hidden />
                        {l.status === "overdue"
                          ? `${faNumber(l.lateDays)} روز دیرکرد — جریمه فعلی ${faCurrency(l.dynamicFine)}`
                          : daysLeft === 0
                            ? "آخرین روز بازگشت"
                            : `${faNumber(daysLeft)} روز تا بازگشت`}
                      </span>
                      <span>تمدید: {faNumber(l.renewals)} بار</span>
                    </div>
                    {/* progress */}
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-valuenow={pct} aria-label="پیشرفت دوره امانت">
                      <div
                        className={cn("h-full rounded-full", l.status === "overdue" ? "bg-red-500" : pct > 75 ? "bg-amber-400" : "bg-slate-900 dark:bg-slate-100")}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button size="sm" icon={RotateCcw} onClick={() => action(l.id, "return")} loading={busyId === l.id}>
                        بازگرداندن کتاب
                      </Button>
                      {l.status === "active" && l.canRenew && (
                        <Button size="sm" variant="outline" icon={RefreshCw} onClick={() => action(l.id, "renew")} loading={busyId === l.id}>
                          تمدید ۷ روزه
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// امانت‌های من — full history
// ---------------------------------------------------------------------------

function LoansSection() {
  const loans = useData<{ items: LoanItem[] }>(
    "loans",
    useMemo(() => () => apiFetch<{ items: LoanItem[] }>("/api/loans"), [])
  );
  const items = loans.data?.items ?? [];
  const active = items.filter((l) => l.status !== "returned");
  const returned = items.filter((l) => l.status === "returned");

  return (
    <div>
      <PageHead title="امانت‌های من" description="تاریخچه کامل امانت‌ها، بازگشت‌ها و تمدیدها" />
      {loans.loading ? (
        <SkeletonRows />
      ) : items.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title="تاریخچه امانت شما خالی است"
          description="اولین کتاب را امانت بگیرید تا سابقه شما اینجا ثبت شود."
          action={
            <Link href="/books">
              <Button>مرور کتابخانه</Button>
            </Link>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <th className="px-4 py-3 font-medium">کتاب</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">تاریخ امانت</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">موعد بازگشت</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">بازگردانده شده</th>
                <th className="px-4 py-3 font-medium">وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {[...active, ...returned].map((l) => (
                <tr key={l.id} className="border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50/60 dark:border-slate-800/60 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <Link href={`/books/${l.bookId}`} className="flex items-center gap-3">
                      <span className="w-9 shrink-0">
                        <CoverImage book={{ id: l.bookId, title: l.title, author: l.author, coverUrl: l.coverUrl }} className="rounded-md" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-bold text-slate-900 dark:text-slate-100">{l.title}</span>
                        <span className="text-xs text-slate-400">{l.author}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="hidden px-4 py-3 text-slate-500 sm:table-cell">{faDate(l.borrowedAt)}</td>
                  <td className="hidden px-4 py-3 text-slate-500 sm:table-cell">{faDate(l.dueAt)}</td>
                  <td className="hidden px-4 py-3 text-slate-500 md:table-cell">{l.returnedAt ? faDate(l.returnedAt) : "—"}</td>
                  <td className="px-4 py-3">
                    <Badge color={l.status === "active" ? "emerald" : l.status === "overdue" ? "red" : "slate"}>
                      {l.status === "active" ? "فعال" : l.status === "overdue" ? `دیرکرد ${faNumber(l.lateDays)} روز` : "بازگردانده شده"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// رزروهای من
// ---------------------------------------------------------------------------

function ReservationsSection() {
  const data = useData<{ items: Array<{ id: number; title: string; author: string; coverUrl: string; status: string; reservedAt: string; queuePosition: number; bookId: number; availableCopies: number }> }>(
    "reservations",
    useMemo(() => () => apiFetch("/api/reservations"), [])
  );
  const [busyId, setBusyId] = useState<number | null>(null);

  async function cancel(id: number) {
    setBusyId(id);
    try {
      await apiFetch(`/api/reservations?id=${id}`, { method: "DELETE" });
      invalidate("*");
      toastSuccess("رزرو لغو شد");
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHead title="رزروهای من" description="کتاب‌هایی که در صف دریافت آن‌ها هستید" />
      {data.loading ? (
        <SkeletonRows />
      ) : (data.data?.items ?? []).length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="رزرو فعالی ندارید"
          description="وقتی کتابی امانت داده شده باشد، می‌توانید آن را رزرو کنید تا در صف دریافت قرار بگیرید."
          action={
            <Link href="/books?availability=unavailable">
              <Button variant="outline">مشاهده کتاب‌های قابل رزرو</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {(data.data?.items ?? []).map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="w-16 shrink-0 sm:w-20">
                <CoverImage book={{ id: r.bookId, title: r.title, author: r.author, coverUrl: r.coverUrl }} className="rounded-xl" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/books/${r.bookId}`} className="font-extrabold text-slate-900 hover:underline dark:text-slate-100">
                    {r.title}
                  </Link>
                  <Badge color={r.status === "ready" ? "emerald" : "amber"}>
                    {r.status === "ready" ? "آماده دریافت" : `نفر ${faNumber(r.queuePosition)} در صف`}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">{r.author} · رزرو شده در {faDate(r.reservedAt)}</p>
                {r.status === "ready" && r.availableCopies > 0 && (
                  <p className="mt-1.5 text-xs text-emerald-600 dark:text-emerald-400">نسخه آزاد شده است؛ هم‌اکنون می‌توانید امانت بگیرید.</p>
                )}
              </div>
              <div className="flex gap-2">
                {r.status === "ready" && r.availableCopies > 0 && (
                  <Link href={`/books/${r.bookId}`}>
                    <Button size="sm" icon={BookMarked}>امانت گرفتن</Button>
                  </Link>
                )}
                <Button size="sm" variant="outline" icon={X} onClick={() => cancel(r.id)} loading={busyId === r.id}>
                  لغو رزرو
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// علاقه‌مندی‌ها
// ---------------------------------------------------------------------------

function FavoritesSection() {
  const data = useData<{ items: BookListItem[] }>(
    "favorites",
    useMemo(() => () => apiFetch<{ items: BookListItem[] }>("/api/favorites"), [])
  );

  return (
    <div>
      <PageHead title="علاقه‌مندی‌ها" description="کتاب‌هایی که نشان کرده‌اید" />
      {data.loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[2/3] rounded-2xl" />
          ))}
        </div>
      ) : (data.data?.items ?? []).length === 0 ? (
        <EmptyState
          icon={Heart}
          title="هنوز کتابی به علاقه‌مندی‌ها اضافه نکرده‌اید"
          description="با کلیک روی قلب هر کتاب، آن را اینجا نگه دارید تا بعداً راحت پیدا کنید."
          action={
            <Link href="/books">
              <Button>مرور کتابخانه</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {(data.data?.items ?? []).map((b) => (
            <BookCard key={b.id} book={b} />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// تاریخچه
// ---------------------------------------------------------------------------

const HISTORY_LABELS: Record<string, { label: string; color: "emerald" | "sky" | "amber" | "violet" | "slate" }> = {
  view: { label: "مشاهده", color: "sky" },
  search: { label: "جست‌وجو", color: "slate" },
  borrow: { label: "امانت", color: "emerald" },
  return: { label: "بازگشت", color: "amber" },
  favorite: { label: "علاقه‌مندی", color: "violet" },
};

function HistorySection() {
  const data = useData<{ items: Array<{ id: string; type: string; title: string; bookId: number | null; coverUrl: string | null; createdAt: string }> }>(
    "history",
    useMemo(() => () => apiFetch("/api/history"), [])
  );

  return (
    <div>
      <PageHead title="تاریخچه فعالیت" description="کتاب‌های دیده‌شده، جست‌وجوها، امانت‌ها و بازگشت‌ها" />
      {data.loading ? (
        <SkeletonRows />
      ) : (data.data?.items ?? []).length === 0 ? (
        <EmptyState icon={History} title="تاریخچه خالی است" description="فعالیت‌های شما در کتابخانه اینجا ثبت می‌شود." />
      ) : (
        <div className="relative space-y-4 before:absolute before:inset-y-2 before:right-[18px] before:w-px before:bg-slate-200 dark:before:bg-slate-800">
          {(data.data?.items ?? []).map((h) => {
            const meta = HISTORY_LABELS[h.type] ?? { label: h.type, color: "slate" as const };
            return (
              <div key={h.id} className="relative flex items-start gap-4 pr-1">
                <span className={cn("relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700")}>
                  {h.type === "search" ? (
                    <Search className="h-4 w-4 text-slate-400" aria-hidden />
                  ) : (
                    <History className="h-4 w-4 text-slate-400" aria-hidden />
                  )}
                </span>
                <div className="flex-1 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {h.bookId ? (
                      <Link href={`/books/${h.bookId}`} className="font-bold text-slate-900 hover:underline dark:text-slate-100">
                        {h.title}
                      </Link>
                    ) : (
                      <span className="font-bold text-slate-900 dark:text-slate-100">{h.title}</span>
                    )}
                    <Badge color={meta.color}>{meta.label}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{faTimeAgo(h.createdAt)}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// پیشنهادهای هوشمند
// ---------------------------------------------------------------------------

function RecommendationsSection() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const data = useData<{ items: Array<BookListItem & { reason: string; score: number }>; personalized: boolean }>(
    "recommendations",
    useMemo(() => () => apiFetch("/api/recommendations?limit=20"), [user?.id])
  );
  const items = data.data?.items ?? [];
  const perPage = 12;
  const totalPages = Math.max(1, Math.ceil(items.length / perPage));
  const pageItems = items.slice((page - 1) * perPage, page * perPage);

  return (
    <div>
      <PageHead
        title="پیشنهادهای هوشمند"
        description={
          data.data?.personalized
            ? "بر اساس علاقه‌مندی‌ها، سابقه امانت، کتاب‌های مشاهده‌شده و جست‌وجوهای شما"
            : "بر اساس امتیاز و محبوبیت کتاب‌ها؛ برای پیشنهاد شخصی‌سازی‌شده وارد حساب شوید"
        }
      />
      {data.loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[2/3] rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="پیشنهادی ساخته نشد"
          description="کمی با کتابخانه کار کنید تا موتور پیشنهاد بتواند سلیقه شما را بشناسد."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {pageItems.map((b) => (
              <div key={b.id} className="flex flex-col">
                <BookCard book={b} />
                <p className="mt-2 line-clamp-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-center text-[11px] text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                  {b.reason}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-8">
            <Pagination page={page} totalPages={totalPages} onChange={setPage} />
          </div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// اعلان‌ها
// ---------------------------------------------------------------------------

function NotificationsSection() {
  const data = useData<{ items: Array<{ id: number; type: string; title: string; message: string; read: boolean; createdAt: string; bookId: number | null }> }>(
    "notifications",
    useMemo(() => () => apiFetch("/api/notifications"), [])
  );

  async function markRead(id: number) {
    await apiFetch("/api/notifications", { method: "PATCH", body: JSON.stringify({ id }) }).catch(() => {});
    invalidate("notifications");
  }

  async function markAll() {
    await apiFetch("/api/notifications", { method: "POST", body: JSON.stringify({ all: true }) }).catch(() => {});
    invalidate("notifications");
    toastSuccess("همه اعلان‌ها خوانده شدند");
  }

  const items = data.data?.items ?? [];
  const unread = items.filter((n) => !n.read).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHead title="اعلان‌ها" description={`${faNumber(unread)} اعلان خوانده‌نشده`} />
        {unread > 0 && (
          <Button size="sm" variant="outline" onClick={markAll}>خواندن همه</Button>
        )}
      </div>
      {data.loading ? (
        <SkeletonRows />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="اعلانی ندارید"
          description="رویدادهای مرتبط با حساب شما (امانت، رزرو، جریمه و...) اینجا نمایش داده می‌شود."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <button
              key={n.id}
              onClick={() => markRead(n.id)}
              className={cn(
                "flex w-full items-start gap-3 rounded-2xl border p-4 text-right transition-colors",
                n.read
                  ? "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                  : "border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60"
              )}
            >
              <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", n.read ? "bg-slate-200 dark:bg-slate-700" : "bg-slate-900 dark:bg-slate-100")} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-slate-100">{n.title}</span>
                  <span className="text-[11px] text-slate-400">{faTimeAgo(n.createdAt)}</span>
                </span>
                <span className="mt-1 block text-sm leading-6 text-slate-600 dark:text-slate-400">{n.message}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// جریمه‌ها + پرداخت آزمایشی
// ---------------------------------------------------------------------------

type FineItem = {
  id: number;
  amount: number;
  lateDays: number;
  status: "unpaid" | "paid" | "waived";
  createdAt: string;
  paidAt: string | null;
  bookTitle: string;
  bookId: number;
};

function FinesSection() {
  const data = useData<{ items: FineItem[]; unpaidTotal: number }>(
    "fines",
    useMemo(() => () => apiFetch<{ items: FineItem[]; unpaidTotal: number }>("/api/fines"), [])
  );
  const [paying, setPaying] = useState<FineItem | null>(null);
  const [payState, setPayState] = useState<"confirm" | "processing" | "done">("confirm");
  const [refCode, setRefCode] = useState("");

  async function pay() {
    if (!paying) return;
    setPayState("processing");
    await new Promise((r) => setTimeout(r, 1500));
    try {
      const res = await apiFetch<{ message: string; refCode: string }>("/api/fines", {
        method: "POST",
        body: JSON.stringify({ fineId: paying.id }),
      });
      setRefCode(res.refCode);
      setPayState("done");
      invalidate("*");
      toastSuccess("پرداخت موفق", res.message);
    } catch (e) {
      setPayState("confirm");
      toastError("پرداخت ناموفق", e instanceof ApiError ? e.message : "خطایی رخ داد");
    }
  }

  const items = data.data?.items ?? [];

  return (
    <div>
      <PageHead
        title="جریمه‌های دیرکرد"
        description={
          data.data && data.data.unpaidTotal > 0
            ? `مجموع جریمه پرداخت‌نشده: ${faCurrency(data.data.unpaidTotal)}`
            : "شما هیچ جریمه پرداخت‌نشده‌ای ندارید"
        }
      />
      {data.loading ? (
        <SkeletonRows />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Banknote}
          title="جریمه‌ای ثبت نشده است"
          description="در صورت دیرکرد در بازگشت کتاب، جریمه روزانه ۵٬۰۰۰ تومان اینجا ثبت می‌شود."
        />
      ) : (
        <div className="space-y-3">
          {items.map((f) => (
            <div key={f.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/books/${f.bookId}`} className="font-extrabold text-slate-900 hover:underline dark:text-slate-100">
                    {f.bookTitle}
                  </Link>
                  <Badge color={f.status === "unpaid" ? "red" : f.status === "paid" ? "emerald" : "slate"}>
                    {f.status === "unpaid" ? "پرداخت‌نشده" : f.status === "paid" ? "پرداخت شده" : "بخشیده شده"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {faNumber(f.lateDays)} روز دیرکرد · ثبت در {faDate(f.createdAt)}
                  {f.paidAt && ` · پرداخت در ${faDate(f.paidAt)}`}
                </p>
              </div>
              <div className="text-left">
                <p className="text-lg font-extrabold text-slate-900 dark:text-slate-100">{faCurrency(f.amount)}</p>
                {f.status === "unpaid" && (
                  <Button size="sm" className="mt-1.5" icon={CreditCard} onClick={() => { setPaying(f); setPayState("confirm"); }}>
                    پرداخت جریمه
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Mock payment modal */}
      <Modal open={Boolean(paying)} onClose={() => { if (payState !== "processing") setPaying(null); }} title="پرداخت جریمه" size="sm">
        {paying && payState === "confirm" && (
          <div>
            <div className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800/60">
              <div className="flex justify-between py-1">
                <span className="text-slate-500">کتاب</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">{paying.bookTitle}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">روزهای دیرکرد</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">{faNumber(paying.lateDays)} روز</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 py-1 pt-3 dark:border-slate-700">
                <span className="text-slate-500">مبلغ قابل پرداخت</span>
                <span className="text-base font-extrabold text-slate-900 dark:text-slate-100">{faCurrency(paying.amount)}</span>
              </div>
            </div>
            <p className="mt-3 text-xs leading-6 text-slate-400">
              این یک درگاه پرداخت آزمایشی است و مبلغی واقعی کسر نمی‌شود. پس از تأیید، رسید پرداخت در سامانه ثبت می‌گردد.
            </p>
            <div className="mt-5 flex gap-2">
              <Button className="flex-1" icon={CreditCard} onClick={pay}>پرداخت آزمایشی</Button>
              <Button variant="secondary" onClick={() => setPaying(null)}>انصراف</Button>
            </div>
          </div>
        )}
        {paying && payState === "processing" && (
          <div className="flex flex-col items-center py-8">
            <Loader2 className="h-10 w-10 animate-spin text-slate-400" aria-hidden />
            <p className="mt-4 text-sm text-slate-500">در حال اتصال به درگاه پرداخت...</p>
          </div>
        )}
        {paying && payState === "done" && (
          <div className="flex flex-col items-center py-6 text-center">
            <CheckCircle2 className="h-14 w-14 text-emerald-500" aria-hidden />
            <h3 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-slate-100">پرداخت با موفقیت انجام شد</h3>
            <p className="mt-2 text-sm text-slate-500">کد رهگیری: <b dir="ltr">{refCode}</b></p>
            <Button className="mt-5 w-full" onClick={() => setPaying(null)}>بستن</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// پروفایل
// ---------------------------------------------------------------------------

function ProfileSection() {
  const { user, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    phone: user?.phone ?? "",
    avatarUrl: user?.avatarUrl ?? "",
    bio: user?.bio ?? "",
  });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/user/settings", {
        method: "PATCH",
        body: JSON.stringify(form),
      });
      await refresh();
      toastSuccess(res.message);
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHead title="پروفایل کاربری" description="اطلاعات عمومی شما که در نظرات و فعالیت‌ها نمایش داده می‌شود" />
      <form onSubmit={save} className="max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-4 pb-4">
          {form.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={form.avatarUrl} alt="" className="h-16 w-16 rounded-2xl object-cover ring-2 ring-slate-200 dark:ring-slate-700" />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 text-xl font-extrabold text-white dark:bg-slate-100 dark:text-slate-900">
              {user?.firstName?.[0] ?? "ک"}
            </span>
          )}
          <div>
            <p className="font-extrabold text-slate-900 dark:text-slate-100">{user?.firstName} {user?.lastName}</p>
            <p className="text-xs text-slate-400" dir="ltr">{user?.email}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="نام">
            <Input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
          </Field>
          <Field label="نام خانوادگی">
            <Input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
          </Field>
        </div>
        <Field label="شماره موبایل">
          <Input dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="09123456789" />
        </Field>
        <Field label="تصویر پروفایل (نشانی تصویر)" hint="نشانی مستقیم تصویر؛ در صورت خالی بودن، حرف اول نام شما نمایش داده می‌شود">
          <Input dir="ltr" value={form.avatarUrl} onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })} placeholder="https://..." />
        </Field>
        <Field label="درباره من">
          <Textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        </Field>
        <Button type="submit" loading={busy} icon={User}>ذخیره اطلاعات</Button>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// تنظیمات
// ---------------------------------------------------------------------------

function SettingsSection() {
  const { user, refresh } = useAuth();
  const { theme, setTheme } = useTheme();
  const [tab, setTab] = useState<"account" | "security" | "appearance" | "notifications">("account");
  const [busy, setBusy] = useState(false);

  // account
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? "");
  // security
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  // notifications
  const [notif, setNotif] = useState({
    notifyDueSoon: user?.settings.notifyDueSoon ?? true,
    notifyOverdue: user?.settings.notifyOverdue ?? true,
    notifyReservation: user?.settings.notifyReservation ?? true,
    notifyBookAvailable: user?.settings.notifyBookAvailable ?? true,
    notifyRecommendations: user?.settings.notifyRecommendations ?? true,
  });

  async function saveAccount(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/user/settings", {
        method: "PATCH",
        body: JSON.stringify({ firstName, lastName, phone, avatarUrl }),
      });
      await refresh();
      toastSuccess(res.message);
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toastError("خطا", "رمز عبور جدید و تکرار آن یکسان نیستند.");
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/user/settings", {
        method: "PATCH",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      toastSuccess(res.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  async function saveNotif(key: keyof typeof notif, value: boolean) {
    setNotif((p) => ({ ...p, [key]: value }));
    try {
      await apiFetch("/api/user/settings", { method: "PATCH", body: JSON.stringify({ [key]: value }) });
      await refresh();
      toastSuccess("تنظیمات ذخیره شد");
    } catch {
      toastError("خطا", "ذخیره تنظیمات انجام نشد");
    }
  }

  const tabs = [
    { key: "account" as const, label: "اطلاعات حساب", icon: User },
    { key: "security" as const, label: "امنیت", icon: ShieldCheck },
    { key: "appearance" as const, label: "ظاهر", icon: Monitor },
    { key: "notifications" as const, label: "اعلان‌ها", icon: Bell },
  ];

  return (
    <div>
      <PageHead title="تنظیمات" description="مدیریت حساب، امنیت، ظاهر و اعلان‌ها" />

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="بخش‌های تنظیمات">
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors",
              tab === t.key
                ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            )}
          >
            <t.icon className="h-4 w-4" aria-hidden />
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-5 max-w-xl rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        {tab === "account" && (
          <form onSubmit={saveAccount} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="نام">
                <Input required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </Field>
              <Field label="نام خانوادگی">
                <Input required value={lastName} onChange={(e) => setLastName(e.target.value)} />
              </Field>
            </div>
            <Field label="شماره موبایل">
              <Input dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
            <Field label="تصویر پروفایل (نشانی تصویر)">
              <Input dir="ltr" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://..." />
            </Field>
            <Button type="submit" loading={busy}>ذخیره اطلاعات حساب</Button>
          </form>
        )}

        {tab === "security" && (
          <form onSubmit={savePassword} className="space-y-4">
            <p className="rounded-xl bg-slate-50 p-3.5 text-xs leading-6 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              رمز عبور جدید به صورت هش‌شده در پایگاه داده ذخیره می‌شود و هرگز به صورت متن ساده نگهداری نمی‌گردد.
            </p>
            <Field label="رمز عبور فعلی">
              <Input type="password" dir="ltr" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
            </Field>
            <Field label="رمز عبور جدید" hint="حداقل ۸ کاراکتر شامل حرف و عدد">
              <Input type="password" dir="ltr" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
            </Field>
            <Field label="تکرار رمز عبور جدید">
              <Input type="password" dir="ltr" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
            </Field>
            <Button type="submit" loading={busy} icon={ShieldCheck}>تغییر رمز عبور</Button>
          </form>
        )}

        {tab === "appearance" && (
          <div className="space-y-3" role="radiogroup" aria-label="انتخاب حالت نمایش">
            <p className="text-sm leading-6 text-slate-500 dark:text-slate-400">
              انتخاب شما پس از خروج و در دستگاه‌های دیگر نیز حفظ می‌شود (ذخیره در پایگاه داده).
            </p>
            {[
              { value: "light" as const, label: "روشن", desc: "پس‌زمینه روشن و متن تیره", icon: Sun },
              { value: "dark" as const, label: "تاریک", desc: "پس‌زمینه تیره و متن روشن", icon: Moon },
              { value: "system" as const, label: "مطابق تنظیمات سیستم", desc: "بر اساس حالت سیستم‌عامل", icon: Monitor },
            ].map((opt) => (
              <button
                key={opt.value}
                role="radio"
                aria-checked={theme === opt.value}
                onClick={() => setTheme(opt.value)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border p-4 text-right transition-colors",
                  theme === opt.value
                    ? "border-slate-900 bg-slate-50 dark:border-slate-100 dark:bg-slate-800/60"
                    : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40"
                )}
              >
                <opt.icon className="h-5 w-5 shrink-0 text-slate-500" aria-hidden />
                <span>
                  <span className="block text-sm font-bold text-slate-900 dark:text-slate-100">{opt.label}</span>
                  <span className="text-xs text-slate-400">{opt.desc}</span>
                </span>
                {theme === opt.value && <CheckCircle2 className="mr-auto h-5 w-5 text-slate-900 dark:text-slate-100" aria-hidden />}
              </button>
            ))}
          </div>
        )}

        {tab === "notifications" && (
          <div className="space-y-1">
            {[
              { key: "notifyDueSoon" as const, label: "یادآوری موعد بازگشت", desc: "چند روز مانده به موعد بازگشت کتاب، یادآوری می‌شود" },
              { key: "notifyOverdue" as const, label: "اعلان دیرکرد", desc: "در صورت گذشتن موعد بازگشت، هشدار داده می‌شود" },
              { key: "notifyReservation" as const, label: "اعلان رزرو", desc: "ثبت و لغو رزرو به شما اطلاع داده می‌شود" },
              { key: "notifyBookAvailable" as const, label: "اعلان موجود شدن کتاب", desc: "وقتی کتاب رزروشده آزاد شود، خبر می‌گیرید" },
              { key: "notifyRecommendations" as const, label: "پیشنهادهای کتاب", desc: "پیشنهادهای هوشمند کتابخانه به شما اطلاع داده می‌شود" },
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-4 dark:border-slate-800">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.label}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{item.desc}</p>
                </div>
                <Switch checked={notif[item.key]} onChange={(v) => saveNotif(item.key, v)} label={item.label} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

function PageHead({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">{title}</h1>
      {description && <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-20 rounded-2xl" />
      ))}
    </div>
  );
}
