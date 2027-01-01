import type { PassageRange } from '../types';

export interface BibleBookMeta {
  name: string;
  apiCode: string;
  bookNum: number;
  chapters: number;
  testament: 'OT' | 'NT';
}

export type NtBookMeta = BibleBookMeta;

export const BIBLE_BOOKS_CATALOG: BibleBookMeta[] = [
  // Old Testament (39 books)
  { name: 'Sáng-thế Ký', apiCode: 'GEN', bookNum: 1, chapters: 50, testament: 'OT' },
  { name: 'Xuất Ê-díp-tô Ký', apiCode: 'EXO', bookNum: 2, chapters: 40, testament: 'OT' },
  { name: 'Lê-vi Ký', apiCode: 'LEV', bookNum: 3, chapters: 27, testament: 'OT' },
  { name: 'Dân-số Ký', apiCode: 'NUM', bookNum: 4, chapters: 36, testament: 'OT' },
  { name: 'Phục-truyền Luật-lệ Ký', apiCode: 'DEU', bookNum: 5, chapters: 34, testament: 'OT' },
  { name: 'Giô-suê', apiCode: 'JOS', bookNum: 6, chapters: 24, testament: 'OT' },
  { name: 'Các Quan-xét', apiCode: 'JDG', bookNum: 7, chapters: 21, testament: 'OT' },
  { name: 'Ru-tơ', apiCode: 'RUT', bookNum: 8, chapters: 4, testament: 'OT' },
  { name: 'I Sa-mu-ên', apiCode: '1SA', bookNum: 9, chapters: 31, testament: 'OT' },
  { name: 'II Sa-mu-ên', apiCode: '2SA', bookNum: 10, chapters: 24, testament: 'OT' },
  { name: 'I Các Vua', apiCode: '1KI', bookNum: 11, chapters: 22, testament: 'OT' },
  { name: 'II Các Vua', apiCode: '2KI', bookNum: 12, chapters: 25, testament: 'OT' },
  { name: 'I Sử-ký', apiCode: '1CH', bookNum: 13, chapters: 29, testament: 'OT' },
  { name: 'II Sử-ký', apiCode: '2CH', bookNum: 14, chapters: 36, testament: 'OT' },
  { name: 'Ê-xơ-ra', apiCode: 'EZR', bookNum: 15, chapters: 10, testament: 'OT' },
  { name: 'Nê-hê-mi', apiCode: 'NEH', bookNum: 16, chapters: 13, testament: 'OT' },
  { name: 'Ê-xơ-tê', apiCode: 'EST', bookNum: 17, chapters: 10, testament: 'OT' },
  { name: 'Gióp', apiCode: 'JOB', bookNum: 18, chapters: 42, testament: 'OT' },
  { name: 'Thi-thiên', apiCode: 'PSA', bookNum: 19, chapters: 150, testament: 'OT' },
  { name: 'Châm-ngôn', apiCode: 'PRO', bookNum: 20, chapters: 31, testament: 'OT' },
  { name: 'Truyền-đạo', apiCode: 'ECC', bookNum: 21, chapters: 12, testament: 'OT' },
  { name: 'Nhã-ca', apiCode: 'SNG', bookNum: 22, chapters: 8, testament: 'OT' },
  { name: 'Ê-sai', apiCode: 'ISA', bookNum: 23, chapters: 66, testament: 'OT' },
  { name: 'Giê-rê-mi', apiCode: 'JER', bookNum: 24, chapters: 52, testament: 'OT' },
  { name: 'Ca-thương', apiCode: 'LAM', bookNum: 25, chapters: 5, testament: 'OT' },
  { name: 'Ê-xê-chi-ên', apiCode: 'EZK', bookNum: 26, chapters: 48, testament: 'OT' },
  { name: 'Đa-ni-ên', apiCode: 'DAN', bookNum: 27, chapters: 12, testament: 'OT' },
  { name: 'Ô-sê', apiCode: 'HOS', bookNum: 28, chapters: 14, testament: 'OT' },
  { name: 'Giô-ên', apiCode: 'JOL', bookNum: 29, chapters: 3, testament: 'OT' },
  { name: 'A-mốt', apiCode: 'AMO', bookNum: 30, chapters: 9, testament: 'OT' },
  { name: 'Áp-đia', apiCode: 'OBA', bookNum: 31, chapters: 1, testament: 'OT' },
  { name: 'Giô-na', apiCode: 'JON', bookNum: 32, chapters: 4, testament: 'OT' },
  { name: 'Mi-chê', apiCode: 'MIC', bookNum: 33, chapters: 7, testament: 'OT' },
  { name: 'Na-hum', apiCode: 'NAM', bookNum: 34, chapters: 3, testament: 'OT' },
  { name: 'Ha-ba-cúc', apiCode: 'HAB', bookNum: 35, chapters: 3, testament: 'OT' },
  { name: 'Sô-phô-ni', apiCode: 'ZEP', bookNum: 36, chapters: 3, testament: 'OT' },
  { name: 'A-ghê', apiCode: 'HAG', bookNum: 37, chapters: 2, testament: 'OT' },
  { name: 'Xa-cha-ri', apiCode: 'ZEC', bookNum: 38, chapters: 14, testament: 'OT' },
  { name: 'Ma-la-chi', apiCode: 'MAL', bookNum: 39, chapters: 4, testament: 'OT' },
  // New Testament (27 books)
  { name: 'Ma-thi-ơ', apiCode: 'MAT', bookNum: 40, chapters: 28, testament: 'NT' },
  { name: 'Mác', apiCode: 'MRK', bookNum: 41, chapters: 16, testament: 'NT' },
  { name: 'Lu-ca', apiCode: 'LUK', bookNum: 42, chapters: 24, testament: 'NT' },
  { name: 'Giăng', apiCode: 'JHN', bookNum: 43, chapters: 21, testament: 'NT' },
  { name: 'Công vụ', apiCode: 'ACT', bookNum: 44, chapters: 28, testament: 'NT' },
  { name: 'Rô-ma', apiCode: 'ROM', bookNum: 45, chapters: 16, testament: 'NT' },
  { name: 'I Cô-rinh-tô', apiCode: '1CO', bookNum: 46, chapters: 16, testament: 'NT' },
  { name: 'II Cô-rinh-tô', apiCode: '2CO', bookNum: 47, chapters: 13, testament: 'NT' },
  { name: 'Ga-la-ti', apiCode: 'GAL', bookNum: 48, chapters: 6, testament: 'NT' },
  { name: 'Ê-phê-sô', apiCode: 'EPH', bookNum: 49, chapters: 6, testament: 'NT' },
  { name: 'Phi-líp', apiCode: 'PHP', bookNum: 50, chapters: 4, testament: 'NT' },
  { name: 'Cô-lô-se', apiCode: 'COL', bookNum: 51, chapters: 4, testament: 'NT' },
  { name: 'I Tê-sa-lô-ni-ca', apiCode: '1TH', bookNum: 52, chapters: 5, testament: 'NT' },
  { name: 'II Tê-sa-lô-ni-ca', apiCode: '2TH', bookNum: 53, chapters: 3, testament: 'NT' },
  { name: 'I Ti-mô-thê', apiCode: '1TI', bookNum: 54, chapters: 6, testament: 'NT' },
  { name: 'II Ti-mô-thê', apiCode: '2TI', bookNum: 55, chapters: 4, testament: 'NT' },
  { name: 'Tít', apiCode: 'TIT', bookNum: 56, chapters: 3, testament: 'NT' },
  { name: 'Phi-lê-môn', apiCode: 'PHM', bookNum: 57, chapters: 1, testament: 'NT' },
  { name: 'Hê-bơ-rơ', apiCode: 'HEB', bookNum: 58, chapters: 13, testament: 'NT' },
  { name: 'Gia-cơ', apiCode: 'JAS', bookNum: 59, chapters: 5, testament: 'NT' },
  { name: 'I Phi-e-rơ', apiCode: '1PE', bookNum: 60, chapters: 5, testament: 'NT' },
  { name: 'II Phi-e-rơ', apiCode: '2PE', bookNum: 61, chapters: 3, testament: 'NT' },
  { name: 'I Giăng', apiCode: '1JN', bookNum: 62, chapters: 5, testament: 'NT' },
  { name: 'II Giăng', apiCode: '2JN', bookNum: 63, chapters: 1, testament: 'NT' },
  { name: 'III Giăng', apiCode: '3JN', bookNum: 64, chapters: 1, testament: 'NT' },
  { name: 'Giu-đe', apiCode: 'JUD', bookNum: 65, chapters: 1, testament: 'NT' },
  { name: 'Khải-huyền', apiCode: 'REV', bookNum: 66, chapters: 22, testament: 'NT' },
];

