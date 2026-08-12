"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Plus, Pencil, Trash2, Copy, BookOpen } from "lucide-react";
import { useData, invalidate, toastSuccess, toastError } from "@/lib/api-client";
import { apiFetch, ApiError, faNumber } from "@/lib/utils";
import { CoverImage } from "@/components/books";
import { Badge, Button, EmptyState, Field, Input, Modal, Pagination, Select, Skeleton, Textarea } from "@/components/ui";

type AdminBook = {
  id: number;
  title: string;
  isbn: string;
  authorId: number;
  author: string;
  translator: string | null;
  publisherId: number;
  publisher: string;
  genreId: number;
  genre: string;
  pubYear: number;
  pages: number;
  language: string;
  summary: string;
  description: string;
  rating: number;
  ratingCount: number;
  coverUrl: string;
  totalCopies: number;
  availableCopies: number;
  borrowedCopies: number;
  lostCopies: number;
};

type Meta = {
  genres: Array<{ id: number; name: string }>;
  publishers: Array<{ id: number; name: string }>;
};

type CopyRow = {
  id: number;
  code: string;
  status: string;
  condition: string;
  location: string;
};

const COPY_STATUSES = [
  { value: "available", label: "موجود" },
  { value: "borrowed", label: "امانت داده شده" },
  { value: "reserved", label: "رزرو شده" },
  { value: "lost", label: "مفقود" },
  { value: "damaged", label: "آسیب‌دیده" },
  { value: "maintenance", label: "در حال تعمیر" },
];

