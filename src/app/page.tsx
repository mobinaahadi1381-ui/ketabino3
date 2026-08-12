"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Sparkles,
  ArrowLeft,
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
  TrendingUp,
  Users,
  BookMarked,
  Flame,
  CalendarClock,
  type LucideIcon,
} from "lucide-react";
import { useData } from "@/lib/api-client";
import { apiFetch, faNumber } from "@/lib/utils";
import { useAuth } from "@/components/providers";
import { BookCard, CoverImage, type BookListItem } from "@/components/books";
import { Skeleton, RatingStars } from "@/components/ui";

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
  authors: Array<{ id: number; name: string; bookCount: number }>;
  stats: { books: number; users: number; activeLoans: number; totalLoans: number };
};

export default function HomePage() {
  const router = useRouter();
  const { user } = useAuth();
  const [q, setQ] = useState("");

  const meta = useData<Meta>(
    "meta",
    useMemo(() => () => apiFetch<Meta>("/api/meta"), [])
  );
  const featured = useData<{ items: BookListItem[] }>(
    "books?sort=rating",
    useMemo(() => () => apiFetch<{ items: BookListItem[] }>("/api/books?sort=rating&page=1"), [])
  );
  const popular = useData<{ items: BookListItem[] }>(
    "books?sort=popular",
    useMemo(() => () => apiFetch<{ items: BookListItem[] }>("/api/books?sort=popular&page=1"), [])
  );
  const newest = useData<{ items: BookListItem[] }>(
    "books?sort=newest",
    useMemo(() => () => apiFetch<{ items: BookListItem[] }>("/api/books?sort=newest&page=1"), [])
  );
  const recs = useData<{ items: Array<BookListItem & { reason: string }>; personalized: boolean }>(
    "recommendations",
    useMemo(
      () => () =>
        apiFetch<{ items: Array<BookListItem & { reason: string }>; personalized: boolean }>(
          "/api/recommendations?limit=8"
        ),
      [user?.id]
    )
  );

  function search(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    if (!term) {
      router.push("/books");
      return;
    }
    router.push(`/books?q=${encodeURIComponent(term)}`);
  }

  const heroCovers = (featured.data?.items ?? []).slice(0, 3);
  const sections: Array<{
    title: string;
    icon: LucideIcon;
    data: { items: BookListItem[] } | null;
    link: string;
    loading: boolean;
  }> = [
    { title: "کتاب‌های برتر", icon: Flame, data: featured.data, link: "/books?sort=rating", loading: featured.loading },
    { title: "محبوب‌ترین‌ها", icon: TrendingUp, data: popular.data, link: "/books?sort=popular", loading: popular.loading },
    { title: "تازه‌های کتابخانه", icon: CalendarClock, data: newest.data, link: "/books?sort=newest", loading: newest.loading },
  ];

  return (
    <div>
      {/* ------------------------------ Hero ------------------------------ */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.15]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #64748b 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
          aria-hidden
        />
        <div className="pointer-events-none absolute -left-32 top-1/2 h-96 w-96 -translate-y-1/2 rounded-full bg-slate-800/40 blur-3xl" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/80 px-3.5 py-1.5 text-xs font-medium text-slate-300">
              <Sparkles className="h-3.5 w-3.5 text-slate-400" aria-hidden />
              سامانه مدیریت هوشمند کتابخانه
            </p>
            <h1 className="mt-5 text-3xl font-extrabold leading-[1.3] sm:text-4xl lg:text-5xl lg:leading-[1.25]">
              کتاب بعدی زندگی‌ات را
              <span className="block text-slate-400">پیدا کن</span>
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-8 text-slate-400 sm:text-base">
              کتاب مناسب خودت را پیدا کن، با کتابیار مشورت کن و کتاب مورد علاقه‌ات را به‌راحتی از کتابخانه امانت بگیر.
            </p>

            <form onSubmit={search} className="mt-8 flex max-w-xl items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/80 p-2 backdrop-blur" role="search">
              <Search className="mr-2 h-5 w-5 shrink-0 text-slate-500" aria-hidden />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="نام کتاب، نویسنده، موضوع یا ISBN را جست‌وجو کنید..."
                aria-label="جست‌وجوی کتاب"
                className="h-10 w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                className="h-10 shrink-0 rounded-xl bg-white px-5 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                جست‌وجوی کتاب
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href="/assistant"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
              >
                <Sparkles className="h-4 w-4" aria-hidden />
                گفت‌وگو با کتابیار
              </Link>
              <Link href="/books" className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-white">
                مشاهده همه کتاب‌ها
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>

          {/* Covers collage */}
          <div className="hidden justify-center lg:flex">
            <div className="relative h-96 w-80">
              {heroCovers.map((b, i) => (
                <Link
                  key={b.id}
                  href={`/books/${b.id}`}
                  className={`absolute w-48 rounded-xl shadow-2xl shadow-black/50 ring-1 ring-white/10 transition-all hover:z-20 hover:scale-105 ${
                    i === 0
                      ? "right-0 top-8 z-10 rotate-3"
                      : i === 1
                        ? "right-16 top-16 z-20 -rotate-2"
                        : "right-32 top-4 z-0 rotate-6"
                  }`}
                  aria-label={`مشاهده کتاب ${b.title}`}
                >
                  <CoverImage book={b} className="rounded-xl" />
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Stats band */}
        <div className="relative border-t border-slate-800/80">
          <div className="mx-auto grid max-w-7xl grid-cols-3 divide-x divide-x-reverse divide-slate-800/80 px-4 py-6 sm:px-6">
            <StatItem icon={BookOpen} label="عنوان کتاب" value={faNumber(meta.data?.stats.books ?? 0)} />
            <StatItem icon={Users} label="کاربر سامانه" value={faNumber(meta.data?.stats.users ?? 0)} />
            <StatItem icon={BookMarked} label="امانت فعال" value={faNumber(meta.data?.stats.activeLoans ?? 0)} />
          </div>
        </div>
      </section>

      {/* ------------------------------ Genres ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHead title="ژانرهای کتابخانه" link="/genres" linkLabel="همه ژانرها" />
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {meta.loading
            ? Array.from({ length: 12 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)
            : (meta.data?.genres ?? []).map((g) => {
                const Icon = GENRE_ICONS[g.name] ?? BookOpen;
                return (
                  <Link
                    key={g.id}
                    href={`/books?genre=${g.id}`}
                    className="group flex flex-col items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-slate-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                  >
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: g.color }}
                    >
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-slate-900 group-hover:text-slate-700 dark:text-slate-100">
                        {g.name}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-400">{faNumber(g.bookCount)} کتاب</span>
                    </span>
                  </Link>
                );
              })}
        </div>
      </section>

      {/* ------------------------------ Book sections ------------------------------ */}
      {sections.map((s) => (
        <section key={s.title} className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
          <SectionHead title={s.title} link={s.link} linkLabel="مشاهده همه" icon={s.icon} />
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {s.loading
              ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="aspect-[2/3] rounded-2xl" />)
              : (s.data?.items ?? []).slice(0, 6).map((b) => <BookCard key={b.id} book={b} />)}
          </div>
        </section>
      ))}

      {/* ------------------------------ Smart recommendations ------------------------------ */}
      <section className="border-y border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900 dark:text-white">
                <Sparkles className="h-5 w-5 text-slate-400" aria-hidden />
                {recs.data?.personalized && user ? "پیشنهادهای هوشمند برای شما" : "پیشنهادهای هوشمند کتابخانه"}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                {recs.data?.personalized && user
                  ? "بر اساس علاقه‌مندی‌ها، سابقه امانت و کتاب‌هایی که دیده‌اید"
                  : "محبوب‌ترین کتاب‌ها بر اساس امتیاز خوانندگان"}
              </p>
            </div>
            <Link href="/dashboard/recommendations" className="hidden text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white sm:block">
              همه پیشنهادها
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {recs.loading
              ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="aspect-[2/3] rounded-2xl" />)
              : (recs.data?.items ?? []).slice(0, 4).map((b) => (
                  <Link
                    key={b.id}
                    href={`/books/${b.id}`}
                    className="group flex gap-3 rounded-2xl border border-slate-200 bg-white p-3 transition-all hover:border-slate-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="w-20 shrink-0">
                      <CoverImage book={b} className="rounded-lg" />
                    </div>
                    <div className="min-w-0 py-1">
                      <p className="line-clamp-2 text-sm font-bold leading-6 text-slate-900 dark:text-slate-100">{b.title}</p>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500">{b.author}</p>
                      <div className="mt-2"><RatingStars rating={b.rating} /></div>
                      <p className="mt-1.5 line-clamp-1 text-[11px] text-slate-400">{b.reason ?? ""}</p>
                    </div>
                  </Link>
                ))}
          </div>
        </div>
      </section>

      {/* ------------------------------ Assistant promo ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid items-center gap-8 overflow-hidden rounded-3xl bg-slate-950 p-8 text-white lg:grid-cols-2 lg:p-12">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-slate-400">
              <Sparkles className="h-4 w-4" aria-hidden />
              دستیار هوشمند کتابخانه
            </p>
            <h2 className="mt-3 text-2xl font-extrabold sm:text-3xl">با کتابیار صحبت کن</h2>
            <p className="mt-4 max-w-md text-sm leading-7 text-slate-400">
              کتابیار تمام ۶۰ کتاب کتابخانه را می‌شناسد؛ از او بخواهید بر اساس سلیقه شما کتاب پیشنهاد بدهد، موجودی کتاب‌ها را بررسی کند و در فرایند امانت و رزرو راهنمایی‌تان کند.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {["یه کتاب روان‌شناسی برای شروع می‌خوام", "یک رمان کوتاه پیشنهاد بده", "وضعیت کتاب شازده کوچولو"].map((c) => (
                <Link
                  key={c}
                  href={`/assistant?q=${encodeURIComponent(c)}`}
                  className="rounded-full border border-slate-700 px-3.5 py-1.5 text-xs text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
                >
                  {c}
                </Link>
              ))}
            </div>
            <div className="mt-7">
              <Link
                href="/assistant"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-200"
              >
                شروع گفت‌وگو
                <ArrowLeft className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="space-y-3">
              <ChatBubble user>یه کتاب روان‌شناسی برای شروع می‌خوام</ChatBubble>
              <ChatBubble>برای ژانر روان‌شناسی، «هنر شفاف اندیشیدن» و «قدرت عادت» را پیشنهاد می‌کنم؛ هر دو کوتاه و خواندنی‌اند.</ChatBubble>
              <ChatBubble user>اولی رو می‌خوام</ChatBubble>
              <ChatBubble>کتاب «هنر شفاف اندیشیدن» هم‌اکنون موجود است و می‌توانید آن را امانت بگیرید.</ChatBubble>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------ Authors ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <SectionHead title="نویسندگان برجسته" link="/authors" linkLabel="همه نویسندگان" icon={Feather} />
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {(meta.data?.authors ?? []).slice(0, 12).map((a) => (
            <Link
              key={a.id}
              href={`/books?author=${a.id}`}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 transition-all hover:border-slate-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {a.name[0]}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-slate-900 dark:text-slate-100">{a.name}</span>
                <span className="text-[11px] text-slate-400">{faNumber(a.bookCount)} کتاب</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------

function StatItem({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-2 text-center">
      <Icon className="h-4 w-4 text-slate-500" aria-hidden />
      <span className="text-xl font-extrabold">{value}</span>
      <span className="text-[11px] text-slate-500">{label}</span>
    </div>
  );
}

function SectionHead({
  title,
  link,
  linkLabel,
  icon: Icon,
}: {
  title: string;
  link: string;
  linkLabel: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900 dark:text-white">
        {Icon && <Icon className="h-5 w-5 text-slate-400" aria-hidden />}
        {title}
      </h2>
      <Link href={link} className="flex items-center gap-1 text-sm font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
        {linkLabel}
        <ArrowLeft className="h-4 w-4" aria-hidden />
      </Link>
    </div>
  );
}

function ChatBubble({ children, user = false }: { children: React.ReactNode; user?: boolean }) {
  return (
    <div className={`flex ${user ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-sm rounded-2xl px-4 py-3 text-sm leading-6 ${
          user
            ? "rounded-bl-md bg-slate-800 text-slate-100"
            : "rounded-br-md border border-slate-700 bg-slate-900 text-slate-200"
        }`}
      >
        {children}
      </div>
    </div>
  );
}


