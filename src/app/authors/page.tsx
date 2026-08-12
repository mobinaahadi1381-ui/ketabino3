"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Feather } from "lucide-react";
import { useData } from "@/lib/api-client";
import { apiFetch, faNumber } from "@/lib/utils";
import { EmptyState, Input, Skeleton } from "@/components/ui";

type Meta = {
  authors: Array<{ id: number; name: string; bookCount: number }>;
};

export default function AuthorsPage() {
  const meta = useData<Meta>("meta", useMemo(() => () => apiFetch<Meta>("/api/meta"), []));
  const [q, setQ] = useState("");

  const filtered = (meta.data?.authors ?? []).filter((a) => a.name.includes(q.trim()));

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">نویسندگان</h1>
          <p className="mt-3 text-sm leading-7 text-slate-500 dark:text-slate-400">
            نویسندگان کتاب‌های کتابخانه کتابینو را بشناسید و آثارشان را مرور کنید.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="جست‌وجوی نویسنده..."
            className="pr-9"
            aria-label="جست‌وجوی نویسنده"
          />
        </div>
      </div>

      <div className="mt-8">
        {meta.loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-2xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Feather} title="نویسنده‌ای پیدا نشد" description="نام دیگری را جست‌وجو کنید." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((a) => (
              <Link
                key={a.id}
                href={`/books?author=${a.id}`}
                className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-slate-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-lg font-extrabold text-slate-600 transition-colors group-hover:bg-slate-900 group-hover:text-white dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-slate-100 dark:group-hover:text-slate-900">
                  {a.name[0]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-slate-900 dark:text-slate-100">{a.name}</span>
                  <span className="mt-0.5 block text-xs text-slate-400">{faNumber(a.bookCount)} عنوان کتاب</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