export default function AdminBooksPage() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [genreFilter, setGenreFilter] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminBook | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<AdminBook | null>(null);
  const [copiesOf, setCopiesOf] = useState<AdminBook | null>(null);
  const [busy, setBusy] = useState(false);

  const qs = useMemo(() => {
    const sp = new URLSearchParams();
    if (search) sp.set("q", search);
    if (genreFilter) sp.set("genre", genreFilter);
    sp.set("page", String(page));
    return sp.toString();
  }, [search, genreFilter, page]);

  const data = useData<{ items: AdminBook[]; total: number; page: number; totalPages: number }>(
    `admin-books?${qs}`,
    useMemo(() => () => apiFetch(`/api/admin/books?${qs}`), [qs])
  );
  const meta = useData<Meta>("meta", useMemo(() => () => apiFetch<Meta>("/api/meta"), []));

  async function removeBook() {
    if (!deleting) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/books?id=${deleting.id}`, { method: "DELETE" });
      toastSuccess(res.message);
      setDeleting(null);
      invalidate("admin-books");
      invalidate("meta");
      invalidate("books");
    } catch (e) {
      toastError("حذف ممکن نیست", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">مدیریت کتاب‌ها</h2>
        <Button icon={Plus} onClick={() => setCreating(true)}>افزودن کتاب جدید</Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(q);
            setPage(1);
          }}
          className="relative w-full sm:w-80"
          role="search"
        >
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="جست‌وجوی عنوان، نویسنده یا شابک..." className="pr-9" />
        </form>
        <Select value={genreFilter} onChange={(e) => { setGenreFilter(e.target.value); setPage(1); }} className="w-52" aria-label="فیلتر ژانر">
          <option value="">همه ژانرها</option>
          {(meta.data?.genres ?? []).map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </Select>
      </div>

      {data.loading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      ) : (data.data?.items ?? []).length === 0 ? (
        <EmptyState icon={BookOpen} title="کتابی یافت نشد" description="عبارت دیگری جست‌وجو کنید یا کتاب جدیدی اضافه کنید." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-right text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-4 py-3 font-medium">کتاب</th>
                  <th className="px-4 py-3 font-medium">ژانر</th>
                  <th className="px-4 py-3 font-medium">شابک</th>
                  <th className="px-4 py-3 font-medium">نسخه‌ها</th>
                  <th className="px-4 py-3 font-medium">امتیاز</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {(data.data?.items ?? []).map((b) => (
                  <tr key={b.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 dark:border-slate-800/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="w-10 shrink-0">
                          <CoverImage book={b} className="rounded-md" />
                        </span>
                        <span className="min-w-0">
                          <Link href={`/books/${b.id}`} className="block truncate font-bold text-slate-900 hover:underline dark:text-slate-100">{b.title}</Link>
                          <span className="block truncate text-xs text-slate-400">{b.author}</span>
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-500"><Badge color="slate">{b.genre}</Badge></td>
                    <td className="px-4 py-3 text-xs text-slate-400" dir="ltr">{b.isbn}</td>
                    <td className="px-4 py-3">
                      <span className="text-slate-700 dark:text-slate-200">{faNumber(b.availableCopies)}</span>
                      <span className="text-slate-400"> / {faNumber(b.totalCopies)}</span>
                      {b.lostCopies > 0 && <span className="mr-1.5 text-red-500">({faNumber(b.lostCopies)} مفقود)</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{faNumber(Number(b.rating.toFixed(1)))}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => setCopiesOf(b)} className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white" aria-label={`مدیریت نسخه‌های ${b.title}`}>
                          <Copy className="h-4 w-4" aria-hidden />
                        </button>
                        <button onClick={() => setEditing(b)} className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white" aria-label={`ویرایش ${b.title}`}>
                          <Pencil className="h-4 w-4" aria-hidden />
                        </button>
                        <button onClick={() => setDeleting(b)} className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40" aria-label={`حذف ${b.title}`}>
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination page={data.data?.page ?? 1} totalPages={data.data?.totalPages ?? 1} onChange={(p) => setPage(p)} />

      {/* Create / Edit modal */}
      {(creating || editing) && (
        <BookFormModal
          book={editing}
          genres={meta.data?.genres ?? []}
          publishers={meta.data?.publishers ?? []}
          onClose={() => { setCreating(false); setEditing(null); }}
        />
      )}

      {/* Copies modal */}
      {copiesOf && <CopiesModal book={copiesOf} onClose={() => setCopiesOf(null)} />}

      {/* Delete confirm */}
      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="حذف کتاب" size="sm">
        <p className="text-sm leading-7 text-slate-600 dark:text-slate-400">
          کتاب «<b>{deleting?.title}</b>» و تمام نسخه‌های آن برای همیشه حذف می‌شود. این عمل بازگشت‌پذیر نیست.
        </p>
        <div className="mt-5 flex gap-2">
          <Button variant="danger" onClick={removeBook} loading={busy} icon={Trash2}>حذف کتاب</Button>
          <Button variant="secondary" onClick={() => setDeleting(null)}>انصراف</Button>
        </div>
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Book create/edit form
// ---------------------------------------------------------------------------

function BookFormModal({
  book,
  genres,
  publishers,
  onClose,
}: {
  book: AdminBook | null;
  genres: Array<{ id: number; name: string }>;
  publishers: Array<{ id: number; name: string }>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    title: book?.title ?? "",
    authorName: book?.author ?? "",
    translator: book?.translator ?? "",
    publisherName: book?.publisher ?? "",
    isbn: book?.isbn ?? "",
    genreId: String(book?.genreId ?? ""),
    pubYear: String(book?.pubYear ?? 1402),
    pages: String(book?.pages ?? 300),
    language: book?.language ?? "فارسی",
    summary: book?.summary ?? "",
    description: book?.description ?? "",
    rating: String(book?.rating ?? 0),
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = { ...form, genreId: Number(form.genreId) };
      if (book) {
        const res = await apiFetch<{ message: string }>("/api/admin/books", { method: "PATCH", body: JSON.stringify({ id: book.id, ...payload }) });
        toastSuccess(res.message);
      } else {
        const res = await apiFetch<{ message: string }>("/api/admin/books", { method: "POST", body: JSON.stringify(payload) });
        toastSuccess(res.message);
      }
      invalidate("admin-books");
      invalidate("meta");
      invalidate("books");
      onClose();
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={book ? `ویرایش کتاب: ${book.title}` : "افزودن کتاب جدید"} size="lg">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="عنوان کتاب">
            <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
        </div>
        <Field label="نویسنده">
          <Input required value={form.authorName} onChange={(e) => setForm({ ...form, authorName: e.target.value })} />
        </Field>
        <Field label="مترجم (در صورت ترجمه)">
          <Input value={form.translator} onChange={(e) => setForm({ ...form, translator: e.target.value })} />
        </Field>
        <Field label="ناشر">
          <Input required list="publisher-list" value={form.publisherName} onChange={(e) => setForm({ ...form, publisherName: e.target.value })} />
          <datalist id="publisher-list">
            {publishers.map((p) => (
              <option key={p.id} value={p.name} />
            ))}
          </datalist>
        </Field>
        <Field label="شابک">
          <Input dir="ltr" value={form.isbn} onChange={(e) => setForm({ ...form, isbn: e.target.value })} placeholder="978..." />
        </Field>
        <Field label="ژانر">
          <Select required value={form.genreId} onChange={(e) => setForm({ ...form, genreId: e.target.value })}>
            <option value="" disabled>انتخاب کنید</option>
            {genres.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="زبان">
          <Select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
            <option value="فارسی">فارسی</option>
            <option value="انگلیسی">انگلیسی</option>
          </Select>
        </Field>
        <Field label="سال انتشار (شمسی)">
          <Input type="number" required value={form.pubYear} onChange={(e) => setForm({ ...form, pubYear: e.target.value })} />
        </Field>
        <Field label="تعداد صفحات">
          <Input type="number" required value={form.pages} onChange={(e) => setForm({ ...form, pages: e.target.value })} />
        </Field>
        <Field label="امتیاز اولیه (۰ تا ۵)">
          <Input type="number" step="0.1" min="0" max="5" value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="خلاصه کتاب">
            <Textarea required rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="توضیحات کتاب">
            <Textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
        </div>
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit" loading={busy}>{book ? "ذخیره تغییرات" : "افزودن کتاب"}</Button>
          <Button type="button" variant="secondary" onClick={onClose}>انصراف</Button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Copies management
// ---------------------------------------------------------------------------

function CopiesModal({ book, onClose }: { book: AdminBook; onClose: () => void }) {
  const data = useData<{ items: CopyRow[] }>(
    `admin-copies-${book.id}`,
    useMemo(() => () => apiFetch<{ items: CopyRow[] }>(`/api/admin/copies?bookId=${book.id}`), [book.id])
  );
  const [addCount, setAddCount] = useState("2");
  const [busy, setBusy] = useState(false);

  async function changeStatus(copy: CopyRow, status: string) {
    try {
      const res = await apiFetch<{ message: string }>("/api/admin/copies", {
        method: "PATCH",
        body: JSON.stringify({ id: copy.id, status }),
      });
      toastSuccess(res.message);
      invalidate(`admin-copies-${book.id}`);
      invalidate("admin-books");
      invalidate("admin-stats");
      invalidate("books");
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    }
  }

  async function addCopies(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/admin/copies", {
        method: "POST",
        body: JSON.stringify({ bookId: book.id, count: Number(addCount) }),
      });
      toastSuccess(res.message);
      invalidate(`admin-copies-${book.id}`);
      invalidate("admin-books");
      invalidate("admin-stats");
      invalidate("books");
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={`نسخه‌های کتاب: ${book.title}`} size="lg">
      <form onSubmit={addCopies} className="mb-5 flex items-end gap-2 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
        <div className="w-32">
          <Field label="تعداد نسخه جدید">
            <Input type="number" min={1} max={20} value={addCount} onChange={(e) => setAddCount(e.target.value)} />
          </Field>
        </div>
        <Button type="submit" loading={busy} icon={Plus}>افزودن نسخه</Button>
      </form>

      {data.loading ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : (data.data?.items ?? []).length === 0 ? (
        <EmptyState icon={Copy} title="نسخه‌ای ثبت نشده" description="با فرم بالا اولین نسخه را اضافه کنید." />
      ) : (
        <div className="space-y-2">
          {(data.data?.items ?? []).map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
              <span className="w-28 shrink-0 text-xs font-bold text-slate-700 dark:text-slate-200" dir="ltr">{c.code}</span>
              <Select
                value={c.status}
                onChange={(e) => changeStatus(c, e.target.value)}
                className="h-9 w-44"
                aria-label={`وضعیت نسخه ${c.code}`}
              >
                {COPY_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </Select>
              <span className="text-xs text-slate-400">وضعیت ظاهری: {c.condition} · محل: {c.location}</span>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
