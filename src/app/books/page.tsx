"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X, Library } from "lucide-react";
import { useData } from "@/lib/api-client";
import { apiFetch, faNumber } from "@/lib/utils";
import { useAuth } from "@/components/providers";
import { BookCard, type BookListItem } from "@/components/books";
import { Button, EmptyState, Pagination, Select, Skeleton, Input, Modal } from "@/components/ui";

type Meta = {
  genres: Array<{ id: number; name: string; bookCount: number }>;
  authors: Array<{ id: number; name: string; bookCount: number }>;
  publishers: Array<{ id: number; name: string }>;
};

export default function BooksPage() {
  return (
    <Suspense fallback={<BooksFallback />}>
      <BooksInner />
    </Suspense>
  );
}

function BooksFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 12 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[2/3] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

const SORTS = [
  { value: "newest", label: "جدیدترین" },
  { value: "popular", label: "محبوب‌ترین" },
  { value: "rating", label: "بیشترین امتیاز" },
  { value: "title", label: "الفبایی" },
  { value: "loans", label: "بیشترین امانت" },
];

function BooksInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchInput, setSearchInput] = useState(params.get("q") ?? "");

  const q = params.get("q") ?? "";
  const genre = params.get("genre") ?? "";
  const author = params.get("author") ?? "";
  const publisher = params.get("publisher") ?? "";
  const yearMin = params.get("yearMin") ?? "";
  const yearMax = params.get("yearMax") ?? "";
  const ratingMin = params.get("ratingMin") ?? "";
  const availability = params.get("availability") ?? "";
  const language = params.get("language") ?? "";
  const sort = params.get("sort") ?? "newest";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const qs = useMemo(() => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (genre) sp.set("genre", genre);
    if (author) sp.set("author", author);
    if (publisher) sp.set("publisher", publisher);
    if (yearMin) sp.set("yearMin", yearMin);
    if (yearMax) sp.set("yearMax", yearMax);
    if (ratingMin) sp.set("ratingMin", ratingMin);
    if (availability) sp.set("availability", availability);
    if (language) sp.set("language", language);
    if (sort) sp.set("sort", sort);
    sp.set("page", String(page));
    return sp.toString();
  }, [q, genre, author, publisher, yearMin, yearMax, ratingMin, availability, language, sort, page]);

  const booksData = useData<{ items: BookListItem[]; total: number; page: number; totalPages: number }>(
    `books-list?${qs}`,
    useMemo(() => () => apiFetch(`/api/books?${qs}`), [qs])
  );
  const meta = useData<Meta>("meta", useMemo(() => () => apiFetch<Meta>("/api/meta"), []));

  const hasFilters = Boolean(q || genre || author || publisher || yearMin || yearMax || ratingMin || availability || language);

  function setParam(key: string, value: string) {
    const sp = new URLSearchParams(params.toString());
    if (value) sp.set(key, value);
    else sp.delete(key);
    sp.delete("page");
    router.push(`/books?${sp.toString()}`, { scroll: false });
  }

  function applySearch(e: React.FormEvent) {
    e.preventDefault();
    const term = searchInput.trim();
    if (user && term) {
      apiFetch("/api/history", { method: "POST", body: JSON.stringify({ type: "search", query: term }) }).catch(() => {});
    }
    setParam("q", term);
  }

  function clearAll() {
    router.push("/books");
    setSearchInput("");
  }

  const filters = (
    <div className="space-y-5">
      <div>
        <label className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">ژانر</label>
        <Select value={genre} onChange={(e) => setParam("genre", e.target.value)} aria-label="فیلتر ژانر">
          <option value="">همه ژانرها</option>
          {(meta.data?.genres ?? []).map((g) => (
            <option key={g.id} value={g.id}>{g.name} ({faNumber(g.bookCount)})</option>
          ))}
        </Select>
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">نویسنده</label>
        <Select value={author} onChange={(e) => setParam("author", e.target.value)} aria-label="فیلتر نویسنده">
          <option value="">همه نویسندگان</option>
          {(meta.data?.authors ?? []).map((a) => (
            <option key={a.id} value={a.id}>{a.name} ({faNumber(a.bookCount)})</option>
          ))}
        </Select>
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">ناشر</label>
        <Select value={publisher} onChange={(e) => setParam("publisher", e.target.value)} aria-label="فیلتر ناشر">
          <option value="">همه ناشران</option>
          {(meta.data?.publishers ?? []).map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">از سال</label>
          <Input type="number" placeholder="مثلاً ۱۳۹۸" value={yearMin} onChange={(e) => setParam("yearMin", e.target.value)} />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">تا سال</label>
          <Input type="number" placeholder="مثلاً ۱۴۰۲" value={yearMax} onChange={(e) => setParam("yearMax", e.target.value)} />
        </div>
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">حداقل امتیاز</label>
        <Select value={ratingMin} onChange={(e) => setParam("ratingMin", e.target.value)} aria-label="حداقل امتیاز">
          <option value="">بدون محدودیت</option>
          <option value="4.5">۴٫۵ به بالا</option>
          <option value="4">۴ به بالا</option>
          <option value="3.5">۳٫۵ به بالا</option>
          <option value="3">۳ به بالا</option>
        </Select>
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">وضعیت موجودی</label>
        <Select value={availability} onChange={(e) => setParam("availability", e.target.value)} aria-label="وضعیت موجودی">
          <option value="">همه</option>
          <option value="available">فقط موجود</option>
          <option value="unavailable">غیرموجود (قابل رزرو)</option>
        </Select>
      </div>
      <div>
        <label className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">زبان</label>
        <Select value={language} onChange={(e) => setParam("language", e.target.value)} aria-label="زبان کتاب">
          <option value="">همه</option>
          <option value="فارسی">فارسی</option>
          <option value="انگلیسی">انگلیسی</option>
        </Select>
      </div>
      {hasFilters && (
        <Button variant="outline" size="sm" className="w-full" onClick={clearAll}>
          حذف همه فیلترها
        </Button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">کتابخانه</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {booksData.data ? `${faNumber(booksData.data.total)} عنوان کتاب` : "در حال بارگذاری..."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" icon={SlidersHorizontal} onClick={() => setFiltersOpen(true)} className="lg:hidden">
            فیلترها
          </Button>
          <Select value={sort} onChange={(e) => setParam("sort", e.target.value)} className="w-44" aria-label="مرتب‌سازی">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>مرتب‌سازی: {s.label}</option>
            ))}
          </Select>
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[260px_1fr]">
        {/* Desktop filters */}
        <aside className="hidden lg:block" aria-label="فیلترها">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <form onSubmit={applySearch} className="mb-5">
              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                <Input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="جست‌وجو..."
                  className="pr-9"
                  aria-label="جست‌وجوی کتاب"
                />
              </div>
            </form>
            {filters}
          </div>
        </aside>

        {/* Results */}
        <div>
          {q && (
            <div className="mb-4 flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <span>
                نتایج جست‌وجو برای: <b>«{q}»</b>
              </span>
              <button
                onClick={() => setParam("q", "")}
                className="mr-auto rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="حذف جست‌وجو"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          )}

          {booksData.loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 12 }).map((_, i) => (
                <Skeleton key={i} className="aspect-[2/3] rounded-2xl" />
              ))}
            </div>
          ) : booksData.error ? (
            <EmptyState icon={Library} title="خطا در دریافت اطلاعات" description={booksData.error} />
          ) : !booksData.data?.items.length ? (
            <EmptyState
              icon={Search}
              title="کتابی پیدا نشد"
              description="با معیارهای فعلی کتابی در کتابخانه یافت نشد. فیلترها را تغییر دهید یا عبارت دیگری جست‌وجو کنید."
              action={
                <Button variant="secondary" onClick={clearAll}>
                  حذف فیلترها
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
                {booksData.data.items.map((b) => (
                  <BookCard key={b.id} book={b} />
                ))}
              </div>
              <div className="mt-8">
                <Pagination
                  page={booksData.data.page}
                  totalPages={booksData.data.totalPages}
                  onChange={(p) => setParam("page", String(p))}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile filters modal */}
      <Modal open={filtersOpen} onClose={() => setFiltersOpen(false)} title="فیلترها">
        {filters}
        <Button className="mt-5 w-full" onClick={() => setFiltersOpen(false)}>
          نمایش نتایج
        </Button>
      </Modal>
    </div>
  );
}
