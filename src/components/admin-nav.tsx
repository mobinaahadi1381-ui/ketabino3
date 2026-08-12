"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  Banknote,
  Image,
  Activity,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "داشبورد مدیریت", icon: LayoutDashboard, exact: true },
  { href: "/admin/books", label: "مدیریت کتاب‌ها", icon: BookOpen },
  { href: "/admin/users", label: "مدیریت کاربران", icon: Users },
  { href: "/admin/fines", label: "جریمه‌ها و پرداخت‌ها", icon: Banknote },
  { href: "/admin/images", label: "بررسی تصاویر کتاب‌ها", icon: Image },
  { href: "/admin/health", label: "وضعیت سامانه", icon: Activity },
];

export function AdminNav() {
  const pathname = usePathname();
  const isActive = (item: (typeof ITEMS)[number]) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  return (
    <div className="lg:sticky lg:top-24 lg:self-start">
      <nav className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:pb-0" aria-label="ناوبری پنل مدیریت">
        {ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
              isActive(item)
                ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            )}
          >
            <item.icon className="h-4 w-4 shrink-0" aria-hidden />
            {item.label}
          </Link>
        ))}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
          بازگشت به سایت
        </Link>
      </nav>
    </div>
  );
}
