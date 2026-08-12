"use client";

import Link from "next/link";
import { BookOpen, Home } from "lucide-react";
import { Button } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center px-4 py-24 text-center sm:px-6">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        <BookOpen className="h-10 w-10" aria-hidden />
      </div>
      <p className="mt-6 text-7xl font-extrabold tracking-tight text-slate-900 dark:text-white">۴۰۴</p>
      <h1 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-slate-100">
        این صفحه بین قفسه‌های کتابخانه پیدا نشد
      </h1>
      <p className="mt-3 max-w-md text-sm leading-7 text-slate-500 dark:text-slate-400">
        صفحه‌ای که دنبالش بودید در کتابخانه وجود ندارد یا به جای دیگری منتقل شده است. به صفحه اصلی برگردید و از میان کتاب‌ها، مسیر خودتان را پیدا کنید.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/">
          <Button icon={Home}>بازگشت به خانه</Button>
        </Link>
        <Link href="/books">
          <Button variant="outline" icon={BookOpen}>مشاهده کتابخانه</Button>
        </Link>
      </div>
    </div>
  );
}