export const OT_BOOKS_CATALOG = BIBLE_BOOKS_CATALOG.filter((b) => b.testament === 'OT');
export const NT_ONLY_CATALOG = BIBLE_BOOKS_CATALOG.filter((b) => b.testament === 'NT');
export const NT_BOOKS_CATALOG = BIBLE_BOOKS_CATALOG;

export function getBookMeta(name: string): BibleBookMeta | undefined {
  return BIBLE_BOOKS_CATALOG.find((b) => b.name === name);
}

export interface FetchedVerse {
  verse: number;
  vi: string;
  en: string;
}

export interface PassageSegment {
  id: string;
  book: string;
  apiCode: string;
  chapter: number;
  segmentKey: string;
  label: string;
  verses: FetchedVerse[];
}

export function formatPassageRange(p: PassageRange): string {
  const book = p.book?.trim();
  if (!book || !p.startChapter || p.startChapter < 1) return '';
  const sc = p.startChapter;
  const ec = p.endChapter && p.endChapter >= sc ? p.endChapter : sc;
  const sv = p.startVerse && p.startVerse >= 1 ? p.startVerse : undefined;
  const ev = p.endVerse && p.endVerse >= 1 ? p.endVerse : undefined;

  if (sc === ec) {
    if (sv && ev) return sv === ev ? `${book} ${sc}:${sv}` : `${book} ${sc}:${sv}–${ev}`;
    if (sv) return `${book} ${sc}:${sv}+`;
    if (ev) return `${book} ${sc}:1–${ev}`;
    return `${book} ${sc}`;
  }

  const startPart = sv ? `${sc}:${sv}` : `${sc}`;
  const endPart = ev ? `${ec}:${ev}` : `${ec}`;
  return `${book} ${startPart}–${endPart}`;
}

