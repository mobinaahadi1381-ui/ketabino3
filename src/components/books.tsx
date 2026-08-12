"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useData } from "@/lib/api-client";
import { BookOpen, Heart, BookMarked, CalendarClock } from "lucide-react";
import { cn, faNum, faNumber } from "@/lib/utils";
import { useAuth } from "./providers";
import { apiFetch, ApiError } from "@/lib/utils";
import { invalidate, toastSuccess, toastError } from "@/lib/api-client";
import { Badge, RatingStars, Button } from "./ui";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type BookListItem = {
  id: number;
  title: string;
  author: string;
  translator: string | null;
  publisher: string;
  isbn: string;
  genre: string;
  pubYear: number;
  pages: number;
  language: string;
  rating: number;
  ratingCount: number;
  coverUrl: string;
  availableCopies: number;
  totalCopies: number;
  borrowedCopies: number;
  lostCopies: number;
};

export function availabilityInfo(b: Pick<BookListItem, "availableCopies" | "totalCopies" | "lostCopies">): {
  label: string;
  color: "emerald" | "amber" | "red" | "slate";
} {
  if (b.availableCopies > 0) return { label: "موجود", color: "emerald" };
  if (b.lostCopies >= b.totalCopies) return { label: "مفقود", color: "red" };
  return { label: "امانت داده شده", color: "amber" };
}

// ---------------------------------------------------------------------------
// Cover image with local fallback (never a broken image)
// ---------------------------------------------------------------------------

