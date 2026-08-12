// ---------------------------------------------------------------------------
// Persian formatting utilities (shared between client & server)
// ---------------------------------------------------------------------------

const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

/** Convert any Latin digits inside a string/number to Persian digits. */
export function faNum(input: number | string | null | undefined): string {
  if (input === null || input === undefined) return "";
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}

/** Format a number with thousands separators and Persian digits. */
export function faNumber(input: number | null | undefined): string {
  if (input === null || input === undefined) return "۰";
  return faNum(Number(input).toLocaleString("en-US"));
}

/** Format money in Toman. */
export function faCurrency(amount: number | null | undefined): string {
  return `${faNumber(amount)} تومان`;
}

const dateFmt = new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric" });
const dateShortFmt = new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "short", day: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** Persian calendar date, e.g. «۱۴ آبان ۱۴۰۴». */
export function faDate(input: Date | string | number | null | undefined): string {
  if (!input) return "—";
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return "—";
  return dateFmt.format(d);
}

/** Persian short date. */
export function faDateShort(input: Date | string | number | null | undefined): string {
  if (!input) return "—";
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return "—";
  return dateShortFmt.format(d);
}

/** Persian date + time. */
export function faDateTime(input: Date | string | number | null | undefined): string {
  if (!input) return "—";
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return "—";
  return dateTimeFmt.format(d);
}

/** Relative Persian time, e.g. «۳ روز پیش». */
export function faTimeAgo(input: Date | string | number | null | undefined): string {
  if (!input) return "—";
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return "—";
  const diff = Date.now() - d.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "همین حالا";
  if (minutes < 60) return `${faNum(minutes)} دقیقه پیش`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${faNum(hours)} ساعت پیش`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${faNum(days)} روز پیش`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${faNum(months)} ماه پیش`;
  return `${faNum(Math.floor(months / 12))} سال پیش`;
}

/** Remaining days until a date (negative = passed). */
export function daysUntil(input: Date | string | number): number {
  const d = input instanceof Date ? input : new Date(input);
  return Math.ceil((d.getTime() - Date.now()) / 86400000);
}

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max).trim() + "…";
}

/** Simple client-side fetch wrapper with Persian error messages. */
export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
      credentials: "include",
      ...options,
    });
  } catch {
    throw new ApiError("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 0);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // no json body
  }
  if (!res.ok) {
    const msg =
      (body as { error?: string })?.error ?? "خطایی رخ داد. لطفاً دوباره تلاش کنید.";
    throw new ApiError(msg, res.status);
  }
  return body as T;
}

/** URL query builder that keeps Persian text intact. */
export function buildQuery(params: Record<string, string | number | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}
