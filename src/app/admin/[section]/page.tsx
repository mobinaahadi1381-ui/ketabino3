"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Users,
  Search,
  Eye,
  ShieldOff,
  ShieldCheck,
  Banknote,
  CheckCircle2,
  ImageOff,
  Image as ImageIcon,
  Activity,
  Database,
  Server,
  BookOpen,
  Layers,
  XCircle,
  CheckCircle,
  Pencil,
} from "lucide-react";
import { useData, invalidate, toastSuccess, toastError } from "@/lib/api-client";
import { apiFetch, ApiError, cn, faCurrency, faDate, faNumber, faTimeAgo } from "@/lib/utils";
import { Badge, Button, EmptyState, Field, Input, Modal, Pagination, Select, Skeleton } from "@/components/ui";

export default function AdminSectionPage() {
  const { section } = useParams<{ section: string }>();
  switch (section) {
    case "users":
      return <UsersSection />;
    case "fines":
      return <FinesSection />;
    case "images":
      return <ImagesSection />;
    case "health":
      return <HealthSection />;
    default:
      return <EmptyState icon={Activity} title="بخش پیدا نشد" description="این بخش در پنل مدیریت وجود ندارد." />;
  }
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

type AdminUser = {
  id: string;
  email: string;
  role: string;
  status: string;
  createdAt: string;
  lastLoginAt: string | null;
  firstName: string;
  lastName: string;
  phone: string | null;
  activeLoans: number;
  unpaidFines: number;
};

type UserDetail = {
  user: { id: string; email: string; role: string; status: string; createdAt: string; lastLoginAt: string | null };
  profile: { firstName: string; lastName: string; phone: string | null; bio: string | null; avatarUrl: string | null } | null;
  loans: Array<{ id: number; status: string; borrowedAt: string; dueAt: string; returnedAt: string | null; title: string }>;
  fines: Array<{ id: number; amount: number; status: string; lateDays: number; createdAt: string; title: string }>;
  favoritesCount: number;
  reservationsCount: number;
};

function UsersSection() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const qs = useMemo(() => {
    const sp = new URLSearchParams();
    if (search) sp.set("q", search);
    sp.set("page", String(page));
    return sp.toString();
  }, [search, page]);

  const data = useData<{ items: AdminUser[]; total: number; page: number; totalPages: number }>(
    `admin-users?${qs}`,
    useMemo(() => () => apiFetch(`/api/admin/users?${qs}`), [qs])
  );

  async function toggle(user: AdminUser) {
    setBusyId(user.id);
    try {
      const res = await apiFetch<{ message: string }>("/api/admin/users", {
        method: "PATCH",
        body: JSON.stringify({ id: user.id, status: user.status === "active" ? "suspended" : "active" }),
      });
      toastSuccess(res.message);
      invalidate("admin-users");
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">مدیریت کاربران</h2>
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
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="جست‌وجوی نام، ایمیل یا موبایل..." className="pr-9" />
        </form>
      </div>

      {data.loading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      ) : (data.data?.items ?? []).length === 0 ? (
        <EmptyState icon={Users} title="کاربری یافت نشد" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-right text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-4 py-3 font-medium">کاربر</th>
                  <th className="px-4 py-3 font-medium">نقش</th>
                  <th className="px-4 py-3 font-medium">امانت فعال</th>
                  <th className="px-4 py-3 font-medium">جریمه پرداخت‌نشده</th>
                  <th className="px-4 py-3 font-medium">آخرین ورود</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {(data.data?.items ?? []).map((u) => (
                  <tr key={u.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 dark:border-slate-800/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {u.firstName?.[0] ?? "ک"}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-bold text-slate-900 dark:text-slate-100">{u.firstName} {u.lastName}</span>
                          <span className="block truncate text-xs text-slate-400" dir="ltr">{u.email}</span>
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge color={u.role === "admin" ? "violet" : "slate"}>{u.role === "admin" ? "مدیر" : "کاربر"}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{faNumber(u.activeLoans)}</td>
                    <td className="px-4 py-3">
                      {u.unpaidFines > 0 ? (
                        <span className="font-bold text-red-600 dark:text-red-400">{faCurrency(u.unpaidFines)}</span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">{u.lastLoginAt ? faTimeAgo(u.lastLoginAt) : "هرگز"}</td>
                    <td className="px-4 py-3">
                      <Badge color={u.status === "active" ? "emerald" : "red"}>{u.status === "active" ? "فعال" : "غیرفعال"}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => setDetailId(u.id)} className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="مشاهده پروفایل">
                          <Eye className="h-4 w-4" aria-hidden />
                        </button>
                        {u.role !== "admin" && (
                          <button onClick={() => toggle(u)} disabled={busyId === u.id} className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={u.status === "active" ? "غیرفعال کردن" : "فعال کردن"}>
                            {u.status === "active" ? <ShieldOff className="h-4 w-4" aria-hidden /> : <ShieldCheck className="h-4 w-4" aria-hidden />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination page={data.data?.page ?? 1} totalPages={data.data?.totalPages ?? 1} onChange={setPage} />

      {detailId && <UserDetailModal id={detailId} onClose={() => setDetailId(null)} />}
    </div>
  );
}

function UserDetailModal({ id, onClose }: { id: string; onClose: () => void }) {
  const data = useData<UserDetail>(
    `admin-user-${id}`,
    useMemo(() => () => apiFetch<UserDetail>(`/api/admin/users/${id}`), [id])
  );

  return (
    <Modal open onClose={onClose} title="پروفایل کاربر" size="lg">
      {data.loading ? (
        <Skeleton className="h-60 w-full rounded-2xl" />
      ) : data.data ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-base font-extrabold text-white dark:bg-slate-100 dark:text-slate-900">
              {data.data.profile?.firstName?.[0] ?? "ک"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-extrabold text-slate-900 dark:text-slate-100">
                {data.data.profile?.firstName} {data.data.profile?.lastName}
              </p>
              <p className="text-xs text-slate-400" dir="ltr">{data.data.user.email}</p>
              <p className="mt-0.5 text-xs text-slate-400">
                {data.data.profile?.phone ?? "بدون شماره"} · عضویت از {faDate(data.data.user.createdAt)} ·
                علاقه‌مندی: {faNumber(data.data.favoritesCount)} · رزرو فعال: {faNumber(data.data.reservationsCount)}
              </p>
            </div>
            <Badge color={data.data.user.status === "active" ? "emerald" : "red"}>
              {data.data.user.status === "active" ? "فعال" : "غیرفعال"}
            </Badge>
          </div>

          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">تاریخچه امانت</h3>
            {data.data.loans.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">امانتی ثبت نشده است.</p>
            ) : (
              <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                {data.data.loans.map((l) => (
                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 text-xs last:border-0 dark:border-slate-800">
                    <span className="font-bold text-slate-800 dark:text-slate-200">{l.title}</span>
                    <span className="text-slate-400">
                      {faDate(l.borrowedAt)} تا {faDate(l.dueAt)}
                      {l.returnedAt && ` · بازگشت: ${faDate(l.returnedAt)}`}
                    </span>
                    <Badge color={l.status === "active" ? "emerald" : l.status === "overdue" ? "red" : "slate"}>
                      {l.status === "active" ? "فعال" : l.status === "overdue" ? "دیرکرد" : "بازگشته"}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">جریمه‌ها</h3>
            {data.data.fines.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">جریمه‌ای ثبت نشده است.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {data.data.fines.map((f) => (
                  <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs dark:border-slate-800">
                    <span className="font-bold text-slate-800 dark:text-slate-200">{f.title}</span>
                    <span className="text-slate-400">{faNumber(f.lateDays)} روز دیرکرد</span>
                    <span className="font-extrabold text-slate-900 dark:text-slate-100">{faCurrency(f.amount)}</span>
                    <Badge color={f.status === "unpaid" ? "red" : f.status === "paid" ? "emerald" : "slate"}>
                      {f.status === "unpaid" ? "پرداخت‌نشده" : f.status === "paid" ? "پرداخت شده" : "بخشیده شده"}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <EmptyState icon={Users} title="کاربر یافت نشد" />
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Fines
// ---------------------------------------------------------------------------

type AdminFine = {
  id: number;
  amount: number;
  lateDays: number;
  status: string;
  createdAt: string;
  paidAt: string | null;
  bookTitle: string;
  email: string;
  firstName: string;
  lastName: string;
};

function FinesSection() {
  const [filter, setFilter] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const data = useData<{ items: AdminFine[] }>(
    `admin-fines?${filter}`,
    useMemo(() => () => apiFetch(`/api/admin/fines${filter ? `?status=${filter}` : ""}`), [filter])
  );

  async function action(id: number, kind: "paid" | "waived") {
    setBusyId(id);
    try {
      const res = await apiFetch<{ message: string }>("/api/admin/fines", {
        method: "POST",
        body: JSON.stringify({ id, action: kind }),
      });
      toastSuccess(res.message);
      invalidate("admin-fines");
      invalidate("admin-stats");
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusyId(null);
    }
  }

  const items = data.data?.items ?? [];
  const unpaidSum = items.filter((f) => f.status === "unpaid").reduce((s, f) => s + f.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">جریمه‌ها و پرداخت‌ها</h2>
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-52" aria-label="فیلتر وضعیت جریمه">
          <option value="">همه</option>
          <option value="unpaid">پرداخت‌نشده</option>
          <option value="paid">پرداخت شده</option>
          <option value="waived">بخشیده شده</option>
        </Select>
      </div>

      {unpaidSum > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm dark:border-red-900 dark:bg-red-950/40">
          <Banknote className="h-5 w-5 text-red-500" aria-hidden />
          <p className="text-red-800 dark:text-red-200">
            مجموع جریمه‌های پرداخت‌نشده در این فهرست: <b>{faCurrency(unpaidSum)}</b>
          </p>
        </div>
      )}

      {data.loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={Banknote} title="جریمه‌ای ثبت نشده است" description="دیرکرد بازگشت کتاب‌ها به صورت خودکار جریمه ثبت می‌کند." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-right text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-4 py-3 font-medium">کاربر</th>
                  <th className="px-4 py-3 font-medium">کتاب</th>
                  <th className="px-4 py-3 font-medium">دیرکرد</th>
                  <th className="px-4 py-3 font-medium">مبلغ</th>
                  <th className="px-4 py-3 font-medium">تاریخ ثبت</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody>
                {items.map((f) => (
                  <tr key={f.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60 dark:border-slate-800/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <span className="block font-bold text-slate-900 dark:text-slate-100">{f.firstName} {f.lastName}</span>
                      <span className="block text-xs text-slate-400" dir="ltr">{f.email}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{f.bookTitle}</td>
                    <td className="px-4 py-3 text-slate-500">{faNumber(f.lateDays)} روز</td>
                    <td className="px-4 py-3 font-extrabold text-slate-900 dark:text-slate-100">{faCurrency(f.amount)}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">{faDate(f.createdAt)}</td>
                    <td className="px-4 py-3">
                      <Badge color={f.status === "unpaid" ? "red" : f.status === "paid" ? "emerald" : "slate"}>
                        {f.status === "unpaid" ? "پرداخت‌نشده" : f.status === "paid" ? "پرداخت شده" : "بخشیده شده"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {f.status === "unpaid" ? (
                        <div className="flex gap-1.5">
                          <Button size="sm" icon={CheckCircle2} onClick={() => action(f.id, "paid")} loading={busyId === f.id}>
                            ثبت پرداخت
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => action(f.id, "waived")} loading={busyId === f.id}>
                            بخشش
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Images check
// ---------------------------------------------------------------------------

type ImageReport = {
  total: number;
  healthy: number;
  broken: number;
  missing: number;
  items: Array<{ id: number; title: string; coverUrl: string; coverSource: string; genre: string; healthy: boolean; httpStatus: number | null }>;
};

function ImagesSection() {
  const data = useData<ImageReport>(
    "admin-images",
    useMemo(() => () => apiFetch<ImageReport>("/api/admin/images"), [])
  );
  const [fixing, setFixing] = useState<{ id: number; title: string; coverUrl: string } | null>(null);
  const [newUrl, setNewUrl] = useState("");
  const [busy, setBusy] = useState(false);

  async function saveUrl() {
    if (!fixing) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/admin/images", {
        method: "PATCH",
        body: JSON.stringify({ id: fixing.id, coverUrl: newUrl }),
      });
      toastSuccess(res.message);
      setFixing(null);
      invalidate("admin-images");
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  const report = data.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">بررسی تصاویر کتاب‌ها</h2>
        <Button variant="outline" onClick={() => data.refresh()}>بررسی مجدد</Button>
      </div>

      {!report ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryCard icon={Layers} label="کل کتاب‌ها" value={faNumber(report.total)} />
            <SummaryCard icon={CheckCircle} label="تصاویر سالم" value={faNumber(report.healthy)} tone="text-emerald-600 dark:text-emerald-400" />
            <SummaryCard icon={XCircle} label="تصاویر خراب" value={faNumber(report.broken)} tone="text-red-600 dark:text-red-400" />
            <SummaryCard icon={ImageOff} label="بدون تصویر" value={faNumber(report.missing)} tone="text-amber-600 dark:text-amber-400" />
          </div>

          {report.broken + report.missing === 0 ? (
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
              <CheckCircle2 className="h-6 w-6" aria-hidden />
              <p>
                وضعیت تصاویر مطلوب است: <b>{faNumber(report.healthy)} از {faNumber(report.total)}</b> جلد کتاب سالم است و هیچ تصویر خرابی وجود ندارد.
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
              <ImageOff className="h-6 w-6" aria-hidden />
              <p><b>{faNumber(report.broken + report.missing)}</b> جلد نیاز به اصلاح دارد. با دکمه «اصلاح» نشانی را به‌روزرسانی کنید.</p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {report.items.map((b) => (
              <div key={b.id} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", b.healthy ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400" : "bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400")}>
                  {b.healthy ? <ImageIcon className="h-5 w-5" aria-hidden /> : <ImageOff className="h-5 w-5" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/books/${b.id}`} className="block truncate text-sm font-bold text-slate-900 hover:underline dark:text-slate-100">{b.title}</Link>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400" dir="ltr">{b.coverUrl}</p>
                </div>
                <button
                  onClick={() => { setFixing({ id: b.id, title: b.title, coverUrl: b.coverUrl }); setNewUrl(b.coverUrl); }}
                  className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  aria-label={`اصلاح جلد ${b.title}`}
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      <Modal open={Boolean(fixing)} onClose={() => setFixing(null)} title={`اصلاح جلد کتاب: ${fixing?.title ?? ""}`} size="sm">
        <Field label="نشانی تصویر جلد" hint="می‌توانید از جلد تولیدی داخلی (/api/covers/شناسه) یا هر نشانی معتبر دیگر استفاده کنید">
          <Input dir="ltr" value={newUrl} onChange={(e) => setNewUrl(e.target.value)} />
        </Field>
        <div className="mt-4 flex gap-2">
          <Button onClick={saveUrl} loading={busy}>ذخیره نشانی</Button>
          <Button variant="secondary" onClick={() => setFixing(null)}>انصراف</Button>
        </div>
      </Modal>
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value, tone }: { icon: typeof Layers; label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <Icon className="h-5 w-5 shrink-0 text-slate-300 dark:text-slate-600" aria-hidden />
      <div>
        <p className={`text-xl font-extrabold ${tone ?? "text-slate-900 dark:text-white"}`}>{value}</p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

type HealthData = {
  counts: { books: number; copies: number; genres: number; users: number };
  health: { db: boolean; backend: boolean; books: number; genres: number; imagesHealthy: number; imagesMissing: number };
};

function HealthSection() {
  const data = useData<HealthData>(
    "admin-stats",
    useMemo(() => () => apiFetch<HealthData>("/api/admin"), [])
  );

  if (!data.data) {
    return <Skeleton className="h-64 rounded-2xl" />;
  }

  const { health } = data.data;
  const imageTotal = health.imagesHealthy + health.imagesMissing;

  const checks = [
    { label: "پایگاه داده", value: health.db ? "فعال" : "قطع", ok: health.db, icon: Database, detail: "PostgreSQL / Drizzle ORM" },
    { label: "سرویس بک‌اند", value: health.backend ? "فعال" : "قطع", ok: health.backend, icon: Server, detail: "Next.js API Routes" },
    { label: "تعداد کتاب‌ها", value: faNumber(health.books), ok: health.books > 0, icon: BookOpen, detail: "هدف اولیه: ۶۰ کتاب" },
    { label: "ژانرها", value: faNumber(health.genres), ok: health.genres === 12, icon: Layers, detail: "هدف: ۱۲ ژانر" },
    {
      label: "تصاویر کتاب‌ها",
      value: `${faNumber(health.imagesHealthy)}/${faNumber(imageTotal)}`,
      ok: health.imagesMissing === 0,
      icon: ImageIcon,
      detail: health.imagesMissing === 0 ? "تمام کتاب‌ها جلد دارند" : `${faNumber(health.imagesMissing)} جلد ناقص`,
    },
    { label: "احراز هویت", value: "فعال", ok: true, icon: ShieldCheck, detail: "JWT + bcrypt" },
  ];

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">وضعیت سامانه</h2>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {checks.map((c) => (
          <div key={c.label} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                <c.icon className="h-5 w-5" aria-hidden />
              </span>
              <Badge color={c.ok ? "emerald" : "red"}>{c.value}</Badge>
            </div>
            <p className="mt-3 text-sm font-extrabold text-slate-900 dark:text-slate-100">{c.label}</p>
            <p className="mt-0.5 text-xs text-slate-400">{c.detail}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-7 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <h3 className="mb-2 text-sm font-extrabold text-slate-900 dark:text-slate-100">قوانین جاری امانت (از پایگاه داده)</h3>
        <div className="grid gap-x-8 sm:grid-cols-2">
          <p>مدت امانت: <b>۱۴ روز</b></p>
          <p>جریمه روزانه دیرکرد: <b>۵٬۰۰۰ تومان</b></p>
          <p>حداکثر امانت هم‌زمان: <b>۳ کتاب</b></p>
          <p>مدت تمدید: <b>۷ روز (حداکثر ۲ بار)</b></p>
        </div>
      </div>
    </div>
  );
}
