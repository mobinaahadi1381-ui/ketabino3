import { db } from "@/db";
import {
  books,
  genres,
  authors,
  loans,
  fines,
  reservations,
  bookCopies,
} from "@/db/schema";
import { eq, and, desc, asc, ilike, or, inArray, sql, type SQL } from "drizzle-orm";
import { buildRecommendations, popularRecommendations } from "./recommendations";
import { getSystemConfig } from "./rules";

// ---------------------------------------------------------------------------
// کتابیار — rule-based Persian library assistant that ONLY recommends
// books that exist in the database.
// ---------------------------------------------------------------------------

export type AssistantBook = {
  id: number;
  title: string;
  author: string;
  genre: string;
  rating: number;
  ratingCount: number;
  coverUrl: string;
  availableCopies: number;
  totalCopies: number;
  pages: number;
  pubYear: number;
  statusLabel: string;
  canBorrow: boolean;
  canReserve: boolean;
};

export type AssistantAction = {
  type: "borrow" | "reserve" | "open" | "login";
  bookId?: number;
  label: string;
};

export type AssistantReply = {
  reply: string;
  books: AssistantBook[];
  actions: AssistantAction[];
  chips: string[];
};

// ---------------------------------------------------------------------------
// Normalization helpers
// ---------------------------------------------------------------------------

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[يئ]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[ًٌٍَُِّْ]/g, "")
    .replace(/\u200c/g, " ")
    .replace(/[؟?،,؛;.!«»"']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const GENRE_SYNONYMS: Record<string, string[]> = {
  "رمان": ["رمان", "داستان", "عاشقانه", "ادبیات داستانی"],
  "روان‌شناسی": ["روانشناسی", "روان شناسی", "روان", "ذهن", "اضطراب", "سلامت روان"],
  "فلسفه": ["فلسفه", "فلسفی", "حکمت"],
  "تاریخ": ["تاریخ", "تاریخی", "باستان"],
  "علمی": ["علمی", "علم", "نجوم", "فیزیک", "کیهان", "دانش عمومی"],
  "کسب‌وکار و مدیریت": ["کسب و کار", "کسبوکار", "مدیریت", "کارآفرینی", "بیزینس", "تجارت", "مارکتینگ"],
  "برنامه‌نویسی و مهندسی کامپیوتر": ["برنامه نویسی", "برنامهنویسی", "برنامه نویس", "کد", "پایتون", "جاوا", "الگوریتم", "کامپیوتر", "مهندسی نرم افزار"],
  "هوش مصنوعی و علوم داده": ["هوش مصنوعی", "هوش", "داده", "دیتا", "یادگیری ماشین", "ماشین لرنینگ", "علم داده", "دیپ لرنینگ"],
  "ادبیات فارسی": ["ادبیات", "شعر", "کلاسیک", "غزل", "ادبیات فارسی"],
  "کودک و نوجوان": ["کودک", "بچه", "نوجوان", "کودکانه", "بچه گانه"],
  "هنر": ["هنر", "هنری", "نقاشی", "عکاسی", "موسیقی", "سینما", "طراحی"],
  "موفقیت و خودشناسی": ["موفقیت", "خودشناسی", "انگیزه", "اعتماد به نفس", "عادت", "توسعه فردی", "رشد فردی"],
};

const MODIFIERS: Array<{ keywords: string[]; apply: (q: QuerySpec) => QuerySpec }> = [];

type QuerySpec = {
  genreId?: number;
  maxPages?: number;
  minPages?: number;
  orderBy: "rating" | "popularity" | "newest" | "shortest";
};

MODIFIERS.push({ keywords: ["کوتاه", "کم حجم", "خلاصه"], apply: (q) => ({ ...q, maxPages: 250 }) });
MODIFIERS.push({ keywords: ["بلند", "حجیم", "قطور"], apply: (q) => ({ ...q, minPages: 500 }) });
MODIFIERS.push({ keywords: ["مبتدی", "تازه کار", "تازهکار", "برای شروع", "شروع کنم"], apply: (q) => ({ ...q, orderBy: "shortest" }) });
MODIFIERS.push({ keywords: ["پرفروش", "معروف", "مشهور", "محبوب"], apply: (q) => ({ ...q, orderBy: "popularity" }) });
MODIFIERS.push({ keywords: ["جدید", "جدیدترین", "تازه منتشر"], apply: (q) => ({ ...q, orderBy: "newest" }) });

const GREETINGS = ["سلام", "درود", "صبح بخیر", "عصر بخیر", "شب بخیر", "سلامت باشید", "وقت بخیر"];
const FAREWELLS = ["ممنون", "متشکر", "سپاس", "مرسی", "تشکر", "خداحافظ", "بدرود", "دستت درد نکنه", "عالی بود"];
const HELP_WORDS = ["چیکار میکنی", "چه کارهایی", "چه کار می کنی", "کمک", "راهنما", "چطور کار می کنی"];
const RECOMMEND_WORDS = ["چی بخونم", "چی بخوانم", "پیشنهاد بده", "پیشنهاد کن", "معرفی کن", "یه کتاب", "یک کتاب", "کتاب خوب", "کتاب پیشنهاد", "بخونم", "مطالعه کنم"];
const RULE_WORDS = ["قوانین", "قانون", "ساعت کاری", "جریمه روزانه", "مدت امانت", "چند روز", "تمدید", "امانت گرفتن یعنی"];
const MY_LOAN_WORDS = ["امانت های من", "امانتهای من", "کتاب های امانتی", "کتابهایی که گرفتم", "امانتی دارم"];
const MY_FINE_WORDS = ["جریمه من", "جریمم", "جریمه دارم", "بدهی", "چقدر جریمه"];
const MY_RESERVATION_WORDS = ["رزروهای من", "رزروهای من", "نوبت من"];
const BORROW_WORDS = ["میخوام", "می خواهم", "میخواهم", "امانت بگیرم", "بگیرم", "قرض بگیرم", "تحویل بگیرم"];
const RESERVE_WORDS = ["رزرو کن", "رزرو کنم", "نوبت بگیرم", "رزرو"];
const STATUS_WORDS = ["وضعیت", "موجود", "چند نسخه", "آماده است", "هست یا نه", "امانت داده شده"];

// ---------------------------------------------------------------------------
// DB helpers
// ---------------------------------------------------------------------------

const bookCache = new Map<number, AssistantBook>();

async function toAssistantBook(row: {
  id: number;
  title: string;
  authorName: string;
  genreName: string;
  rating: string | number;
  ratingCount: number;
  coverUrl: string;
  availableCopies: number;
  totalCopies: number;
  pages: number;
  pubYear: number;
  lostCopies: number;
}): Promise<AssistantBook> {
  const cached = bookCache.get(row.id);
  const avail = row.availableCopies;
  let statusLabel = "موجود";
  if (avail === 0 && row.lostCopies >= row.totalCopies) statusLabel = "مفقود";
  else if (avail === 0) statusLabel = "امانت داده شده";
  const out: AssistantBook = {
    id: row.id,
    title: row.title,
    author: row.authorName,
    genre: row.genreName,
    rating: Number(row.rating),
    ratingCount: row.ratingCount,
    coverUrl: row.coverUrl,
    availableCopies: row.availableCopies,
    totalCopies: row.totalCopies,
    pages: row.pages,
    pubYear: row.pubYear,
    statusLabel,
    canBorrow: avail > 0,
    canReserve: avail === 0,
  };
  if (cached) Object.assign(cached, out);
  else bookCache.set(row.id, out);
  return out;
}

const BOOK_SELECT = {
  id: books.id,
  title: books.title,
  rating: books.rating,
  ratingCount: books.ratingCount,
  coverUrl: books.coverUrl,
  availableCopies: books.availableCopies,
  totalCopies: books.totalCopies,
  pages: books.pages,
  pubYear: books.pubYear,
  lostCopies: books.lostCopies,
  authorName: authors.name,
  genreName: genres.name,
};

async function queryBooks(where: unknown, order: SQL[], limit: number): Promise<AssistantBook[]> {
  const base = db
    .select(BOOK_SELECT)
    .from(books)
    .innerJoin(authors, eq(authors.id, books.authorId))
    .innerJoin(genres, eq(genres.id, books.genreId))
    .where(where as never);
  const q = order.length ? base.orderBy(...order) : base;
  const rows = await q.limit(limit);
  return Promise.all(rows.map(toAssistantBook));
}

function detectGenre(msg: string): string | null {
  for (const [genre, synonyms] of Object.entries(GENRE_SYNONYMS)) {
    for (const syn of synonyms) {
      if (msg.includes(normalizeText(syn))) return genre;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------

export async function handleAssistantMessage(
  userId: string | null,
  message: string,
  lastBookId?: number | null
): Promise<AssistantReply> {
  const raw = message.trim();
  const msg = normalizeText(raw);
  const config = await getSystemConfig();

  const reply = (r: Partial<AssistantReply> & { reply: string }): AssistantReply => ({
    reply: r.reply,
    books: r.books ?? [],
    actions: r.actions ?? [],
    chips: r.chips ?? DEFAULT_CHIPS,
  });

  // ---- Greetings
  if (msg.length < 30 && GREETINGS.some((g) => msg.includes(normalizeText(g)))) {
    return reply({
      reply:
        userId
          ? "سلام! خوش آمدید. من کتابیار هستم؛ دستیار هوشمند کتابخانه کتابینو. می‌توانم برایتان کتاب پیشنهاد بدهم، موجودی کتاب‌ها را بررسی کنم و درباره امانت و رزرو راهنمایی‌تان کنم.\n\nکافی است بنویسید مثلاً «یه کتاب روان‌شناسی برای شروع می‌خوام» یا نام کتاب مورد نظرتان را بپرسید."
          : "سلام! من کتابیار هستم؛ دستیار هوشمند کتابخانه کتابینو. می‌توانم برایتان کتاب پیشنهاد بدهم و موجودی کتاب‌ها را بررسی کنم.\n\nکافی است بنویسید مثلاً «یه کتاب روان‌شناسی برای شروع می‌خوام» یا نام کتاب مورد نظرتان را بپرسید.",
      chips: ["یک رمان کوتاه پیشنهاد بده", "کتاب روان‌شناسی برای شروع می‌خوام", "برای یادگیری برنامه‌نویسی چی بخونم؟", "معروف‌ترین کتاب‌های کتابخانه کدام‌اند؟"],
    });
  }

  // ---- Farewell / thanks
  if (msg.length < 40 && FAREWELLS.some((f) => msg.includes(normalizeText(f)))) {
    return reply({
      reply: "خواهش می‌کنم! خوشحال شدم که توانستم کمک کنم. اگر کتاب دیگری خواستید یا سؤالی داشتید، من همین‌جا هستم.",
      chips: ["یه کتاب پیشنهاد بده", "وضعیت کتاب شازده کوچولو"],
    });
  }

  // ---- Help / capabilities
  if (HELP_WORDS.some((h) => msg.includes(normalizeText(h)))) {
    return reply({
      reply:
        "من کتابیار کتابینو هستم و این کارها را می‌توانم برایتان انجام دهم:\n\n" +
        "1. پیشنهاد کتاب بر اساس سلیقه، ژانر یا سطح شما.\n" +
        "2. جست‌وجوی کتاب‌ها با نام، نویسنده یا موضوع.\n" +
        "3. بررسی موجودی و تعداد نسخه‌های هر کتاب.\n" +
        "4. راهنمایی درباره امانت، بازگشت، تمدید، رزرو و جریمه‌ها.\n" +
        "5. گزارش وضعیت امانت‌ها و جریمه‌های حساب شما.\n\n" +
        "فقط کافی است طبیعی صحبت کنید؛ مثلاً: «یه رمان کوتاه می‌خوام» یا «کتاب‌های دانیل کانمن چی دارید؟»",
      chips: ["یک رمان کوتاه پیشنهاد بده", "کتابی درباره هوش مصنوعی می‌خوام", "قوانین امانت کتابخانه چیست؟"],
    });
  }

  // ---- Rules / policies
  if (RULE_WORDS.some((r) => msg.includes(normalizeText(r)))) {
    return reply({
      reply:
        `قوانین اصلی امانت در کتابینو:\n\n` +
        `• مدت امانت هر کتاب ${config.loanDays} روز است.\n` +
        `• هر عضو می‌تواند هم‌زمان حداکثر ${config.maxActiveLoans} کتاب امانت داشته باشد.\n` +
        `• تمدید امانت تا ${config.renewLimit} بار و هر بار ${config.renewDays} روز ممکن است (به شرطی که کتاب رزرو نشده باشد).\n` +
        `• جریمه دیرکرد روزانه ${config.dailyFine.toLocaleString("fa-IR")} تومان است.\n` +
        `• در صورت موجود نبودن نسخه، می‌توانید کتاب را رزرو کنید و به محض آزاد شدن، به شما خبر می‌دهیم.\n\n` +
        `آیا می‌خواهید کتابی برای شروع پیشنهاد بدهم؟`,
      chips: ["یه کتاب پیشنهاد بده", "جریمه من چقدر است؟", "امانت‌های من را نشان بده"],
    });
  }

  // ---- My loans
  if (MY_LOAN_WORDS.some((w) => msg.includes(normalizeText(w)))) {
    if (!userId) {
      return reply({
        reply: "برای مشاهده امانت‌های خودتان ابتدا باید وارد حساب کاربری شوید. پس از ورود، از بخش «امانت‌های من» یا خود من می‌توانید جزئیات را بپرسید.",
        actions: [{ type: "login", label: "ورود به حساب کاربری" }],
      });
    }
    const activeLoans = await db
      .select({ title: books.title, dueAt: loans.dueAt, status: loans.status })
      .from(loans)
      .innerJoin(books, eq(books.id, loans.bookId))
      .where(and(eq(loans.userId, userId), eq(loans.status, "active")));
    const overdueLoans = await db
      .select({ title: books.title, dueAt: loans.dueAt })
      .from(loans)
      .innerJoin(books, eq(books.id, loans.bookId))
      .where(and(eq(loans.userId, userId), eq(loans.status, "overdue")));
    if (activeLoans.length + overdueLoans.length === 0) {
      return reply({
        reply: "شما در حال حاضر کتاب امانتی فعالی ندارید. اگر دوست دارید، کتابی برای شروع به شما پیشنهاد می‌دهم.",
        chips: ["یه کتاب پیشنهاد بده", "یک رمان کوتاه می‌خوام"],
      });
    }
    const parts: string[] = [];
    for (const l of activeLoans) parts.push(`• «${l.title}» — موعد بازگشت: ${dueLabel(l.dueAt)}`);
    for (const l of overdueLoans) parts.push(`• «${l.title}» — دیرکرد دارد، لطفاً هر چه زودتر بازگردانید`);
    return reply({
      reply: `امانت‌های فعال شما:\n${parts.join("\n")}\n\nبرای بازگرداندن کتاب‌ها می‌توانید از بخش «امانت‌های من» در پنل کاربری اقدام کنید.`,
    });
  }

  // ---- My reservations
  if (MY_RESERVATION_WORDS.some((w) => msg.includes(normalizeText(w)))) {
    if (!userId) {
      return reply({
        reply: "برای مشاهده رزروهای خودتان ابتدا باید وارد حساب کاربری شوید.",
        actions: [{ type: "login", label: "ورود به حساب کاربری" }],
      });
    }
    const resRows = await db
      .select({ title: books.title, status: reservations.status, reservedAt: reservations.reservedAt })
      .from(reservations)
      .innerJoin(books, eq(books.id, reservations.bookId))
      .where(and(eq(reservations.userId, userId), eq(reservations.status, "waiting")));
    if (resRows.length === 0) {
      return reply({ reply: "شما در حال حاضر رزرو فعالی ندارید. هر کتابی که نسخه خالی نداشته باشد را می‌توانید رزرو کنید." });
    }
    const parts = resRows.map(
      (r) => `• «${r.title}» — در نوبت دریافت (رزرو شده در ${dueLabel(r.reservedAt)})`
    );
    return reply({ reply: `رزروهای فعال شما:\n${parts.join("\n")}` });
  }

  // ---- My fines
  if (MY_FINE_WORDS.some((w) => msg.includes(normalizeText(w)))) {
    if (!userId) {
      return reply({
        reply: "برای مشاهده جریمه‌های خودتان ابتدا باید وارد حساب کاربری شوید.",
        actions: [{ type: "login", label: "ورود به حساب کاربری" }],
      });
    }
    const unpaid = await db.select({ amount: fines.amount }).from(fines).where(and(eq(fines.userId, userId), eq(fines.status, "unpaid")));
    const total = unpaid.reduce((s, f) => s + f.amount, 0);
    if (total === 0) {
      return reply({ reply: "خبر خوب! شما در حال حاضر هیچ جریمه پرداخت‌نشده‌ای ندارید." });
    }
    return reply({
      reply: `مجموع جریمه‌های پرداخت‌نشده شما ${total.toLocaleString("fa-IR")} تومان است. می‌توانید از بخش «جریمه‌ها» در پنل کاربری، پرداخت آزمایشی را انجام دهید.`,
    });
  }

  // ---- Book status (context book)
  if (lastBookId && STATUS_WORDS.some((w) => msg.includes(normalizeText(w)))) {
    const row = await db
      .select(BOOK_SELECT)
      .from(books)
      .innerJoin(authors, eq(authors.id, books.authorId))
      .innerJoin(genres, eq(genres.id, books.genreId))
      .where(eq(books.id, lastBookId))
      .limit(1);
    if (row.length) {
      const b = await toAssistantBook(row[0]);
      const copyStatuses = await db
        .select({ status: bookCopies.status })
        .from(bookCopies)
        .where(eq(bookCopies.bookId, b.id));
      const parts = [
        `وضعیت کتاب «${b.title}»:\n`,
        `• مجموع نسخه‌ها: ${b.totalCopies}`,
        `• نسخه‌های موجود: ${b.availableCopies}`,
        `• وضعیت: ${b.statusLabel}`,
      ];
      const detail = copyStatuses.map((c) => statusWord(c.status)).filter(Boolean);
      if (detail.length) parts.push(`• جزئیات: ${[...new Set(detail)].join("، ")}`);
      return reply({
        reply: parts.join("\n"),
        books: [b],
        actions: b.canBorrow
          ? [{ type: "borrow", bookId: b.id, label: "امانت گرفتن" }]
          : b.canReserve
            ? [{ type: "reserve", bookId: b.id, label: "رزرو کتاب" }]
            : [{ type: "open", bookId: b.id, label: "مشاهده کتاب" }],
      });
    }
  }

  // ---- Borrow intent on context book
  if (BORROW_WORDS.some((w) => msg.includes(normalizeText(w))) && lastBookId) {
    const row = await db
      .select(BOOK_SELECT)
      .from(books)
      .innerJoin(authors, eq(authors.id, books.authorId))
      .innerJoin(genres, eq(genres.id, books.genreId))
      .where(eq(books.id, lastBookId))
      .limit(1);
    if (row.length) {
      const b = await toAssistantBook(row[0]);
      if (b.canBorrow) {
        return reply({
          reply: `کتاب «${b.title}» هم‌اکنون ${b.availableCopies} نسخه موجود دارد و می‌توانید آن را امانت بگیرید.`,
          books: [b],
          actions: [
            { type: "borrow", bookId: b.id, label: "امانت گرفتن" },
            { type: "open", bookId: b.id, label: "مشاهده جزئیات" },
          ],
        });
      }
      if (b.canReserve) {
        return reply({
          reply: `متأسفانه در حال حاضر همه نسخه‌های «${b.title}» امانت داده شده است. اما می‌توانید کتاب را رزرو کنید تا به محض آزاد شدن، به شما اطلاع بدهیم.`,
          books: [b],
          actions: [{ type: "reserve", bookId: b.id, label: "رزرو کتاب" }],
        });
      }
      return reply({
        reply: `متأسفانه کتاب «${b.title}» در حال حاضر برای امانت در دسترس نیست (${b.statusLabel}).`,
        books: [b],
      });
    }
  }

  // ---- Reservation intent on context book
  if (RESERVE_WORDS.some((w) => msg.includes(normalizeText(w))) && lastBookId) {
    const row = await db
      .select(BOOK_SELECT)
      .from(books)
      .innerJoin(authors, eq(authors.id, books.authorId))
      .innerJoin(genres, eq(genres.id, books.genreId))
      .where(eq(books.id, lastBookId))
      .limit(1);
    if (row.length) {
      const b = await toAssistantBook(row[0]);
      if (b.availableCopies > 0) {
        return reply({
          reply: `کتاب «${b.title}» هم‌اکنون نسخه موجود دارد و می‌توانید مستقیم آن را امانت بگیرید.`,
          books: [b],
          actions: [{ type: "borrow", bookId: b.id, label: "امانت گرفتن" }],
        });
      }
      return reply({
        reply: `رزرو «${b.title}» از طریق پنل کاربری انجام می‌شود؛ به محض آزاد شدن نسخه، به شما اطلاع می‌دهیم.`,
        books: [b],
        actions: [{ type: "reserve", bookId: b.id, label: "رزرو کتاب" }],
      });
    }
  }

  // ---- Recommendation intent
  if (RECOMMEND_WORDS.some((w) => msg.includes(w)) || msg.includes("پیشنهاد") || msg.includes("معرفی")) {
    const genreName = detectGenre(msg);
    let spec: QuerySpec = { orderBy: "rating" };
    for (const m of MODIFIERS) {
      if (m.keywords.some((k) => msg.includes(k))) spec = m.apply(spec);
    }

    let genreId: number | undefined;
    if (genreName) {
      const g = await db.select().from(genres).where(eq(genres.name, genreName)).limit(1);
      genreId = g[0]?.id;
    }

    let results: AssistantBook[];
    if (genreId) {
      const where = and(
        eq(books.genreId, genreId),
        spec.maxPages ? sql`${books.pages} <= ${spec.maxPages}` : undefined,
        spec.minPages ? sql`${books.pages} >= ${spec.minPages}` : undefined
      );
      results = await queryBooks(where, orderFor(spec), 4);
    } else if (userId) {
      const recs = await buildRecommendations(userId, 4);
      if (recs.length) {
        return reply({
          reply:
            `بر اساس علاقه‌مندی‌ها و سابقه مطالعه شما، این کتاب‌ها را پیشنهاد می‌کنم:\n\n` +
            recs.map((r) => `• «${r.title}» — ${r.reason}`).join("\n"),
          books: await Promise.all(
            recs.map((r) =>
              toAssistantBook({
                id: r.id,
                title: r.title,
                authorName: r.authorName,
                genreName: r.genreName,
                rating: r.rating,
                ratingCount: r.ratingCount,
                coverUrl: r.coverUrl,
                availableCopies: r.availableCopies,
                totalCopies: r.totalCopies,
                pages: r.pages,
                pubYear: r.pubYear,
                lostCopies: 0,
              })
            )
          ),
          chips: ["بیشتر پیشنهاد بده", "قوانین امانت کتابخانه چیست؟"],
        });
      }
      results = await popularRecommendations(4).then((rs) =>
        Promise.all(
          rs.map((r) =>
            toAssistantBook({
              id: r.id,
              title: r.title,
              authorName: r.authorName,
              genreName: r.genreName,
              rating: r.rating,
              ratingCount: r.ratingCount,
              coverUrl: r.coverUrl,
              availableCopies: r.availableCopies,
              totalCopies: r.totalCopies,
              pages: r.pages,
              pubYear: r.pubYear,
              lostCopies: 0,
            })
          )
        )
      );
    } else {
      results = await popularRecommendations(4).then((rs) =>
        Promise.all(
          rs.map((r) =>
            toAssistantBook({
              id: r.id,
              title: r.title,
              authorName: r.authorName,
              genreName: r.genreName,
              rating: r.rating,
              ratingCount: r.ratingCount,
              coverUrl: r.coverUrl,
              availableCopies: r.availableCopies,
              totalCopies: r.totalCopies,
              pages: r.pages,
              pubYear: r.pubYear,
              lostCopies: 0,
            })
          )
        )
      );
    }

    if (!results.length) {
      return reply({
        reply:
          "در مجموعه فعلی کتابخانه، کتابی با این مشخصات پیدا نکردم. می‌توانید فیلترها را ساده‌تر کنید یا بگویید «کتاب خوب به من پیشنهاد بده» تا بر اساس محبوب‌ترین‌های کتابخانه پیشنهاد بدهم.",
        chips: ["یک رمان کوتاه پیشنهاد بده", "کتاب روان‌شناسی می‌خوام", "معروف‌ترین کتاب‌ها را نشان بده"],
      });
    }

    const prefix = genreName
      ? `برای ژانر ${genreName} این کتاب‌ها را پیشنهاد می‌کنم:`
      : "این کتاب‌ها را برای شما انتخاب کردم:";
    return reply({
      reply:
        `${prefix}\n\n` +
        results.map((r) => `• «${r.title}» از ${r.author} — ${r.statusLabel}`).join("\n"),
      books: results,
      chips: ["بیشتر پیشنهاد بده", "یک رمان کوتاه می‌خوام", "قوانین امانت کتابخانه چیست؟"],
    });
  }

  // ---- "Most famous" quick query
  if (msg.includes("معروف‌ترین") || msg.includes("معروف ترین") || msg.includes("بهترین کتاب")) {
    const results = await queryBooks(undefined, [desc(books.ratingCount), desc(books.rating)], 5);
    return reply({
      reply:
        "محبوب‌ترین کتاب‌های کتابخانه بر اساس امتیاز و تعداد خواننده:\n\n" +
        results.map((r) => `• «${r.title}» از ${r.author} — امتیاز ${Number(r.rating).toLocaleString("fa-IR")}`).join("\n"),
      books: results,
      chips: ["یک رمان کوتاه پیشنهاد بده", "وضعیت کتاب شازده کوچولو"],
    });
  }

  // ---- Title / author lookup
  const match = await findBooksByText(raw);
  if (match.found.length) {
    if (match.found.length === 1) {
      const b = match.found[0];
      const isAuthorQuery = match.mode === "author";
      const head = isAuthorQuery
        ? `از نویسنده «${b.author}» در کتابخانه ${match.authorBookCount} کتاب داریم. این نزدیک‌ترین مورد است:`
        : `کتاب «${b.title}» را پیدا کردم:`;
      return reply({
        reply:
          `${head}\n\n` +
          `• نویسنده: ${b.author}\n` +
          `• ژانر: ${b.genre}\n` +
          `• سال انتشار: ${b.pubYear}\n` +
          `• تعداد صفحات: ${b.pages}\n` +
          `• وضعیت: ${b.statusLabel} (${b.availableCopies} نسخه موجود از ${b.totalCopies})\n\n` +
          (b.canBorrow
            ? "خوشبختانه نسخه موجود دارد. می‌توانید همین حالا آن را امانت بگیرید یا ابتدا جزئیات کامل را ببینید."
            : "در حال حاضر همه نسخه‌ها امانت داده شده؛ می‌توانید کتاب را رزرو کنید."),
        books: [b],
        actions: b.canBorrow
          ? [
              { type: "borrow", bookId: b.id, label: "امانت گرفتن" },
              { type: "open", bookId: b.id, label: "مشاهده جزئیات" },
            ]
          : [
              { type: "reserve", bookId: b.id, label: "رزرو کتاب" },
              { type: "open", bookId: b.id, label: "مشاهده جزئیات" },
            ],
      });
    }
    return reply({
      reply: `این موارد مرتبط با جست‌وجوی شما را در کتابخانه پیدا کردم:\n\n` + match.found.map((b) => `• «${b.title}» از ${b.author}`).join("\n"),
      books: match.found,
      chips: ["وضعیت اولین کتاب را بگو", "بیشتر نشان بده"],
    });
  }

  // ---- Not found: honest answer + similar suggestions
  const similar = await findSimilarByText(raw);
  if (similar.length) {
    return reply({
      reply:
        `«${raw}» در مجموعه فعلی کتابخانه موجود نیست.\n\n` +
        `اما این کتاب‌های مشابه در کتابخانه موجودند و می‌توانید آن‌ها را امانت بگیرید:\n\n` +
        similar.map((b) => `• «${b.title}» از ${b.author}`).join("\n"),
      books: similar,
      chips: ["یه کتاب پیشنهاد بده", "یک رمان کوتاه می‌خوام"],
    });
  }

  // ---- Fallback
  return reply({
    reply:
      "متأسفانه منظورتان را کامل متوجه نشدم. می‌توانید این‌طور بپرسید:\n\n" +
      "• «یه کتاب روان‌شناسی برای شروع می‌خوام»\n" +
      "• «یک رمان کوتاه پیشنهاد بده»\n" +
      "• «کتاب‌های کد تمیز موجود است؟»\n" +
      "• «جریمه من چقدر است؟»\n" +
      "• «قوانین امانت چیست؟»",
    chips: ["یک رمان کوتاه پیشنهاد بده", "کتاب روان‌شناسی برای شروع می‌خوام", "معروف‌ترین کتاب‌های کتابخانه کدام‌اند؟"],
  });
}

// ---------------------------------------------------------------------------
// Lookup helpers
// ---------------------------------------------------------------------------

const DEFAULT_CHIPS = ["یک رمان کوتاه پیشنهاد بده", "کتاب روان‌شناسی برای شروع می‌خوام", "قوانین امانت چیست؟"];

function orderFor(spec: QuerySpec): SQL[] {
  if (spec.orderBy === "popularity") return [desc(books.ratingCount), desc(books.rating)];
  if (spec.orderBy === "newest") return [desc(books.createdAt)];
  if (spec.orderBy === "shortest") return [asc(books.pages), desc(books.rating)];
  return [desc(books.rating), desc(books.ratingCount)];
}

function dueLabel(d: Date): string {
  const diff = Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
  if (diff < 0) return `${Math.abs(diff).toLocaleString("fa-IR")} روز قبل سررسید`;
  return `${diff.toLocaleString("fa-IR")} روز دیگر`;
}

function statusWord(status: string): string {
  switch (status) {
    case "available":
      return "نسخه موجود";
    case "borrowed":
      return "در امانت";
    case "lost":
      return "مفقود";
    case "damaged":
      return "آسیب‌دیده";
    case "maintenance":
      return "در حال تعمیر";
    case "reserved":
      return "رزرو شده";
    default:
      return "";
  }
}

/** Common Persian words that carry no search meaning. */
const STOPWORDS = new Set([
  "کتاب",
  "کتابی",
  "کتابهای",
  "یه",
  "یک",
  "میخوام",
  "میخواهم",
  "می خواهم",
  "میخوای",
  "برای",
  "دارید",
  "دارین",
  "داره",
  "هست",
  "است",
  "چی",
  "چطور",
  "چگونه",
  "من",
  "تو",
  "پیشنهاد",
  "بده",
  "بکن",
  "کن",
  "لطفا",
  "لطفاً",
  "معرفی",
  "بخونم",
  "بخوانم",
  "مطالعه",
  "کوتاه",
  "بلند",
  "خوب",
  "عالی",
  "آیا",
]);

function meaningfulTokens(text: string): string[] {
  return normalizeText(text)
    .split(" ")
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
    .slice(0, 6);
}

/** Find books whose title or author matches the user text (DB only). */
async function findBooksByText(text: string): Promise<{ found: AssistantBook[]; mode: "title" | "author"; authorBookCount: number }> {
  const norm = normalizeText(text);
  const tokens = meaningfulTokens(text);
  if (!tokens.length) return { found: [], mode: "title", authorBookCount: 0 };

  // Title match — rank by number of matched tokens, exact match wins
  const titleConds = tokens.map((t) => ilike(books.title, `%${t}%`));
  const titleRows = await db
    .select(BOOK_SELECT)
    .from(books)
    .innerJoin(authors, eq(authors.id, books.authorId))
    .innerJoin(genres, eq(genres.id, books.genreId))
    .where(or(...titleConds))
    .limit(12);

  const ranked = titleRows
    .map((row) => {
      const nt = normalizeText(row.title);
      let score = tokens.filter((t) => nt.includes(t)).length;
      if (nt === norm) score += 100;
      return { row, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (ranked.length) {
    const exact = ranked.find((x) => x.score >= 100);
    let ordered = ranked.map((x) => x.row);
    if (exact) ordered = [exact.row, ...ordered.filter((r) => r.id !== exact.row.id)];
    const found = await Promise.all(ordered.slice(0, 5).map(toAssistantBook));
    return { found, mode: "title", authorBookCount: found.length };
  }

  // Author match
  const authorConds = tokens.map((t) => ilike(authors.name, `%${t}%`));
  const authorRows = await db
    .select({ id: authors.id, name: authors.name })
    .from(authors)
    .where(or(...authorConds))
    .limit(3);
  if (authorRows.length) {
    const ids = authorRows.map((a) => a.id);
    const rows = await db
      .select(BOOK_SELECT)
      .from(books)
      .innerJoin(authors, eq(authors.id, books.authorId))
      .innerJoin(genres, eq(genres.id, books.genreId))
      .where(inArray(books.authorId, ids))
      .orderBy(desc(books.rating))
      .limit(5);
    return { found: await Promise.all(rows.map(toAssistantBook)), mode: "author", authorBookCount: rows.length };
  }

  return { found: [], mode: "title", authorBookCount: 0 };
}

/** Fallback: keyword similarity across title/summary/author/genre names. */
async function findSimilarByText(text: string): Promise<AssistantBook[]> {
  const tokens = meaningfulTokens(text);
  if (!tokens.length) return [];
  const conditions = tokens.map((t) =>
    or(
      ilike(books.title, `%${t}%`),
      ilike(books.summary, `%${t}%`),
      ilike(authors.name, `%${t}%`),
      ilike(genres.name, `%${t}%`)
    )
  );
  const rows = await db
    .select(BOOK_SELECT)
    .from(books)
    .innerJoin(authors, eq(authors.id, books.authorId))
    .innerJoin(genres, eq(genres.id, books.genreId))
    .where(or(...conditions))
    .orderBy(desc(books.rating))
    .limit(3);
  return Promise.all(rows.map(toAssistantBook));
}


