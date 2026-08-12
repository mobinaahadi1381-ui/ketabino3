"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Search,
  Menu,
  X,
  Sun,
  Moon,
  Heart,
  Bell,
  User,
  Settings,
  LogOut,
  LayoutDashboard,
  Sparkles,
  ChevronDown,
  ShieldCheck,
  Library,
  Banknote,
  ScrollText,
  Home,
} from "lucide-react";
import { cn, faNum } from "@/lib/utils";
import { useAuth, useTheme } from "./providers";
import { useData } from "@/lib/api-client";
import { apiFetch } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Logo
// ---------------------------------------------------------------------------

export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "h-11 w-11 rounded-2xl" : size === "sm" ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-xl";
  const icon = size === "lg" ? "h-6 w-6" : "h-5 w-5";
  return (
    <span className="flex items-center gap-2.5">
      <span
        className={cn(
          box,
          "flex items-center justify-center bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-900"
        )}
      >
        <BookOpen className={icon} aria-hidden />
      </span>
      <span className="flex flex-col leading-none">
        <span className={cn("font-extrabold tracking-tight text-slate-900 dark:text-white", size === "lg" ? "text-xl" : "text-lg")}>
          کتابینو
        </span>
        <span className="mt-1 text-[10px] font-medium text-slate-400 dark:text-slate-500">Ketabino</span>
      </span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

const NAV_ITEMS = [
  { href: "/", label: "خانه", exact: true },
  { href: "/books", label: "کتاب‌ها", exact: false },
  { href: "/genres", label: "ژانرها", exact: false },
  { href: "/authors", label: "نویسندگان", exact: false },
  { href: "/dashboard/recommendations", label: "پیشنهادهای هوشمند", exact: false },
  { href: "/assistant", label: "کتابیار", exact: false },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, loading } = useAuth();
  const { resolved, setTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [q, setQ] = useState("");
  const userMenuRef = useRef<HTMLDivElement>(null);

  const unread = useData<{ count: number } | null>(
    "notifications-unread",
    useMemo(
      () => async () => {
        if (!user) return null;
        return apiFetch<{ count: number }>("/api/notifications?unread=1");
      },
      [user?.id]
    )
  );

  const count = unread.data?.count ?? 0;

  // Close the user dropdown when clicking outside (document-level listener,
  // immune to the header's backdrop-filter containing block)
  useEffect(() => {
    if (!userMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [userMenuOpen]);

  // Close the mobile drawer on Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  function search(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    if (term) {
      if (user) {
        apiFetch("/api/history", { method: "POST", body: JSON.stringify({ type: "search", query: term }) }).catch(() => {});
      }
      router.push(`/books?q=${encodeURIComponent(term)}`);
      setQ("");
    }
  }

  function doLogout() {
    setUserMenuOpen(false);
    setMenuOpen(false);
    logout().then(() => {
      router.push("/");
      router.refresh();
    });
  }

  const isActive = (item: (typeof NAV_ITEMS)[number]) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/85 backdrop-blur-lg dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <Link href="/" className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 rounded-lg" aria-label="کتابینو — بازگشت به خانه">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="ناوبری اصلی">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400",
                  isActive(item)
                    ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex flex-1 items-center justify-end gap-2">
            <form onSubmit={search} className="relative hidden w-full max-w-xs md:block" role="search">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="نام کتاب، نویسنده، موضوع یا ISBN..."
                aria-label="جست‌وجوی کتاب"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-600 dark:focus:bg-slate-900 dark:focus:ring-slate-800"
              />
            </form>

            <button
              onClick={() => setTheme(resolved === "dark" ? "light" : "dark")}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label={resolved === "dark" ? "تغییر به حالت روشن" : "تغییر به حالت تاریک"}
              title={resolved === "dark" ? "حالت روشن" : "حالت تاریک"}
            >
              {resolved === "dark" ? <Sun className="h-5 w-5" aria-hidden /> : <Moon className="h-5 w-5" aria-hidden />}
            </button>

            {loading ? (
              <span className="h-10 w-10 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" aria-hidden />
            ) : user ? (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/dashboard"
                  className="hidden items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 sm:flex"
                >
                  <LayoutDashboard className="h-4 w-4" aria-hidden />
                  کتابخانه من
                </Link>
                <Link
                  href="/dashboard/favorites"
                  className="hidden h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-red-500 dark:text-slate-400 dark:hover:bg-slate-800 md:flex"
                  aria-label="علاقه‌مندی‌ها"
                >
                  <Heart className="h-5 w-5" aria-hidden />
                </Link>
                <Link
                  href="/dashboard/notifications"
                  className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  aria-label="اعلان‌ها"
                >
                  <Bell className="h-5 w-5" aria-hidden />
                  {count > 0 && (
                    <span className="absolute left-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                      {faNum(count)}
                    </span>
                  )}
                </Link>

                <div className="relative" ref={userMenuRef}>
                  <button
                    onClick={() => setUserMenuOpen((v) => !v)}
                    className="flex items-center gap-1.5 rounded-xl p-1 pr-2 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:hover:bg-slate-800"
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    aria-label="منوی کاربر"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-white dark:bg-slate-200 dark:text-slate-900">
                      {user.firstName?.[0] ?? "ک"}
                    </span>
                    <span className="hidden max-w-24 truncate text-sm font-medium text-slate-700 dark:text-slate-200 xl:block">
                      {user.firstName}
                    </span>
                    <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 xl:block" aria-hidden />
                  </button>

                  {userMenuOpen && (
                    <div
                      role="menu"
                      className="absolute left-0 z-50 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                    >
                      <div className="border-b border-slate-100 px-4 py-2.5 dark:border-slate-800">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                          {user.firstName} {user.lastName}
                        </p>
                        <p className="truncate text-xs text-slate-500" dir="ltr">{user.email}</p>
                      </div>
                      <MenuItem href="/dashboard" icon={LayoutDashboard} label="پنل کاربری" />
                      <MenuItem href="/dashboard/loans" icon={Library} label="امانت‌های من" />
                      <MenuItem href="/dashboard/fines" icon={Banknote} label="جریمه‌های دیرکرد" />
                      <MenuItem href="/dashboard/favorites" icon={Heart} label="علاقه‌مندی‌ها" />
                      <MenuItem href="/dashboard/settings" icon={Settings} label="پنل تنظیمات" />
                      <MenuItem href="/rules" icon={ScrollText} label="قوانین کتابخانه" />
                      <MenuItem href="/dashboard/profile" icon={User} label="پروفایل" />
                      {user.role === "admin" && (
                        <MenuItem href="/admin" icon={ShieldCheck} label="پنل مدیریت" />
                      )}
                      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                      <MenuItem href="/" icon={Home} label="بازگشت به خانه" />
                      <button
                        role="menuitem"
                        onClick={doLogout}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                      >
                        <LogOut className="h-4 w-4" aria-hidden />
                        خروج از حساب
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/auth?tab=login"
                  className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  ورود
                </Link>
                <Link
                  href="/auth?tab=register"
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
                >
                  ایجاد حساب
                </Link>
              </div>
            )}

            <button
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              onClick={() => setMenuOpen(true)}
              aria-label="باز کردن منوی سایت"
              aria-haspopup="dialog"
              title="منوی سایت"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer — rendered OUTSIDE the header so the backdrop-filter
          does not break its fixed positioning */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="منوی سایت">
          <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-80 max-w-[85vw] flex-col bg-white shadow-2xl dark:bg-slate-950">
            <div className="flex items-center justify-between border-b border-slate-200 p-4 dark:border-slate-800">
              <Logo size="sm" />
              <button
                onClick={() => setMenuOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="بستن منو"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <div className="border-b border-slate-200 p-4 dark:border-slate-800">
              <form onSubmit={search}>
                <div className="relative">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="جست‌وجوی کتاب..."
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-9 pl-3 text-sm focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </form>
            </div>
            <nav className="flex-1 overflow-y-auto p-3" aria-label="ناوبری موبایل">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    "mb-1 block rounded-xl px-4 py-3 text-sm font-medium transition-colors",
                    isActive(item)
                      ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white"
                      : "text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900"
                  )}
                >
                  {item.label}
                </Link>
              ))}
              {user && (
                <>
                  <Link href="/dashboard" onClick={() => setMenuOpen(false)} className="mb-1 block rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900">
                    پنل کاربری
                  </Link>
                  <Link href="/dashboard/fines" onClick={() => setMenuOpen(false)} className="mb-1 block rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900">
                    جریمه‌های دیرکرد
                  </Link>
                  <Link href="/dashboard/settings" onClick={() => setMenuOpen(false)} className="mb-1 block rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900">
                    پنل تنظیمات
                  </Link>
                  <Link href="/dashboard/favorites" onClick={() => setMenuOpen(false)} className="mb-1 block rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900">
                    علاقه‌مندی‌ها
                  </Link>
                  {user.role === "admin" && (
                    <Link href="/admin" onClick={() => setMenuOpen(false)} className="mb-1 block rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900">
                      پنل مدیریت
                    </Link>
                  )}
                </>
              )}
              <Link href="/rules" onClick={() => setMenuOpen(false)} className="mb-1 block rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900">
                قوانین کتابخانه
              </Link>
            </nav>
            <div className="space-y-2 border-t border-slate-200 p-4 dark:border-slate-800">
              <Link
                href="/"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white transition-colors hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                <Home className="h-4 w-4" aria-hidden />
                بازگشت به خانه
              </Link>
              {user ? (
                <button
                  onClick={doLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <LogOut className="h-4 w-4" aria-hidden />
                  خروج از حساب
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/auth?tab=login" onClick={() => setMenuOpen(false)} className="rounded-xl border border-slate-200 py-2.5 text-center text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200">
                    ورود
                  </Link>
                  <Link href="/auth?tab=register" onClick={() => setMenuOpen(false)} className="rounded-xl bg-slate-900 py-2.5 text-center text-sm font-medium text-white dark:bg-slate-100 dark:text-slate-900">
                    ایجاد حساب
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MenuItem({ href, icon: Icon, label }: { href: string; icon: typeof User; label: string }) {
  return (
    <Link
      href={href}
      role="menuitem"
      className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
    >
      <Icon className="h-4 w-4 text-slate-400" aria-hidden />
      {label}
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Floating assistant button
// ---------------------------------------------------------------------------

export function FloatingAssistant() {
  const pathname = usePathname();
  if (pathname === "/assistant") return null;
  return (
    <Link
      href="/assistant"
      className="group fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-full bg-slate-900 py-3 pr-3 pl-4 text-white shadow-xl shadow-slate-900/25 transition-all hover:scale-105 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 dark:bg-slate-100 dark:text-slate-900 dark:shadow-black/40 dark:hover:bg-white"
      aria-label="گفت‌وگو با کتابیار"
    >
      <Sparkles className="h-5 w-5" aria-hidden />
      <span className="text-sm font-bold">کتابیار</span>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Footer
// ---------------------------------------------------------------------------

export function Footer() {
  return (
    <footer className="mt-20 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-4 max-w-sm text-sm leading-7 text-slate-500 dark:text-slate-400">
              سامانه مدیریت هوشمند کتابخانه؛ جست‌وجو، امانت، رزرو و کشف کتاب‌های بعدی زندگی‌تان، همراه با دستیار هوشمند کتابیار.
            </p>
            <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
              کتاب بعدی زندگی‌ات را پیدا کن
            </p>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">دسترسی سریع</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-500 dark:text-slate-400">
              <li><Link href="/books" className="transition-colors hover:text-slate-900 dark:hover:text-white">کتابخانه</Link></li>
              <li><Link href="/genres" className="transition-colors hover:text-slate-900 dark:hover:text-white">ژانرها</Link></li>
              <li><Link href="/authors" className="transition-colors hover:text-slate-900 dark:hover:text-white">نویسندگان</Link></li>
              <li><Link href="/assistant" className="transition-colors hover:text-slate-900 dark:hover:text-white">کتابیار</Link></li>
              <li><Link href="/rules" className="transition-colors hover:text-slate-900 dark:hover:text-white">قوانین کتابخانه</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">حساب کاربری</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-500 dark:text-slate-400">
              <li><Link href="/auth?tab=register" className="transition-colors hover:text-slate-900 dark:hover:text-white">ایجاد حساب کاربری</Link></li>
              <li><Link href="/auth?tab=login" className="transition-colors hover:text-slate-900 dark:hover:text-white">ورود به حساب</Link></li>
              <li><Link href="/dashboard" className="transition-colors hover:text-slate-900 dark:hover:text-white">کتابخانه من</Link></li>
              <li><Link href="/dashboard/recommendations" className="transition-colors hover:text-slate-900 dark:hover:text-white">پیشنهادهای هوشمند</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-400 dark:border-slate-800 dark:text-slate-500 sm:flex-row">
          <p>© ۱۴۰۴ کتابینو | سامانه مدیریت هوشمند کتابخانه — تمام حقوق محفوظ است.</p>
          <p>طراحی و توسعه برای ارائه دانشگاهی مهندسی کامپیوتر</p>
        </div>
      </div>
    </footer>
  );
}
