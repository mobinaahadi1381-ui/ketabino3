"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  ScrollText,
  CalendarDays,
  Banknote,
  BookMarked,
  CalendarClock,
  RefreshCw,
  CreditCard,
  Layers,
  ShieldCheck,
  Sparkles,
  ArrowLeft,
  type LucideIcon,
} from "lucide-react";
import { useData } from "@/lib/api-client";
import { apiFetch, faNumber } from "@/lib/utils";
import { Skeleton } from "@/components/ui";

type RulesData = {
  config: {
    loanDays: number;
    dailyFine: number;
    maxActiveLoans: number;
    maxReservations: number;
    renewDays: number;
    renewLimit: number;
  };
};

export default function RulesPage() {
  const data = useData<RulesData>("rules", useMemo(() => () => apiFetch<RulesData>("/api/rules"), []));
  const config = data.data?.config;

  const rules: Array<{ icon: LucideIcon; title: string; items: string[] }> = [
    {
      icon: CalendarDays,
      title: "مدت امانت",
      items: [
        `هر کتاب حداکثر تا ${faNumber(config?.loanDays ?? 0)} روز به امانت داده می‌شود.`,
        "شمارش دوره از لحظه ثبت امانت در سامانه آغاز می‌شود.",
        "موعد دقیق بازگشت هر کتاب در «کتابخانه من» نمایش داده می‌شود.",
      ],
    },
    {
      icon: RefreshCw,
      title: "تمدید امانت",
      items: [
        `تمدید تا ${faNumber(config?.renewLimit ?? 0)} بار و هر بار ${faNumber(config?.renewDays ?? 0)} روز ممکن است.`,
        "تمدید تنها در صورتی مجاز است که کتاب توسط عضو دیگری رزرو نشده باشد.",
        "امانت‌های دارای دیرکرد قابل تمدید نیستند و ابتدا باید بازگردانده شوند.",
      ],
    },
    {
      icon: Banknote,
      title: "جریمه دیرکرد",
      items: [
        `جریمه روزانه دیرکرد ${faNumber(config?.dailyFine ?? 0)} تومان است.`,
        "فرمول محاسبه: تعداد روزهای تأخیر × جریمه روزانه.",
        "در صورت عدم بازگشت، جریمه به صورت پویا و روزانه محاسبه می‌شود.",
      ],
    },
    {
      icon: BookMarked,
      title: "سقف امانت هم‌زمان",
      items: [
        `هر عضو می‌تواند هم‌زمان حداکثر ${faNumber(config?.maxActiveLoans ?? 0)} کتاب امانت داشته باشد.`,
        "برای امانت جدید باید یکی از کتاب‌های قبلی بازگردانده شود.",
        "تا تسویه جریمه‌های پرداخت‌نشده، امکان امانت جدید وجود ندارد.",
      ],
    },
    {
      icon: CalendarClock,
      title: "رزرو کتاب",
      items: [
        `هر عضو می‌تواند هم‌زمان حداکثر ${faNumber(config?.maxReservations ?? 0)} کتاب رزرو کند.`,
        "وقتی همه نسخه‌های کتابی امانت داده شده باشد، رزرو امکان‌پذیر است.",
        "به محض آزاد شدن نسخه، اعلان «کتاب رزرو شده شما موجود شد» ارسال می‌شود.",
      ],
    },
    {
      icon: CreditCard,
      title: "پرداخت جریمه",
      items: [
        "پرداخت از بخش «جریمه‌ها» در پنل کاربری و از طریق درگاه پرداخت آزمایشی انجام می‌شود.",
        "پس از پرداخت، رسید با کد رهگیری ثبت و جریمه به وضعیت «پرداخت شده» تغییر می‌کند.",
        "تسویه کامل جریمه‌ها، پیش‌نیاز امانت‌گیری مجدد است.",
      ],
    },
    {
      icon: Layers,
      title: "وضعیت نسخه‌ها",
      items: [
        "هر نسخه یکی از وضعیت‌های موجود، امانت داده شده، رزرو شده، مفقود، آسیب‌دیده یا در حال تعمیر را دارد.",
        "نسخه‌های مفقود، آسیب‌دیده و در حال تعمیر قابل امانت نیستند.",
        "وضعیت موجودی هر کتاب به صورت زنده از پایگاه داده نمایش داده می‌شود.",
      ],
    },
    {
      icon: ShieldCheck,
      title: "مسئولیت کاربر",
      items: [
        "کاربر مسئول سلامت کتاب در دوره امانت است.",
        "در صورت مفقود شدن نسخه، موضوع از طریق کتابدار پیگیری می‌شود.",
        "اطلاعات هر کاربر فقط برای خودش قابل مشاهده است (جداسازی سطح کاربر).",
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      {/* Header */}
      <div className="mx-auto max-w-2xl text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
          <ScrollText className="h-7 w-7" aria-hidden />
        </span>
        <h1 className="mt-5 text-3xl font-extrabold text-slate-900 dark:text-white">قوانین کتابخانه کتابینو</h1>
        <p className="mt-3 text-sm leading-7 text-slate-500 dark:text-slate-400">
          مقادیر این صفحه به صورت زنده از تنظیمات سامانه در پایگاه داده خوانده می‌شوند و هر تغییری از سمت مدیر بلافاصله در سراسر سامانه اعمال می‌گردد.
        </p>
      </div>

      {/* Summary band */}
      <div className="mx-auto mt-8 grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { label: "مدت امانت", value: `${faNumber(config?.loanDays ?? 0)} روز`, icon: CalendarDays },
          { label: "جریمه روزانه دیرکرد", value: `${faNumber(config?.dailyFine ?? 0)} تومان`, icon: Banknote },
          { label: "سقف امانت هم‌زمان", value: `${faNumber(config?.maxActiveLoans ?? 0)} کتاب`, icon: BookMarked },
          { label: "مدت هر تمدید", value: `${faNumber(config?.renewDays ?? 0)} روز`, icon: RefreshCw },
          { label: "حداکثر تمدید", value: `${faNumber(config?.renewLimit ?? 0)} بار`, icon: CalendarClock },
          { label: "سقف رزرو هم‌زمان", value: `${faNumber(config?.maxReservations ?? 0)} کتاب`, icon: CalendarClock },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
              <s.icon className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold text-slate-900 dark:text-slate-100">{s.value}</span>
              <span className="block text-[11px] text-slate-400">{s.label}</span>
            </span>
          </div>
        ))}
      </div>

      {/* Rules grid */}
      <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.loading
          ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-56 rounded-2xl" />)
          : rules.map((r) => (
              <div key={r.title} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                  <r.icon className="h-5 w-5" aria-hidden />
                </span>
                <h2 className="mt-4 text-base font-extrabold text-slate-900 dark:text-slate-100">{r.title}</h2>
                <ul className="mt-3 space-y-2.5">
                  {r.items.map((item, i) => (
                    <li key={i} className="flex gap-2 text-xs leading-6 text-slate-500 dark:text-slate-400">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-300 dark:bg-slate-600" aria-hidden />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
      </div>

      {/* CTA */}
      <div className="mx-auto mt-12 flex max-w-3xl flex-col items-center gap-4 rounded-3xl bg-slate-950 p-8 text-center text-white sm:flex-row sm:text-right">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
          <Sparkles className="h-6 w-6" aria-hidden />
        </span>
        <div className="flex-1">
          <h2 className="text-base font-extrabold">سؤالی درباره قوانین دارید؟</h2>
          <p className="mt-1 text-xs leading-6 text-slate-400">
            کتابیار، دستیار هوشمند کتابخانه، به همه پرسش‌های شما درباره امانت، رزرو، تمدید و جریمه پاسخ می‌دهد.
          </p>
        </div>
        <Link
          href="/assistant"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-200"
        >
          گفت‌وگو با کتابیار
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