export function formatPassagesList(passages: PassageRange[]): string {
  return passages.map(formatPassageRange).filter(Boolean).join('; ');
}

function parseLegacyPassageRef(book: string | undefined, ref: string | null | undefined): PassageRange[] {
  const cleanBook = (book ?? '').trim();
  if (!cleanBook || !ref) return [];
  const raw = ref.replace(cleanBook, '').trim();
  // Match "A:b–C:d", "A:b-d", "A–C", or "A"
  const crossCh = raw.match(/^(\d+)(?::(\d+))?\s*[–-]\s*(\d+)(?::(\d+))?$/);
  if (crossCh) {
    const startChapter = Number(crossCh[1]);
    const hasFirstColon = raw.slice(0, raw.search(/[–-]/)).includes(':');
    const hasSecondColon = raw.slice(raw.search(/[–-]/)).includes(':');
    if (hasFirstColon && !hasSecondColon && crossCh[2]) {
      return [
        {
          id: 'p-1',
          book: cleanBook,
          startChapter,
          startVerse: Number(crossCh[2]),
          endVerse: Number(crossCh[3]),
        },
      ];
    }
    return [
      {
        id: 'p-1',
        book: cleanBook,
        startChapter,
        startVerse: crossCh[2] ? Number(crossCh[2]) : undefined,
        endChapter: Number(crossCh[3]),
        endVerse: crossCh[4] ? Number(crossCh[4]) : undefined,
      },
    ];
  }
  const single = raw.match(/^(\d+)(?::(\d+))?/);
  if (!single) return [];
  return [
    {
      id: 'p-1',
      book: cleanBook,
      startChapter: Number(single[1]),
      startVerse: single[2] ? Number(single[2]) : undefined,
    },
  ];
}

