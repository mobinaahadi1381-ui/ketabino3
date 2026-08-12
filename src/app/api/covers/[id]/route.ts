import { db } from "@/db";
import { books, genres, authors, publishers } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// Professional SVG book-cover generator — guarantees every seeded book has
// a working, attractive cover with zero external dependencies.
// ---------------------------------------------------------------------------

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length > maxChars) {
      if (current) lines.push(current.trim());
      current = w;
    } else {
      current = (current + " " + w).trim();
    }
  }
  if (current) lines.push(current);
  return lines;
}

function darken(hex: string, factor: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = Math.max(0, Math.floor(((n >> 16) & 255) * factor));
  const g = Math.max(0, Math.floor(((n >> 8) & 255) * factor));
  const b = Math.max(0, Math.floor((n & 255) * factor));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bookId = Number(id);
  if (!Number.isFinite(bookId)) {
    return new Response("not found", { status: 404 });
  }

  const rows = await db
    .select({
      title: books.title,
      pubYear: books.pubYear,
      authorName: authors.name,
      publisherName: publishers.name,
      genreName: genres.name,
      color: genres.color,
    })
    .from(books)
    .innerJoin(authors, eq(authors.id, books.authorId))
    .innerJoin(publishers, eq(publishers.id, books.publisherId))
    .innerJoin(genres, eq(genres.id, books.genreId))
    .where(eq(books.id, bookId))
    .limit(1);

  if (!rows.length) return new Response("not found", { status: 404 });

  const { title, pubYear, authorName, publisherName, genreName, color } = rows[0];
  const base = color || "#334155";
  const dark = darken(base, 0.62);
  const titleLines = wrapText(title, 14).slice(0, 4);
  const authorLines = wrapText(authorName, 22).slice(0, 2);
  const fontSize = titleLines.length > 2 ? 34 : titleLines.length === 2 ? 42 : 48;
  const titleY = 300 - (titleLines.length - 1) * (fontSize + 6) / 2;

  const titleSvg = titleLines
    .map(
      (l, i) =>
        `<text x="200" y="${titleY + i * (fontSize + 6)}" text-anchor="middle" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="${fontSize}" font-weight="700" fill="#ffffff">${escapeXml(l)}</text>`
    )
    .join("");
  const authorSvg = authorLines
    .map(
      (l, i) =>
        `<text x="200" y="${378 + i * 26}" text-anchor="middle" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="20" font-weight="500" fill="#e2e8f0">${escapeXml(l)}</text>`
    )
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600">
  <defs>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <circle cx="20" cy="20" r="1.2" fill="#ffffff" opacity="0.10"/>
    </pattern>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${base}"/>
      <stop offset="1" stop-color="${dark}"/>
    </linearGradient>
  </defs>
  <rect width="400" height="600" fill="url(#bg)"/>
  <rect width="400" height="600" fill="url(#grid)"/>
  <circle cx="200" cy="240" r="150" fill="none" stroke="#ffffff" stroke-opacity="0.08" stroke-width="1.5"/>
  <circle cx="200" cy="240" r="190" fill="none" stroke="#ffffff" stroke-opacity="0.05" stroke-width="1"/>
  <rect x="0" y="0" width="14" height="600" fill="#ffffff" opacity="0.12"/>
  <text x="24" y="56" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="15" font-weight="700" fill="#ffffff" opacity="0.85">کتابینو</text>
  <text x="376" y="56" text-anchor="end" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="11" fill="#ffffff" opacity="0.55">${escapeXml(genreName)}</text>
  ${titleSvg}
  <line x1="140" y1="352" x2="260" y2="352" stroke="#ffffff" stroke-opacity="0.5" stroke-width="1.5"/>
  ${authorSvg}
  <text x="200" y="548" text-anchor="middle" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="12" fill="#ffffff" opacity="0.7">${escapeXml(publisherName)}</text>
  <text x="200" y="570" text-anchor="middle" font-family="Vazirmatn, Tahoma, Arial, sans-serif" font-size="11" fill="#ffffff" opacity="0.5">چاپ ${String(pubYear).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)])}</text>
</svg>`;

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
