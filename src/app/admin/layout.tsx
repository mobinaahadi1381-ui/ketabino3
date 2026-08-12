import { requireAdminPage } from "@/lib/auth";
import { AdminNav } from "@/components/admin-nav";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">پنل مدیریت کتابینو</h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            مدیریت کتاب‌ها، نسخه‌ها، کاربران، جریمه‌ها و پایش سامانه
          </p>
        </div>
        <span className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          دسترسی مدیر
        </span>
      </div>
      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <AdminNav />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