export function normalizePassages(lesson: {
  passages?: PassageRange[] | null;
  book?: string;
  passageRef?: string | null;
}): PassageRange[] {
  if (Array.isArray(lesson.passages) && lesson.passages.length > 0) {
    return lesson.passages.filter((p) => p && typeof p.book === 'string' && p.startChapter >= 1);
  }
  return parseLegacyPassageRef(lesson.book, lesson.passageRef);
}

interface HelloAoContentPart {
  type?: string;
  number?: number;
  content?: Array<string | { text?: string; lineBreak?: boolean }>;
}

interface BollsVerseItem {
  verse?: number;
  text?: string;
}

const chapterCache = new Map<string, FetchedVerse[]>();

function cleanEnText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Load one bilingual Bible chapter (Vietnamese 1934 + English NET).
 * Order: in-memory cache -> static S3/CloudFront JSON (/data/bible/*.json) -> live API fallback.
 */
export async function fetchBibleChapter(
  bookName: string,
  chapter: number,
): Promise<FetchedVerse[]> {
  const meta = getBookMeta(bookName);
  if (!meta) throw new Error(`Chưa hỗ trợ mã sách: ${bookName}`);
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > meta.chapters) {
    throw new Error(`Đoạn không hợp lệ cho ${bookName} (1–${meta.chapters}).`);
  }

  const key = `${meta.apiCode.toLowerCase()}-${chapter}`;
  const cached = chapterCache.get(key);
  if (cached) return cached;

  // 1) Try static pre-fetched JSON on S3/CloudFront
  try {
    const staticRes = await fetch(`/data/bible/${key}.json`);
    if (staticRes.ok) {
      const staticData = (await staticRes.json()) as { verses?: FetchedVerse[] };
      if (Array.isArray(staticData.verses) && staticData.verses.length > 0) {
        const normalized = staticData.verses.map((v) => ({
          verse: v.verse,
          vi: v.vi ?? '',
          en: v.en ?? '',
        }));
        if (normalized.some((v) => v.vi) && normalized.some((v) => v.en)) {
          chapterCache.set(key, normalized);
        }
        return normalized;
      }
    }
  } catch {
    // Fall through to live API
  }

  // 2) Live API fallback (vie_1934 from helloao.org + NET from bolls.life)
  const viUrl = `https://bible.helloao.org/api/vie_1934/${meta.apiCode}/${chapter}.json`;
  const enUrl = `https://bolls.life/get-text/NET/${meta.bookNum}/${chapter}/`;

  const [viResult, enResult] = await Promise.allSettled([
    fetch(viUrl).then(async (r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return (await r.json()) as { chapter?: { content?: HelloAoContentPart[] } };
    }),
    fetch(enUrl).then(async (r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return (await r.json()) as BollsVerseItem[];
    }),
  ]);

  const viMap = new Map<number, string>();
  if (viResult.status === 'fulfilled') {
    for (const part of viResult.value.chapter?.content ?? []) {
      if (part.type !== 'verse' || typeof part.number !== 'number') continue;
      const text = (part.content ?? [])
        .map((chunk) => (typeof chunk === 'string' ? chunk : (chunk.text ?? '')))
        .join(' ')
        .replace(/\s+/g, ' ')
        .replace(/\bAáy\b/g, 'Ấy')
        .trim();
      if (text) viMap.set(part.number, text);
    }
  }

  const enMap = new Map<number, string>();
  if (enResult.status === 'fulfilled' && Array.isArray(enResult.value)) {
    for (const item of enResult.value) {
      if (typeof item.verse !== 'number' || !item.text) continue;
      const text = cleanEnText(item.text);
      if (text) enMap.set(item.verse, text);
    }
  }

  const verseNums = Array.from(new Set([...viMap.keys(), ...enMap.keys()])).sort((a, b) => a - b);
  if (verseNums.length === 0) {
    throw new Error(`Không tải được ${bookName} ${chapter}.`);
  }

  const verses: FetchedVerse[] = verseNums.map((v) => ({
    verse: v,
    vi: viMap.get(v) ?? '',
    en: enMap.get(v) ?? '',
  }));
  if (viMap.size > 0 && enMap.size > 0) {
    chapterCache.set(key, verses);
  }
  return verses;
}

