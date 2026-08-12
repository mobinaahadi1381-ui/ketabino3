"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  BookOpen,
  Layers,
  Users,
  BookMarked,
  CalendarClock,
  Banknote,
  AlertTriangle,
  CreditCard,
  CheckCircle2,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { useData } from "@/lib/api-client";
import { apiFetch, faCurrency, faNumber } from "@/lib/utils";
import { Skeleton } from "@/components/ui";

type AdminStats = {
  counts: {
    books: number;
    copies: number;
    copiesAvailable: number;
    copiesBorrowed: number;
    copiesLost: number;
    users: number;
    activeLoans: number;
    overdueLoans: number;
    reservations: number;
    finesUnpaidCount: number;
    finesUnpaidSum: number;
    payments: number;
    genres: number;
  };
  charts: {
    loansByDay: Array<{ d: string; c: number }>;
    usersByMonth: Array<{ m: string; c: number }>;
    topBooks: Array<{ title: string; c: number }>;
    topGenres: Array<{ name: string; c: number }>;
    loanStatus: Array<{ status: string; c: number }>;
  };
};

const STATUS_LABELS: Record<string, string> = {
  active: "فعال",
  overdue: "دیرکرد",
  returned: "بازگردانده شده",
};

export default function AdminDashboard() {
  const data = useData<AdminStats>("admin-stats", useMemo(() => () => apiFetch<AdminStats>("/api/admin"), []));

  const stats = [
    { label: "عنوان کتاب", value: data.data?.counts.books, icon: BookOpen, href: "/admin/books" },
    { label: "نسخه کتاب", value: data.data?.counts.copies, icon: Layers, href: "/admin/books" },
    { label: "نسخه‌های موجود", value: data.data?.counts.copiesAvailable, icon: CheckCircle2, href: "/admin/books", tone: "text-emerald-600 dark:text-emerald-400" },
    { label: "نسخه‌های امانت‌داده‌شده", value: data.data?.counts.copiesBorrowed, icon: BookMarked, href: "/admin/books", tone: "text-amber-600 dark:text-amber-400" },
    { label: "نسخه‌های مفقود", value: data.data?.counts.copiesLost, icon: AlertTriangle, href: "/admin/books", tone: "text-red-600 dark:text-red-400" },
    { label: "کاربران", value: data.data?.counts.users, icon: Users, href: "/admin/users" },
    { label: "امانت فعال", value: data.data?.counts.activeLoans, icon: BookMarked, href: "/admin/fines" },
    { label: "رزرو در صف", value: data.data?.counts.reservations, icon: CalendarClock, href: "/admin/books" },
    { label: "دیرکردها", value: data.data?.counts.overdueLoans, icon: AlertTriangle, href: "/admin/fines", tone: "text-red-600 dark:text-red-400" },
    { label: "جریمه‌های پرداخت‌نشده", value: data.data?.counts.finesUnpaidCount, icon: Banknote, href: "/admin/fines", tone: "text-red-600 dark:text-red-400" },
    { label: "پرداخت‌های ثبت‌شده", value: data.data?.counts.payments, icon: CreditCard, href: "/admin/fines" },
    { label: "ژانرها", value: data.data?.counts.genres, icon: BookOpen, href: "/admin/books" },
  ];

  if (!data.data) {
    return (
      <div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="mt-6 h-72 rounded-2xl" />
      </div>
    );
  }

  const { counts, charts } = data.data;
  const maxLoanDay = Math.max(1, ...charts.loansByDay.map((d) => d.c));
  const maxTopBook = Math.max(1, ...charts.topBooks.map((d) => d.c));
  const maxGenre = Math.max(1, ...charts.topGenres.map((d) => d.c));

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="group rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between">
              <span className={`text-2xl font-extrabold ${s.tone ?? "text-slate-900 dark:text-white"}`}>{faNumber(s.value ?? 0)}</span>
              <s.icon className="h-5 w-5 text-slate-300 dark:text-slate-600" aria-hidden />
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{s.label}</p>
          </Link>
        ))}
      </div>

      {/* Unpaid fines alert */}
      {counts.finesUnpaidSum > 0 && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 dark:border-red-900 dark:bg-red-950/40">
          <div className="flex items-center gap-3">
            <Banknote className="h-6 w-6 text-red-500" aria-hidden />
            <div>
              <p className="text-sm font-extrabold text-red-800 dark:text-red-200">جریمه‌های پرداخت‌نشده</p>
              <p className="mt-0.5 text-xs text-red-600 dark:text-red-400">
                {faNumber(counts.finesUnpaidCount)} مورد به مجموع {faCurrency(counts.finesUnpaidSum)}
              </p>
            </div>
          </div>
          <Link href="/admin/fines" className="text-sm font-bold text-red-700 underline underline-offset-4 dark:text-red-300">
            مدیریت جریمه‌ها
          </Link>
        </div>
      )}

      {/* Charts */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Loans per day */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">تعداد امانت‌ها در ۳۰ روز گذشته</h2>
          <div className="mt-4 h-56" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.loansByDay}>
                <defs>
                  <linearGradient id="loanGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0f172a" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#0f172a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="d" tickFormatter={(v) => faNumber(Number(String(v).slice(8))) + " ام"} tickLine={false} axisLine={false} interval={4} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                <Tooltip formatter={(v) => [faNumber(Number(v)), "امانت"]} labelFormatter={(v) => String(v)} />
                <Area type="monotone" dataKey="c" stroke="#0f172a" strokeWidth={2} fill="url(#loanGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Users per month */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">رشد کاربران در ۶ ماه اخیر</h2>
          <div className="mt-4 h-56" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.usersByMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="m" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                <Tooltip formatter={(v) => [faNumber(Number(v)), "کاربر جدید"]} labelFormatter={(v) => String(v)} />
                <Bar dataKey="c" fill="#0f172a" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top books & genres */}
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">محبوب‌ترین کتاب‌ها (بر اساس امانت)</h2>
          {charts.topBooks.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">هنوز امانتی ثبت نشده است.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {charts.topBooks.map((b, i) => (
                <div key={b.title} className="flex items-center gap-3">
                  <span className="w-6 text-xs font-bold text-slate-400">{faNumber(i + 1)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-slate-700 dark:text-slate-300">{b.title}</span>
                      <span className="shrink-0 text-slate-400">{faNumber(b.c)} امانت</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-slate-900 dark:bg-slate-100" style={{ width: `${(b.c / maxTopBook) * 100}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">محبوب‌ترین ژانرها</h2>
          {charts.topGenres.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">هنوز داده‌ای ثبت نشده است.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {charts.topGenres.map((g) => (
                <div key={g.name} className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-slate-700 dark:text-slate-300">{g.name}</span>
                      <span className="shrink-0 text-slate-400">{faNumber(g.c)} امانت</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-teal-700 dark:bg-teal-400" style={{ width: `${(g.c / maxGenre) * 100}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">وضعیت امانت‌ها</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {charts.loanStatus.map((s) => (
                <span key={s.status} className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {STATUS_LABELS[s.status] ?? s.status}: <b>{faNumber(s.c)}</b>
                </span>
              ))}
              {charts.loanStatus.length === 0 && <span className="text-xs text-slate-400">—</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
