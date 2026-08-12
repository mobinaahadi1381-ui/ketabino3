"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  BookOpen,
  Brain,
  Landmark,
  Palette,
  Rocket,
  Globe2,
  Cpu,
  Code2,
  Briefcase,
  Baby,
  Feather,
  ArrowLeft,
  type LucideIcon,
} from "lucide-react";
import { useData } from "@/lib/api-client";
import { apiFetch, faNumber } from "@/lib/utils";
import { Skeleton } from "@/components/ui";

const GENRE_ICONS: Record<string, LucideIcon> = {
  "رمان": BookOpen,
  "روان‌شناسی": Brain,
  "فلسفه": Feather,
  "تاریخ": Landmark,
  "علمی": Globe2,
  "کسب‌وکار و مدیریت": Briefcase,
  "برنامه‌نویسی و مهندسی کامپیوتر": Code2,
  "هوش مصنوعی و علوم داده": Cpu,
  "ادبیات فارسی": BookOpen,
  "کودک و نوجوان": Baby,
  "هنر": Palette,
  "موفقیت و خودشناسی": Rocket,
};

type Meta = {
  genres: Array<{ id: number; name: string; slug: string; description: string; color: string; bookCount: number }>;
};

export default function GenresPage() {
  const meta = useData<Meta>("meta", useMemo(() => () => apiFetch<Meta>("/api/meta"), []));

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">ژانرهای کتابخانه</h1>
        <p className="mt-3 text-sm leading-7 text-slate-500 dark:text-slate-400">
          ۱۲ ژانر ادبی و علمی با مجموع ۶۰ عنوان کتاب؛ ژانر مورد علاقه‌تان را انتخاب کنید و کتاب بعدی‌تان را پیدا کنید.
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {meta.loading
          ? Array.from({ length: 12 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)
          : (meta.data?.genres ?? []).map((g) => {
              const Icon = GENRE_ICONS[g.name] ?? BookOpen;
              return (
                <Link
                  key={g.id}
                  href={`/books?genre=${g.id}`}
                  className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl text-white" style={{ backgroundColor: g.color }}>
                      <Icon className="h-5.5 w-5.5" aria-hidden />
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      {faNumber(g.bookCount)} کتاب
                    </span>
                  </div>
                  <h2 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-slate-100">{g.name}</h2>
                  <p className="mt-1.5 flex-1 text-sm leading-6 text-slate-500 dark:text-slate-400">{g.description}</p>
                  <span className="mt-4 flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors group-hover:text-slate-900 dark:text-slate-300 dark:group-hover:text-white">
                    مشاهده کتاب‌های این ژانر
                    <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" aria-hidden />
                  </span>
                </Link>
              );
            })}
      </div>
    </div>
  );
}