/**
 * Fetch and slice up to 6 passage ranges (each up to 5 consecutive chapters)
 * into ordered per-chapter bilingual segments with collision-free highlight keys.
 */
export async function fetchPassageSegments(passages: PassageRange[]): Promise<PassageSegment[]> {
  const safePassages = passages
    .filter((p) => p && getBookMeta(p.book) && p.startChapter >= 1)
    .slice(0, 6);

  const tasks: Array<{
    p: PassageRange;
    meta: BibleBookMeta;
    ch: number;
    isFirst: boolean;
    isLast: boolean;
  }> = [];

  for (const p of safePassages) {
    const meta = getBookMeta(p.book)!;
    const sc = Math.min(Math.max(1, Math.floor(p.startChapter)), meta.chapters);
    const rawEc = p.endChapter && p.endChapter >= sc ? Math.floor(p.endChapter) : sc;
    const ec = Math.min(rawEc, meta.chapters, sc + 4);
    for (let ch = sc; ch <= ec; ch++) {
      tasks.push({ p, meta, ch, isFirst: ch === sc, isLast: ch === ec });
    }
  }

  const fetched = await Promise.all(
    tasks.map(async (t) => {
      const allVerses = await fetchBibleChapter(t.p.book, t.ch);
      const minV = t.isFirst && t.p.startVerse && t.p.startVerse >= 1 ? Math.floor(t.p.startVerse) : 1;
      const maxV = t.isLast && t.p.endVerse && t.p.endVerse >= 1 ? Math.floor(t.p.endVerse) : Infinity;
      const verses = allVerses.filter((v) => v.verse >= minV && v.verse <= maxV);
      const label =
        minV > 1 && Number.isFinite(maxV)
          ? minV === maxV
            ? `${t.p.book} ${t.ch}:${minV}`
            : `${t.p.book} ${t.ch}:${minV}–${maxV}`
          : minV > 1
            ? `${t.p.book} ${t.ch}:${minV}+`
            : Number.isFinite(maxV)
              ? `${t.p.book} ${t.ch}:1–${maxV}`
              : `${t.p.book} ${t.ch}`;
      const segmentKey = `${t.meta.apiCode.toLowerCase()}-${t.ch}`;
      return {
        id: `${t.p.id}-${segmentKey}`,
        book: t.p.book,
        apiCode: t.meta.apiCode,
        chapter: t.ch,
        segmentKey,
        label,
        verses,
      };
    }),
  );

  return fetched.filter((seg) => seg.verses.length > 0);
}

/**
 * Compatibility wrapper for callers expecting Vietnamese verses (now backed by cached bilingual JSON).
 */
export async function fetchBibleChapterVi(
  bookName: string,
  chapter: number,
): Promise<FetchedVerse[]> {
  return fetchBibleChapter(bookName, chapter);
}
