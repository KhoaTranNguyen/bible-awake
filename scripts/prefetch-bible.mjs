import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/data/bible');
const FORCE = process.argv.includes('--force');
const CONCURRENCY = 5;
const MAX_RETRIES = 4;

const ALL_BOOKS = [
  // Old Testament (39 books)
  { name: 'Sáng-thế Ký', apiCode: 'GEN', bookNum: 1, chapters: 50 },
  { name: 'Xuất Ê-díp-tô Ký', apiCode: 'EXO', bookNum: 2, chapters: 40 },
  { name: 'Lê-vi Ký', apiCode: 'LEV', bookNum: 3, chapters: 27 },
  { name: 'Dân-số Ký', apiCode: 'NUM', bookNum: 4, chapters: 36 },
  { name: 'Phục-truyền Luật-lệ Ký', apiCode: 'DEU', bookNum: 5, chapters: 34 },
  { name: 'Giô-suê', apiCode: 'JOS', bookNum: 6, chapters: 24 },
  { name: 'Các Quan-xét', apiCode: 'JDG', bookNum: 7, chapters: 21 },
  { name: 'Ru-tơ', apiCode: 'RUT', bookNum: 8, chapters: 4 },
  { name: 'I Sa-mu-ên', apiCode: '1SA', bookNum: 9, chapters: 31 },
  { name: 'II Sa-mu-ên', apiCode: '2SA', bookNum: 10, chapters: 24 },
  { name: 'I Các Vua', apiCode: '1KI', bookNum: 11, chapters: 22 },
  { name: 'II Các Vua', apiCode: '2KI', bookNum: 12, chapters: 25 },
  { name: 'I Sử-ký', apiCode: '1CH', bookNum: 13, chapters: 29 },
  { name: 'II Sử-ký', apiCode: '2CH', bookNum: 14, chapters: 36 },
  { name: 'Ê-xơ-ra', apiCode: 'EZR', bookNum: 15, chapters: 10 },
  { name: 'Nê-hê-mi', apiCode: 'NEH', bookNum: 16, chapters: 13 },
  { name: 'Ê-xơ-tê', apiCode: 'EST', bookNum: 17, chapters: 10 },
  { name: 'Gióp', apiCode: 'JOB', bookNum: 18, chapters: 42 },
  { name: 'Thi-thiên', apiCode: 'PSA', bookNum: 19, chapters: 150 },
  { name: 'Châm-ngôn', apiCode: 'PRO', bookNum: 20, chapters: 31 },
  { name: 'Truyền-đạo', apiCode: 'ECC', bookNum: 21, chapters: 12 },
  { name: 'Nhã-ca', apiCode: 'SNG', bookNum: 22, chapters: 8 },
  { name: 'Ê-sai', apiCode: 'ISA', bookNum: 23, chapters: 66 },
  { name: 'Giê-rê-mi', apiCode: 'JER', bookNum: 24, chapters: 52 },
  { name: 'Ca-thương', apiCode: 'LAM', bookNum: 25, chapters: 5 },
  { name: 'Ê-xê-chi-ên', apiCode: 'EZK', bookNum: 26, chapters: 48 },
  { name: 'Đa-ni-ên', apiCode: 'DAN', bookNum: 27, chapters: 12 },
  { name: 'Ô-sê', apiCode: 'HOS', bookNum: 28, chapters: 14 },
  { name: 'Giô-ên', apiCode: 'JOL', bookNum: 29, chapters: 3 },
  { name: 'A-mốt', apiCode: 'AMO', bookNum: 30, chapters: 9 },
  { name: 'Áp-đia', apiCode: 'OBA', bookNum: 31, chapters: 1 },
  { name: 'Giô-na', apiCode: 'JON', bookNum: 32, chapters: 4 },
  { name: 'Mi-chê', apiCode: 'MIC', bookNum: 33, chapters: 7 },
  { name: 'Na-hum', apiCode: 'NAM', bookNum: 34, chapters: 3 },
  { name: 'Ha-ba-cúc', apiCode: 'HAB', bookNum: 35, chapters: 3 },
  { name: 'Sô-phô-ni', apiCode: 'ZEP', bookNum: 36, chapters: 3 },
  { name: 'A-ghê', apiCode: 'HAG', bookNum: 37, chapters: 2 },
  { name: 'Xa-cha-ri', apiCode: 'ZEC', bookNum: 38, chapters: 14 },
  { name: 'Ma-la-chi', apiCode: 'MAL', bookNum: 39, chapters: 4 },
  // New Testament (27 books)
  { name: 'Ma-thi-ơ', apiCode: 'MAT', bookNum: 40, chapters: 28 },
  { name: 'Mác', apiCode: 'MRK', bookNum: 41, chapters: 16 },
  { name: 'Lu-ca', apiCode: 'LUK', bookNum: 42, chapters: 24 },
  { name: 'Giăng', apiCode: 'JHN', bookNum: 43, chapters: 21 },
  { name: 'Công vụ', apiCode: 'ACT', bookNum: 44, chapters: 28 },
  { name: 'Rô-ma', apiCode: 'ROM', bookNum: 45, chapters: 16 },
  { name: 'I Cô-rinh-tô', apiCode: '1CO', bookNum: 46, chapters: 16 },
  { name: 'II Cô-rinh-tô', apiCode: '2CO', bookNum: 47, chapters: 13 },
  { name: 'Ga-la-ti', apiCode: 'GAL', bookNum: 48, chapters: 6 },
  { name: 'Ê-phê-sô', apiCode: 'EPH', bookNum: 49, chapters: 6 },
  { name: 'Phi-líp', apiCode: 'PHP', bookNum: 50, chapters: 4 },
  { name: 'Cô-lô-se', apiCode: 'COL', bookNum: 51, chapters: 4 },
  { name: 'I Tê-sa-lô-ni-ca', apiCode: '1TH', bookNum: 52, chapters: 5 },
  { name: 'II Tê-sa-lô-ni-ca', apiCode: '2TH', bookNum: 53, chapters: 3 },
  { name: 'I Ti-mô-thê', apiCode: '1TI', bookNum: 54, chapters: 6 },
  { name: 'II Ti-mô-thê', apiCode: '2TI', bookNum: 55, chapters: 4 },
  { name: 'Tít', apiCode: 'TIT', bookNum: 56, chapters: 3 },
  { name: 'Phi-lê-môn', apiCode: 'PHM', bookNum: 57, chapters: 1 },
  { name: 'Hê-bơ-rơ', apiCode: 'HEB', bookNum: 58, chapters: 13 },
  { name: 'Gia-cơ', apiCode: 'JAS', bookNum: 59, chapters: 5 },
  { name: 'I Phi-e-rơ', apiCode: '1PE', bookNum: 60, chapters: 5 },
  { name: 'II Phi-e-rơ', apiCode: '2PE', bookNum: 61, chapters: 3 },
  { name: 'I Giăng', apiCode: '1JN', bookNum: 62, chapters: 5 },
  { name: 'II Giăng', apiCode: '2JN', bookNum: 63, chapters: 1 },
  { name: 'III Giăng', apiCode: '3JN', bookNum: 64, chapters: 1 },
  { name: 'Giu-đe', apiCode: 'JUD', bookNum: 65, chapters: 1 },
  { name: 'Khải-huyền', apiCode: 'REV', bookNum: 66, chapters: 22 },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function cleanEnText(raw) {
  return String(raw ?? '')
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

async function fetchJsonWithRetry(url) {
  let lastErr;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status} for ${url}`);
        err.status = res.status;
        throw err;
      }
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt < MAX_RETRIES) {
        const delay = err?.status === 429 ? 2500 * attempt : 600 * attempt;
        await sleep(delay);
      }
    }
  }
  throw lastErr;
}

async function fetchChapter(book, chapter) {
  const id = `${book.apiCode.toLowerCase()}-${chapter}`;
  const filePath = path.join(OUT_DIR, `${id}.json`);

  if (!FORCE) {
    try {
      const existing = JSON.parse(await fs.readFile(filePath, 'utf-8'));
      if (
        Array.isArray(existing.verses) &&
        existing.verses.length > 0 &&
        existing.verses.every((v) => v.vi) &&
        existing.verses.some((v) => v.en)
      ) {
        return { id, status: 'skipped', bytes: (await fs.stat(filePath)).size };
      }
    } catch {
      // fetch fresh
    }
  }

  const viUrl = `https://bible.helloao.org/api/vie_1934/${book.apiCode}/${chapter}.json`;
  const enUrl = `https://bolls.life/get-text/NET/${book.bookNum}/${chapter}/`;

  const [viData, enData] = await Promise.all([
    fetchJsonWithRetry(viUrl),
    fetchJsonWithRetry(enUrl),
  ]);

  const viMap = new Map();
  for (const part of viData?.chapter?.content ?? []) {
    if (part.type !== 'verse' || typeof part.number !== 'number') continue;
    const text = (part.content ?? [])
      .map((chunk) => (typeof chunk === 'string' ? chunk : (chunk.text ?? '')))
      .join(' ')
      .replace(/\s+/g, ' ')
      .replace(/\bAáy\b/g, 'Ấy')
      .trim();
    if (text) viMap.set(part.number, text);
  }

  const enMap = new Map();
  for (const item of Array.isArray(enData) ? enData : []) {
    if (typeof item.verse !== 'number') continue;
    const text = cleanEnText(item.text);
    if (text) enMap.set(item.verse, text);
  }

  const verseNums = Array.from(new Set([...viMap.keys(), ...enMap.keys()])).sort((a, b) => a - b);
  if (verseNums.length === 0) {
    throw new Error(`No verses found for ${book.name} ${chapter}`);
  }

  const payload = {
    id,
    book: book.name,
    chapter,
    translationVi: 'vie_1934',
    translationEn: 'NET',
    verses: verseNums.map((v) => ({
      verse: v,
      vi: viMap.get(v) ?? '',
      en: enMap.get(v) ?? '',
    })),
  };

  const raw = JSON.stringify(payload);
  await fs.writeFile(filePath, raw, 'utf-8');
  return { id, status: 'fetched', bytes: Buffer.byteLength(raw, 'utf-8') };
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const tasks = [];
  for (const book of ALL_BOOKS) {
    for (let ch = 1; ch <= book.chapters; ch++) {
      tasks.push({ book, chapter: ch });
    }
  }

  console.log(`Prefetching ${tasks.length} Bible chapters (66 books, vie_1934 + NET) into ${OUT_DIR}...`);
  let fetched = 0;
  let skipped = 0;
  let totalBytes = 0;
  const failures = [];

  for (let i = 0; i < tasks.length; i += CONCURRENCY) {
    const batch = tasks.slice(i, i + CONCURRENCY);
    const results = await Promise.allSettled(
      batch.map(({ book, chapter }) => fetchChapter(book, chapter)),
    );
    for (let j = 0; j < results.length; j++) {
      const r = results[j];
      const { book, chapter } = batch[j];
      if (r.status === 'fulfilled') {
        totalBytes += r.value.bytes;
        if (r.value.status === 'fetched') fetched++;
        else skipped++;
      } else {
        failures.push({ ref: `${book.apiCode} ${chapter}`, err: String(r.reason) });
      }
    }
    const done = Math.min(i + CONCURRENCY, tasks.length);
    if (done % 50 === 0 || done === tasks.length) {
      console.log(`Progress: ${done}/${tasks.length} (fetched: ${fetched}, skipped: ${skipped}, failed: ${failures.length})`);
    }
  }

  const sizeMb = (totalBytes / (1024 * 1024)).toFixed(2);
  console.log(`Done. Fetched: ${fetched}, Skipped: ${skipped}, Total size: ${sizeMb} MB`);

  if (failures.length > 0) {
    console.error(`Failed (${failures.length}):`, failures);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