export function CoverImage({
  book,
  className,
  imgClassName,
}: {
  book: Pick<BookListItem, "title" | "coverUrl" | "author"> & { id?: number };
  className?: string;
  imgClassName?: string;
}) {
  // Three-layer fallback chain: online cover → local generated SVG → text panel
  const [stage, setStage] = useState<"external" | "local" | "text">("external");

  if (stage === "text" || !book.coverUrl) {
    return (
      <div
        className={cn(
          "flex aspect-[2/3] w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-slate-700 to-slate-900 p-4 text-center",
          className
        )}
        role="img"
        aria-label={`جلد کتاب ${book.title}`}
      >
        <BookOpen className="h-8 w-8 text-slate-300" aria-hidden />
        <span className="line-clamp-3 text-xs font-semibold leading-5 text-slate-100">{book.title}</span>
        <span className="line-clamp-1 text-[10px] text-slate-400">{book.author}</span>
      </div>
    );
  }

  const src = stage === "external" ? book.coverUrl : `/api/covers/${book.id}`;

  return (
    <div className={cn("relative aspect-[2/3] w-full overflow-hidden bg-slate-200 dark:bg-slate-800", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={`جلد کتاب ${book.title}`}
        loading="lazy"
        onError={() => {
          if (stage === "external" && book.id) setStage("local");
          else setStage("text");
        }}
        className={cn("h-full w-full object-cover", imgClassName)}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Favorite button
// ---------------------------------------------------------------------------

export function FavoriteButton({ bookId, size = "md" }: { bookId: number; size?: "sm" | "md" }) {
  const { user } = useAuth();
  const [favorite, setFavorite] = useState(false);
  const [busy, setBusy] = useState(false);

  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { data: favData } = useFavorites(user);
  const isFav = favData?.includes(bookId) ?? false;

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toastError("ورود لازم است", "برای افزودن کتاب به علاقه‌مندی‌ها ابتدا وارد حساب کاربری شوید.");
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ favorited: boolean }>("/api/favorites", {
        method: "POST",
        body: JSON.stringify({ bookId }),
      });
      setFavorite(res.favorited);
      invalidate("favorites");
      toastSuccess(res.favorited ? "به علاقه‌مندی‌ها اضافه شد" : "از علاقه‌مندی‌ها حذف شد");
    } catch (e) {
      toastError("خطا", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  const active = isFav || favorite;
  const cls = size === "sm" ? "h-7 w-7" : "h-8 w-8";

  return (
    <button
      onClick={toggle}
      disabled={busy}
      aria-label={active ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
      aria-pressed={active}
      className={cn(
        "flex items-center justify-center rounded-full backdrop-blur transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
        cls,
        active
          ? "bg-white text-red-500 shadow dark:bg-slate-900 dark:text-red-400"
          : "bg-white/80 text-slate-600 hover:text-red-500 dark:bg-slate-900/80 dark:text-slate-400"
      )}
    >
      <Heart className={cn("h-4 w-4", active && "fill-current")} aria-hidden />
    </button>
  );
}

function useFavorites(user: { id: string } | null) {
  const key = user ? "favorites" : "favorites-off";
  const result = useData<{ ids: number[] } | null>(
    key,
    useMemo(
      () => async () => {
        if (!user) return null;
        const res = await apiFetch<{ ids: number[] }>("/api/favorites?ids=1");
        return res;
      },
      [user?.id]
    )
  );
  return { data: result.data?.ids ?? [] };
}

// ---------------------------------------------------------------------------
// Book card
// ---------------------------------------------------------------------------

export function BookCard({ book, showFavorite = true }: { book: BookListItem; showFavorite?: boolean }) {
  const router = useRouter();
  const avail = availabilityInfo(book);
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();

  async function quickBorrow(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toastError("ورود لازم است", "برای امانت گرفتن کتاب ابتدا وارد حساب کاربری شوید.");
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/loans", {
        method: "POST",
        body: JSON.stringify({ bookId: book.id }),
      });
      invalidate("*");
      toastSuccess("امانت موفق", res.message);
    } catch (e) {
      toastError("امکان امانت وجود ندارد", e instanceof ApiError ? e.message : "خطایی رخ داد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Link
      href={`/books/${book.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:shadow-slate-950"
    >
      <div className="relative">
        <CoverImage book={book} className="rounded-none" />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/60 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
        {showFavorite && (
          <div className="absolute right-2 top-2">
            <FavoriteButton bookId={book.id} />
          </div>
        )}
        <div className="absolute left-2 top-2">
          <Badge color={avail.color}>{avail.label}</Badge>
        </div>
        {book.availableCopies === 0 && book.lostCopies < book.totalCopies && (
          <div className="absolute bottom-2 left-2 right-2 flex justify-center opacity-0 transition-opacity group-hover:opacity-100">
            <span className="flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow dark:bg-slate-900/90 dark:text-slate-200">
              <CalendarClock className="h-3 w-3" aria-hidden />
              رزرو امکان‌پذیر است
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 min-h-[2.6rem] text-sm font-bold leading-6 text-slate-900 transition-colors group-hover:text-slate-700 dark:text-slate-100 dark:group-hover:text-slate-300">
          {book.title}
        </h3>
        <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">{book.author}</p>
        <div className="mt-2 flex items-center justify-between">
          <RatingStars rating={book.rating} />
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {faNumber(book.ratingCount)} نظر
          </span>
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {book.genre}
          </span>
          <span className="text-[11px] text-slate-400">
            {faNum(book.pages)} صفحه
          </span>
        </div>

        <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Button
            size="sm"
            variant="secondary"
            className="flex-1"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              router.push(`/books/${book.id}`);
            }}
          >
            جزئیات
          </Button>
          {avail.label === "موجود" ? (
            <Button size="sm" className="flex-1" onClick={quickBorrow} loading={busy} icon={BookMarked}>
              امانت
            </Button>
          ) : avail.label === "امانت داده شده" ? (
            <Button
              size="sm"
              variant="outline"
              className="flex-1"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                router.push(`/books/${book.id}?action=reserve`);
              }}
            >
              رزرو
            </Button>
          ) : (
            <Button size="sm" variant="secondary" disabled className="flex-1">
              مفقود
            </Button>
          )}
        </div>
      </div>
    </Link>
  );
}
