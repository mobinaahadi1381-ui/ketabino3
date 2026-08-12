import { db } from "@/db";
import { books, genres, authors, publishers, loans, bookCopies } from "@/db/schema";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { jsonErr, jsonOk, requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

const isValidText = (s: unknown, min: number) => typeof s === "string" && s.trim().length >= min;

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  try {
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim();
    const genreId = url.searchParams.get("genre");
    const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
    const perPage = 15;

    const cond = [];
    if (q) cond.push(or(ilike(books.title, `%${q}%`), ilike(books.isbn, `%${q}%`), ilike(authors.name, `%${q}%`))!);
    if (genreId) cond.push(eq(books.genreId, Number(genreId)));
    const where = cond.length ? and(...cond) : undefined;

    const [totalRow] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(books)
      .innerJoin(authors, eq(authors.id, books.authorId))
      .where(where);
    const rows = await db
      .select({
        id: books.id,
        title: books.title,
        isbn: books.isbn,
        authorId: books.authorId,
        author: authors.name,
        translator: books.translator,
        publisherId: books.publisherId,
        publisher: publishers.name,
        genreId: books.genreId,
        genre: genres.name,
        pubYear: books.pubYear,
        pages: books.pages,
        language: books.language,
        summary: books.summary,
        description: books.description,
        rating: books.rating,
        ratingCount: books.ratingCount,
        coverUrl: books.coverUrl,
        totalCopies: books.totalCopies,
        availableCopies: books.availableCopies,
        borrowedCopies: books.borrowedCopies,
        lostCopies: books.lostCopies,
      })
      .from(books)
      .innerJoin(authors, eq(authors.id, books.authorId))
      .innerJoin(publishers, eq(publishers.id, books.publisherId))
      .innerJoin(genres, eq(genres.id, books.genreId))
      .where(where)
      .orderBy(desc(books.id))
      .limit(perPage)
      .offset((page - 1) * perPage);

    return jsonOk({
      items: rows.map((r) => ({ ...r, rating: Number(r.rating) })),
      total: totalRow?.c ?? 0,
      page,
      totalPages: Math.max(1, Math.ceil((totalRow?.c ?? 0) / perPage)),
    });
  } catch (e) {
    console.error("admin books error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  const b = await req.json().catch(() => null);
  if (!b) return jsonErr("درخواست نامعتبر است.");

  if (!isValidText(b.title, 2)) return jsonErr("عنوان کتاب را وارد کنید.");
  if (!isValidText(b.authorName, 2)) return jsonErr("نام نویسنده را وارد کنید.");
  if (!isValidText(b.publisherName, 2)) return jsonErr("نام ناشر را وارد کنید.");
  const genreId = Number(b.genreId);
  const pubYear = Number(b.pubYear);
  const pages = Number(b.pages);
  if (!Number.isFinite(genreId)) return jsonErr("ژانر را انتخاب کنید.");
  if (!Number.isFinite(pubYear) || pubYear < 1300 || pubYear > 1450) return jsonErr("سال انتشار معتبر نیست.");
  if (!Number.isFinite(pages) || pages < 1) return jsonErr("تعداد صفحات معتبر نیست.");
  if (!isValidText(b.summary, 10)) return jsonErr("خلاصه کتاب را بنویسید.");
  if (!isValidText(b.description, 10)) return jsonErr("توضیحات کتاب را بنویسید.");

  try {
    const [genre] = await db.select().from(genres).where(eq(genres.id, genreId)).limit(1);
    if (!genre) return jsonErr("ژانر انتخاب شده یافت نشد.", 404);

    const title = String(b.title).trim();
    const [dup] = await db.select().from(books).where(eq(books.title, title)).limit(1);
    if (dup) return jsonErr("کتابی با این عنوان قبلاً ثبت شده است.");

    // find-or-create author & publisher
    const authorName = String(b.authorName).trim();
    let [author] = await db.select().from(authors).where(eq(authors.name, authorName)).limit(1);
    if (!author) {
      [author] = await db.insert(authors).values({ name: authorName }).returning();
    }
    const publisherName = String(b.publisherName).trim();
    let [publisher] = await db.select().from(publishers).where(eq(publishers.name, publisherName)).limit(1);
    if (!publisher) {
      [publisher] = await db.insert(publishers).values({ name: publisherName }).returning();
    }

    const isbn = String(b.isbn ?? "").trim() || `978${String(Date.now()).slice(-10)}`;
    const [row] = await db
      .insert(books)
      .values({
        title,
        authorId: author.id,
        translator: b.translator ? String(b.translator).trim() : null,
        publisherId: publisher.id,
        isbn,
        genreId,
        pubYear,
        pages,
        language: String(b.language ?? "فارسی").trim() || "فارسی",
        summary: String(b.summary).trim(),
        description: String(b.description).trim(),
        rating: "0",
        ratingCount: 0,
        coverUrl: "",
        coverSource: "local",
        totalCopies: 0,
        availableCopies: 0,
        borrowedCopies: 0,
        lostCopies: 0,
      })
      .returning({ id: books.id });

    await db.update(books).set({ coverUrl: `/api/covers/${row.id}` }).where(eq(books.id, row.id));

    // initial copy
    await db.insert(bookCopies).values({
      code: `KB-${String(row.id).padStart(4, "0")}-1`,
      bookId: row.id,
      status: "available",
    });
    await db
      .update(books)
      .set({ totalCopies: 1, availableCopies: 1 })
      .where(eq(books.id, row.id));

    return jsonOk({ id: row.id, message: "کتاب با موفقیت اضافه شد." });
  } catch (e) {
    console.error("admin create book error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  const b = await req.json().catch(() => null);
  const id = Number(b?.id);
  if (!Number.isFinite(id)) return jsonErr("کتاب نامعتبر است.");

  try {
    const [book] = await db.select().from(books).where(eq(books.id, id)).limit(1);
    if (!book) return jsonErr("کتاب یافت نشد.", 404);

    const fields: Record<string, unknown> = {};
    if (isValidText(b.title, 2)) fields.title = String(b.title).trim();
    if (isValidText(b.translator, 1)) fields.translator = String(b.translator).trim();
    if (isValidText(b.summary, 10)) fields.summary = String(b.summary).trim();
    if (isValidText(b.description, 10)) fields.description = String(b.description).trim();
    if (isValidText(b.language, 2)) fields.language = String(b.language).trim();
    if (isValidText(b.isbn, 5)) fields.isbn = String(b.isbn).trim();
    if (isValidText(b.coverUrl, 5)) {
      fields.coverUrl = String(b.coverUrl).trim();
      fields.coverSource = "custom";
    }
    if (Number.isFinite(Number(b.pubYear))) {
      const y = Number(b.pubYear);
      if (y >= 1300 && y <= 1450) fields.pubYear = y;
    }
    if (Number.isFinite(Number(b.pages)) && Number(b.pages) > 0) fields.pages = Number(b.pages);
    if (Number.isFinite(Number(b.genreId))) fields.genreId = Number(b.genreId);
    if (Number.isFinite(Number(b.rating)) && Number(b.rating) >= 0 && Number(b.rating) <= 5) {
      fields.rating = String(Number(b.rating));
    }

    if (Object.keys(fields).length) {
      await db.update(books).set({ ...fields, updatedAt: new Date() }).where(eq(books.id, id));
    }

    return jsonOk({ message: "کتاب با موفقیت به‌روزرسانی شد." });
  } catch (e) {
    console.error("admin update book error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}

export async function DELETE(req: Request) {
  const admin = await requireAdmin(req);
  if (!admin) return jsonErr("دسترسی غیرمجاز است.", 403);

  const url = new URL(req.url);
  const id = Number(url.searchParams.get("id"));
  if (!Number.isFinite(id)) return jsonErr("کتاب نامعتبر است.");

  try {
    const [active] = await db
      .select({ c: sql<number>`count(*)::int` })
      .from(loans)
      .where(and(eq(loans.bookId, id), sql`${loans.status} in ('active','overdue')`));
    if ((active?.c ?? 0) > 0)
      return jsonErr("این کتاب امانت فعال دارد و فعلاً قابل حذف نیست.");

    await db.delete(books).where(eq(books.id, id));
    return jsonOk({ message: "کتاب و تمام نسخه‌های آن حذف شد." });
  } catch (e) {
    console.error("admin delete book error:", e);
    return jsonErr("ارتباط با سامانه برقرار نشد. لطفاً دوباره تلاش کنید.", 500);
  }
}
