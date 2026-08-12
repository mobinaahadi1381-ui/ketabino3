"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Heart,
  BookMarked,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  BookOpen,
  Hash,
  Building2,
  CalendarDays,
  Layers,
  MessageSquare,
  Star,
  Copy,
  Library,
} from "lucide-react";
import { useData, invalidate, toastSuccess, toastError } from "@/lib/api-client";
import { apiFetch, ApiError, faDate, faNum, faNumber } from "@/lib/utils";
import { useAuth } from "@/components/providers";
import { BookCard, CoverImage, type BookListItem } from "@/components/books";
import { Badge, Button, EmptyState, Modal, RatingStars, Skeleton, Textarea } from "@/components/ui";

type BookDetail = {
  book: BookListItem & {
    genreId: number;
    summary: string;
    description: string;
    coverSource: string;
  };
  copies: Array<{ status: string; c: number }>;
  reviews: Array<{ id: number; rating: number; comment: string; createdAt: string; firstName: string; lastName: string }>;
  similar: BookListItem[];
  user: {
    isFavorite: boolean;
    activeLoan: { id: number; status: string } | null;
    reservation: { id: number; status: string } | null;
    myReview: { id: number; rating: number; comment: string } | null;
  } | null;
};

const COPY_LABELS: Record<string, string> = {
  available: "نسخه موجود",
  borrowed: "در امانت",
  reserved: "رزرو شده",
  lost: "مفقود",
  damaged: "آسیب‌دیده",
  maintenance: "در حال تعمیر",
};

export default function BookDetailPage() {
  return (
    <Suspense fallback={<DetailFallback />}>
      <BookDetailInner />
    </Suspense>
  );
}

function DetailFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-[320px_1fr]">
        <Skeleton className="aspect-[2/3] rounded-2xl" />
        <div className="space-y-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    </div>
  );
}

function BookDetailInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const [borrowOpen, setBorrowOpen] = useState(false);
  const [reserveOpen, setReserveOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);

  const data = useData<BookDetail>(
    `book-${id}`,
    useMemo(() => () => apiFetch<BookDetail>(`/api/books/${id}`), [id])
  );

  useEffect(() => {
    if (searchParams.get("action") === "reserve") {
      setReserveOpen(true);
    }
  }, [searchParams]);

  const book = data.data?.book;

  async function toggleFavorite() {
    if (!user) {
      toastError("ورود لازم است", "برای افزودن کتاب به علاقه‌مندی‌ها ابتدا وارد حساب کاربری شوید.");
      return;
    }
    try {
      const res = await apiFetch<{ favorited: boolean; message: string }>("/api/favorites", {
        method: "POST",
        body: JSON.stringify({ bookId: Number(id) }),
      });
      invalidate(`book-${id}`);
      invalidate("favorites");
      toastSuccess(res.message);
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    }
  }

  async function borrow() {
    if (!user) {
      toastError("ورود لازم است", "برای امانت گرفتن کتاب ابتدا وارد حساب کاربری شوید.");
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/loans", {
        method: "POST",
        body: JSON.stringify({ bookId: Number(id) }),
      });
      setBorrowOpen(false);
      invalidate("*");
      toastSuccess("امانت موفق", res.message);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "خطایی رخ داد";
      if (e instanceof ApiError && e.status === 409) {
        setBorrowOpen(false);
        setReserveOpen(true);
      }
      toastError("امکان امانت وجود ندارد", msg);
    } finally {
      setBusy(false);
    }
  }

  async function reserve() {
    if (!user) {
      toastError("ورود لازم است", "برای رزرو کتاب ابتدا وارد حساب کاربری شوید.");
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/reservations", {
        method: "POST",
        body: JSON.stringify({ bookId: Number(id) }),
      });
      setReserveOpen(false);
      invalidate("*");
      toastSuccess("رزرو موفق", res.message);
    } catch (e) {
      toastError("رزرو ممکن نیست", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      toastError("ورود لازم است", "برای ثبت نظر ابتدا وارد حساب کاربری شوید.");
      return;
    }
    if (reviewRating < 1) {
      toastError("امتیاز لازم است", "لطفاً امتیاز خود را انتخاب کنید.");
      return;
    }
    setReviewBusy(true);
    try {
      const res = await apiFetch<{ message: string }>(`/api/books/${id}/review`, {
        method: "POST",
        body: JSON.stringify({ rating: reviewRating, comment: reviewText.trim() }),
      });
      toastSuccess(res.message);
      setReviewText("");
      setReviewRating(0);
      invalidate(`book-${id}`);
    } catch (e) {
      toastError("ثبت نظر ممکن نیست", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setReviewBusy(false);
    }
  }

  if (data.loading) return <DetailFallback />;

  if (data.error || !book) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <EmptyState
          icon={BookOpen}
          title="کتاب پیدا نشد"
          description={data.error ?? "این کتاب در قفسه‌های کتابخانه یافت نشد."}
          action={<Button onClick={() => router.push("/books")}>بازگشت به کتابخانه</Button>}
        />
      </div>
    );
  }

  const availLabel =
    book.availableCopies > 0
      ? { text: "موجود", color: "emerald" as const }
      : book.lostCopies >= book.totalCopies
        ? { text: "مفقود", color: "red" as const }
        : { text: "امانت داده شده", color: "amber" as const };

  const hasActiveLoan = Boolean(data.data?.user?.activeLoan);
  const hasReservation = Boolean(data.data?.user?.reservation);
  const isFav = Boolean(data.data?.user?.isFavorite);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {/* Breadcrumb */}
      <nav className="mb-6 flex items-center gap-1.5 text-xs text-slate-400" aria-label="مسیر">
        <Link href="/" className="transition-colors hover:text-slate-600 dark:hover:text-slate-200">خانه</Link>
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
        <Link href="/books" className="transition-colors hover:text-slate-600 dark:hover:text-slate-200">کتابخانه</Link>
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
        <span className="max-w-48 truncate text-slate-600 dark:text-slate-300">{book.title}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[300px_1fr]">
        {/* Cover + actions */}
        <div>
          <div className="sticky top-24 space-y-4">
            <div className="relative overflow-hidden rounded-2xl shadow-lg shadow-slate-300/40 ring-1 ring-slate-200 dark:shadow-black/30 dark:ring-slate-800">
              <CoverImage book={book} />
            </div>
            <div className="space-y-2.5">
              <Button className="w-full" icon={BookMarked} onClick={() => setBorrowOpen(true)} disabled={availLabel.text !== "موجود" || hasActiveLoan} loading={busy}>
                {hasActiveLoan ? "این کتاب در امانت شماست" : availLabel.text === "موجود" ? "امانت گرفتن" : "در حال حاضر امانت داده شده"}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                icon={CalendarClock}
                onClick={() => setReserveOpen(true)}
                disabled={availLabel.text === "موجود" || hasActiveLoan || hasReservation}
              >
                {hasReservation ? "این کتاب رزرو شده است" : "رزرو کتاب"}
              </Button>
              <Button variant={isFav ? "danger" : "secondary"} className="w-full" icon={Heart} onClick={toggleFavorite}>
                {isFav ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
              </Button>
            </div>
          </div>
        </div>

        {/* Info */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge color="slate">{book.genre}</Badge>
            <Badge color={availLabel.color}>{availLabel.text}</Badge>
            {book.language && <Badge color="sky">{book.language}</Badge>}
          </div>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight text-slate-900 dark:text-white">{book.title}</h1>
          <p className="mt-3 text-lg text-slate-600 dark:text-slate-300">{book.author}</p>
          {book.translator && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">ترجمه: {book.translator}</p>}

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <RatingStars rating={book.rating} size="md" />
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{faNum(book.rating.toFixed(1))}</span>
              <span className="text-xs text-slate-400">({faNumber(book.ratingCount)} امتیاز)</span>
            </div>
          </div>

          {/* Meta grid */}
          <dl className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 text-sm dark:border-slate-800 dark:bg-slate-800 sm:grid-cols-4">
            {[
              { icon: Building2, label: "ناشر", value: book.publisher },
              { icon: CalendarDays, label: "سال انتشار", value: faNum(book.pubYear) },
              { icon: Layers, label: "تعداد صفحات", value: `${faNumber(book.pages)} صفحه` },
              { icon: Hash, label: "شابک", value: book.isbn },
            ].map((m) => (
              <div key={m.label} className="bg-white p-4 dark:bg-slate-900">
                <dt className="flex items-center gap-1.5 text-xs text-slate-400">
                  <m.icon className="h-3.5 w-3.5" aria-hidden />
                  {m.label}
                </dt>
                <dd className="mt-1.5 truncate font-bold text-slate-800 dark:text-slate-100" dir={m.label === "شابک" ? "ltr" : undefined}>
                  {m.value}
                </dd>
              </div>
            ))}
          </dl>

          {/* Copies */}
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
              <Copy className="h-4 w-4 text-slate-400" aria-hidden />
              وضعیت نسخه‌ها
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <CopyStat label="کل نسخه‌ها" value={faNumber(book.totalCopies)} />
              <CopyStat label="نسخه‌های موجود" value={faNumber(book.availableCopies)} tone="emerald" />
              <CopyStat label="امانت داده شده" value={faNumber(book.borrowedCopies)} tone="amber" />
              <CopyStat label="مفقود" value={faNumber(book.lostCopies)} tone="red" />
            </div>
            {(data.data?.copies ?? []).length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                {data.data!.copies.map((c) => (
                  <Badge
                    key={c.status}
                    color={
                      c.status === "available" ? "emerald" : c.status === "borrowed" ? "amber" : c.status === "lost" ? "red" : "slate"
                    }
                  >
                    {COPY_LABELS[c.status] ?? c.status}: {faNum(c.c)}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Summary */}
          <section className="mt-8">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">خلاصه کتاب</h2>
            <p className="mt-3 rounded-2xl border-r-4 border-slate-900 bg-slate-50 p-5 text-sm leading-8 text-slate-700 dark:border-slate-100 dark:bg-slate-900/60 dark:text-slate-300">
              {book.summary}
            </p>
          </section>

          <section className="mt-8">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">درباره کتاب</h2>
            <p className="mt-3 text-sm leading-8 text-slate-600 dark:text-slate-400">{book.description}</p>
          </section>

          {/* Reviews */}
          <section className="mt-10" id="reviews">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
              <MessageSquare className="h-5 w-5 text-slate-400" aria-hidden />
              نظرات خوانندگان
              <span className="text-sm font-normal text-slate-400">({faNum((data.data?.reviews ?? []).length)})</span>
            </h2>

            {/* Review form */}
            <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              {data.data?.user?.myReview ? (
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" aria-hidden />
                  <div>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-100">نظر شما ثبت شده است</p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <RatingStars rating={data.data.user.myReview.rating} />
                    </div>
                    <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-400">{data.data.user.myReview.comment}</p>
                  </div>
                </div>
              ) : (
                <form onSubmit={submitReview}>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">تجربه خود از این کتاب را بنویسید</p>
                  <div className="mt-3">
                    <RatingStars rating={reviewRating} size="md" interactive onChange={setReviewRating} />
                  </div>
                  <Textarea
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    rows={3}
                    className="mt-3"
                    placeholder="نظر خود را بنویسید..."
                    maxLength={1000}
                    aria-label="متن نظر"
                  />
                  <Button type="submit" className="mt-3" loading={reviewBusy} icon={Star}>
                    ثبت نظر
                  </Button>
                </form>
              )}
            </div>

            <div className="mt-4 space-y-3">
              {(data.data?.reviews ?? []).length === 0 && (
                <p className="rounded-2xl border border-dashed border-slate-300 px-5 py-8 text-center text-sm text-slate-400 dark:border-slate-700">
                  هنوز نظری برای این کتاب ثبت نشده است. اولین نفر باشید!
                </p>
              )}
              {(data.data?.reviews ?? []).map((r) => (
                <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {r.firstName[0]}{r.lastName[0]}
                      </span>
                      <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {r.firstName} {r.lastName}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">{faDate(r.createdAt)}</span>
                  </div>
                  <div className="mt-2.5"><RatingStars rating={r.rating} /></div>
                  <p className="mt-2.5 text-sm leading-7 text-slate-600 dark:text-slate-400">{r.comment}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Similar books */}
      {(data.data?.similar ?? []).length > 0 && (
        <section className="mt-14">
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900 dark:text-white">
            <Library className="h-5 w-5 text-slate-400" aria-hidden />
            کتاب‌های مشابه
          </h2>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {data.data!.similar.map((b) => (
              <BookCard key={b.id} book={b} />
            ))}
          </div>
        </section>
      )}

      {/* Borrow modal */}
      <Modal open={borrowOpen} onClose={() => setBorrowOpen(false)} title="امانت گرفتن کتاب" size="sm">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <BookMarked className="h-7 w-7" aria-hidden />
          </div>
          <h3 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-white">{book.title}</h3>
          <p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">
            مدت امانت ۱۴ روز است و در صورت دیرکرد، روزانه ۵٬۰۰۰ تومان جریمه ثبت می‌شود.
            آیا برای امانت گرفتن مطمئن هستید؟
          </p>
          <div className="mt-6 flex gap-2">
            <Button className="flex-1" onClick={borrow} loading={busy} icon={CheckCircle2}>
              تأیید امانت
            </Button>
            <Button variant="secondary" className="flex-1" onClick={() => setBorrowOpen(false)}>
              انصراف
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reserve modal */}
      <Modal open={reserveOpen} onClose={() => setReserveOpen(false)} title="رزرو کتاب" size="sm">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <CalendarClock className="h-7 w-7" aria-hidden />
          </div>
          <h3 className="mt-4 text-lg font-extrabold text-slate-900 dark:text-white">{book.title}</h3>
          <p className="mt-2 text-sm leading-7 text-slate-500 dark:text-slate-400">
            در حال حاضر همه نسخه‌های این کتاب امانت داده شده است. با رزرو، در صف دریافت قرار می‌گیرید
            و به محض آزاد شدن نسخه، به شما اطلاع می‌دهیم.
          </p>
          <div className="mt-6 flex gap-2">
            <Button className="flex-1" onClick={reserve} loading={busy} icon={CheckCircle2}>
              ثبت رزرو
            </Button>
            <Button variant="secondary" className="flex-1" onClick={() => setReserveOpen(false)}>
              انصراف
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function CopyStat({ label, value, tone }: { label: string; value: string; tone?: "emerald" | "amber" | "red" }) {
  const color =
    tone === "emerald"
      ? "text-emerald-600 dark:text-emerald-400"
      : tone === "amber"
        ? "text-amber-600 dark:text-amber-400"
        : tone === "red"
          ? "text-red-600 dark:text-red-400"
          : "text-slate-900 dark:text-white";
  return (
    <div className="rounded-xl bg-slate-50 p-3.5 text-center dark:bg-slate-800/60">
      <p className={`text-xl font-extrabold ${color}`}>{value}</p>
      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  );
}
