"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Library,
  BookMarked,
  CalendarClock,
  Heart,
  History,
  Sparkles,
  Bot,
  Bell,
  Banknote,
  User,
  Settings,
  LogOut,
  UserPlus,
  LogIn,
  BookOpen,
  ScrollText,
  Home,
} from "lucide-react";
import { useAuth } from "@/components/providers";
import { Logo } from "@/components/site-header";
import { Button, EmptyState, Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "داشبورد", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/library", label: "کتابخانه من", icon: Library },
  { href: "/dashboard/loans", label: "امانت‌های من", icon: BookMarked },
  { href: "/dashboard/reservations", label: "رزروهای من", icon: CalendarClock },
  { href: "/dashboard/favorites", label: "علاقه‌مندی‌ها", icon: Heart },
  { href: "/dashboard/history", label: "تاریخچه", icon: History },
  { href: "/dashboard/recommendations", label: "پیشنهادهای هوشمند", icon: Sparkles },
  { href: "/assistant", label: "کتابیار", icon: Bot },
  { href: "/dashboard/notifications", label: "اعلان‌ها", icon: Bell },
  { href: "/dashboard/fines", label: "جریمه‌های دیرکرد", icon: Banknote },
  { href: "/dashboard/profile", label: "پروفایل", icon: User },
  { href: "/dashboard/settings", label: "پنل تنظیمات", icon: Settings },
  { href: "/rules", label: "قوانین کتابخانه", icon: ScrollText },
  { href: "/", label: "بازگشت به خانه", icon: Home },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <Skeleton className="h-10 w-1/3 rounded-xl" />
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 sm:px-6">
        <EmptyState
          icon={BookOpen}
          title="حساب کاربری لازم است"
          description="برای استفاده از امکانات شخصی کتابینو ابتدا حساب کاربری خود را ایجاد کنید."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/auth?tab=register">
                <Button icon={UserPlus}>ایجاد حساب کاربری</Button>
              </Link>
              <Link href="/auth?tab=login">
                <Button variant="outline" icon={LogIn}>ورود به حساب</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  async function doLogout() {
    await logout();
    router.push("/");
    router.refresh();
  }

  const isActive = (item: (typeof NAV)[number]) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-[250px_1fr]">
        {/* Sidebar */}
        <aside aria-label="منوی پنل کاربری">
          <div className="lg:sticky lg:top-24">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <Link href="/dashboard" className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-sm font-extrabold text-white dark:bg-slate-100 dark:text-slate-900">
                  {user.firstName?.[0] ?? "ک"}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                    {user.firstName} {user.lastName}
                  </span>
                  <span className="block truncate text-xs text-slate-400" dir="ltr">
                    {user.email}
                  </span>
                </span>
              </Link>
            </div>

            {/* Desktop nav */}
            <nav className="mt-4 hidden space-y-1 rounded-2xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900 lg:block" aria-label="ناوبری پنل">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                    isActive(item)
                      ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                  {item.label}
                </Link>
              ))}
              <button
                onClick={doLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden />
                خروج
              </button>
            </nav>

            {/* Mobile nav */}
            <nav className="mt-4 flex gap-2 overflow-x-auto pb-1 lg:hidden" aria-label="ناوبری پنل (موبایل)">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors",
                    isActive(item)
                      ? "border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900"
                      : "border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                  )}
                >
                  <item.icon className="h-3.5 w-3.5" aria-hidden />
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </aside>

        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
