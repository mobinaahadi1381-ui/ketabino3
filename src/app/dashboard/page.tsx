"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  BookMarked,
  CalendarClock,
  Heart,
  Banknote,
  Bell,
  Sparkles,
  ArrowLeft,
  Clock,
} from "lucide-react";
import { useData } from "@/lib/api-client";
import { apiFetch, faCurrency, faDate, faNumber, faTimeAgo } from "@/lib/utils";
import { useAuth } from "@/components/providers";
import { CoverImage, type BookListItem } from "@/components/books";
import { Badge, EmptyState, RatingStars, Skeleton } from "@/components/ui";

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

export default function DashboardPage() {
  const { user } = useAuth();

  const loans = useData<{ items: LoanItem[] }>(
    "loans",
    useMemo(() => () => apiFetch<{ items: LoanItem[] }>("/api/loans"), [])
  );
  const reservations = useData<{ items: Array<{ id: number; title: string; status: string; queuePosition: number; bookId: number }> }>(
    "reservations",
    useMemo(() => () => apiFetch("/api/reservations"), [])
  );
  const favorites = useData<{ ids: number[] }>(
    "favorites",
    useMemo(() => () => apiFetch<{ ids: number[] }>("/api/favorites?ids=1"), [])
  );
  const fines = useData<{ items: unknown[]; unpaidTotal: number }>(
    "fines",
    useMemo(() => () => apiFetch<{ items: unknown[]; unpaidTotal: number }>("/api/fines"), [])
  );
  const notifications = useData<{ items: Array<{ id: number; title: string; message: string; read: boolean; createdAt: string }> }>(
    "notifications",
    useMemo(() => () => apiFetch("/api/notifications"), [])
  );
  const recs = useData<{ items: Array<BookListItem & { reason: string }> }>(
    "recommendations",
    useMemo(() => () => apiFetch<{ items: Array<BookListItem & { reason: string }> }>("/api/recommendations?limit=4"), [])
  );

  const active = (loans.data?.items ?? []).filter((l) => l.status !== "returned");
  const overdue = active.filter((l) => l.status === "overdue");
  const stats = [
    {
      label: "امانت‌های فعال",
      value: faNumber(active.length),
      icon: BookMarked,
      href: "/dashboard/loans",
      tone: "text-slate-900 dark:text-white",
    },
    {
      label: "رزروها",
      value: faNumber(reservations.data?.items.length ?? 0),
      icon: CalendarClock,
      href: "/dashboard/reservations",
      tone: "text-slate-900 dark:text-white",
    },
    {
      label: "علاقه‌مندی‌ها",
      value: faNumber(favorites.data?.ids.length ?? 0),
      icon: Heart,
      href: "/dashboard/favorites",
      tone: "text-slate-900 dark:text-white",
    },
    {
      label: "جریمه پرداخت‌نشده",
      value: fines.data ? faCurrency(fines.data.unpaidTotal) : "—",
      icon: Banknote,
      href: "/dashboard/fines",
      tone: fines.data && fines.data.unpaidTotal > 0 ? "text-red-600 dark:text-red-400" : "text-slate-900 dark:text-white",
    },
  ];

  const unread = (notifications.data?.items ?? []).filter((n) => !n.read).length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          سلام، {user?.firstName} عزیز
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
          اینجا نمای کلی کتابخانه شخصی شماست؛ همه چیز واقعی و به‌روز از پایگاه داده.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="group rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-slate-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <span className={`text-2xl font-extrabold ${s.tone}`}>{s.value}</span>
              <s.icon className="h-5 w-5 text-slate-300 transition-colors group-hover:text-slate-500 dark:text-slate-600" aria-hidden />
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{s.label}</p>
          </Link>
        ))}
      </div>

      {/* Overdue alert */}
      {overdue.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/40">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-red-500" aria-hidden />
          <div className="text-sm leading-7 text-red-800 dark:text-red-200">
            <p className="font-bold">هشدار دیرکرد</p>
            <p>
              {overdue.map((l) => `«${l.title}»`).join("، ")} موعد بازگشتشان گذشته است. هر چه زودتر بازگردانید تا جریمه بیشتری ثبت نشود.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Active loans */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <SectionHead title="امانت‌های فعال" href="/dashboard/loans" />
          {loans.loading ? (
            <SkeletonList />
          ) : active.length === 0 ? (
            <MiniEmpty icon={BookMarked} text="امانت فعالی ندارید" href="/books" cta="مرور کتابخانه" />
          ) : (
            <div className="mt-4 space-y-3">
              {active.slice(0, 3).map((l) => (
                <Link key={l.id} href={`/books/${l.bookId}`} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60">
                  <div className="w-12 shrink-0">
                    <CoverImage book={{ id: l.bookId, title: l.title, author: l.author, coverUrl: l.coverUrl }} className="rounded-lg" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">{l.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {l.status === "overdue" ? (
                        <span className="text-red-600 dark:text-red-400">{faNumber(l.lateDays)} روز دیرکرد</span>
                      ) : (
                        <>بازگشت تا {faDate(l.dueAt)}</>
                      )}
                    </p>
                  </div>
                  <Badge color={l.status === "overdue" ? "red" : "emerald"}>{l.status === "overdue" ? "دیرکرد" : "فعال"}</Badge>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Notifications */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <SectionHead title="آخرین اعلان‌ها" href="/dashboard/notifications" badge={unread} />
          {notifications.loading ? (
            <SkeletonList />
          ) : (notifications.data?.items ?? []).length === 0 ? (
            <MiniEmpty icon={Bell} text="اعلانی ندارید" href="/dashboard/notifications" cta="مشاهده اعلان‌ها" />
          ) : (
            <div className="mt-4 space-y-3">
              {(notifications.data?.items ?? []).slice(0, 3).map((n) => (
                <div key={n.id} className="flex gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-slate-200 dark:bg-slate-700" : "bg-slate-900 dark:bg-slate-100"}`} aria-hidden />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{n.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{n.message}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{faTimeAgo(n.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recommendations preview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <SectionHead title="پیشنهاد هوشمند برای شما" href="/dashboard/recommendations" />
        {recs.loading ? (
          <SkeletonList />
        ) : (recs.data?.items ?? []).length === 0 ? (
          <MiniEmpty icon={Sparkles} text="هنوز پیشنهادی ساخته نشده" href="/dashboard/recommendations" cta="ساخت پیشنهادها" />
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(recs.data?.items ?? []).slice(0, 4).map((b) => (
              <Link key={b.id} href={`/books/${b.id}`} className="group flex gap-3 rounded-xl border border-slate-100 p-3 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60">
                <div className="w-14 shrink-0">
                  <CoverImage book={b} className="rounded-lg" />
                </div>
                <div className="min-w-0">
                  <p className="line-clamp-2 text-xs font-bold leading-5 text-slate-900 dark:text-slate-100">{b.title}</p>
                  <div className="mt-1.5"><RatingStars rating={b.rating} /></div>
                  <p className="mt-1 line-clamp-1 text-[10px] text-slate-400">{b.reason}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SectionHead({ title, href, badge }: { title: string; href: string; badge?: number }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{title}</h2>
      <Link href={href} className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white">
        مشاهده همه
        {badge !== undefined && badge > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {faNumber(badge)}
          </span>
        )}
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
      </Link>
    </div>
  );
}

function SkeletonList() {
  return (
    <div className="mt-4 space-y-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-16 rounded-xl" />
      ))}
    </div>
  );
}

function MiniEmpty({ icon: Icon, text, href, cta }: { icon: typeof Bell; text: string; href: string; cta: string }) {
  return (
    <EmptyState
      icon={Icon}
      title={text}
      action={
        <Link href={href} className="text-sm font-medium text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900 dark:text-slate-100 dark:decoration-slate-700">
          {cta}
        </Link>
      }
    />
  );
}
