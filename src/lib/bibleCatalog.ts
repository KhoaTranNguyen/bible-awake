export interface NtBookMeta {
  name: string;
  apiCode: string;
  chapters: number;
}

export const NT_BOOKS_CATALOG: NtBookMeta[] = [
  { name: 'Ma-thi-ơ', apiCode: 'MAT', chapters: 28 },
  { name: 'Mác', apiCode: 'MRK', chapters: 16 },
  { name: 'Lu-ca', apiCode: 'LUK', chapters: 24 },
  { name: 'Giăng', apiCode: 'JHN', chapters: 21 },
  { name: 'Công vụ', apiCode: 'ACT', chapters: 28 },
  { name: 'Rô-ma', apiCode: 'ROM', chapters: 16 },
  { name: 'I Cô-rinh-tô', apiCode: '1CO', chapters: 16 },
  { name: 'II Cô-rinh-tô', apiCode: '2CO', chapters: 13 },
  { name: 'Ga-la-ti', apiCode: 'GAL', chapters: 6 },
  { name: 'Ê-phê-sô', apiCode: 'EPH', chapters: 6 },
  { name: 'Phi-líp', apiCode: 'PHP', chapters: 4 },
  { name: 'Cô-lô-se', apiCode: 'COL', chapters: 4 },
  { name: 'I Tê-sa-lô-ni-ca', apiCode: '1TH', chapters: 5 },
  { name: 'II Tê-sa-lô-ni-ca', apiCode: '2TH', chapters: 3 },
  { name: 'I Ti-mô-thê', apiCode: '1TI', chapters: 6 },
  { name: 'II Ti-mô-thê', apiCode: '2TI', chapters: 4 },
  { name: 'Tít', apiCode: 'TIT', chapters: 3 },
  { name: 'Phi-lê-môn', apiCode: 'PHM', chapters: 1 },
  { name: 'Hê-bơ-rơ', apiCode: 'HEB', chapters: 13 },
  { name: 'Gia-cơ', apiCode: 'JAS', chapters: 5 },
  { name: 'I Phi-e-rơ', apiCode: '1PE', chapters: 5 },
  { name: 'II Phi-e-rơ', apiCode: '2PE', chapters: 3 },
  { name: 'I Giăng', apiCode: '1JN', chapters: 5 },
  { name: 'II Giăng', apiCode: '2JN', chapters: 1 },
  { name: 'III Giăng', apiCode: '3JN', chapters: 1 },
  { name: 'Giu-đe', apiCode: 'JUD', chapters: 1 },
  { name: 'Khải-huyền', apiCode: 'REV', chapters: 22 },
];

export function getBookMeta(name: string): NtBookMeta | undefined {
  return NT_BOOKS_CATALOG.find((b) => b.name === name);
}

export interface FetchedVerse {
  verse: number;
  vi: string;
}

interface HelloAoContentPart {
  type?: string;
  number?: number;
  content?: Array<string | { text?: string; lineBreak?: boolean }>;
}

/**
 * Fetch one Vietnamese (1934) Bible chapter live from bible.helloao.org.
 */
export async function fetchBibleChapterVi(
  bookName: string,
  chapter: number,
): Promise<FetchedVerse[]> {
  const meta = getBookMeta(bookName);
  if (!meta) throw new Error(`Chưa hỗ trợ mã sách: ${bookName}`);
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > meta.chapters) {
    throw new Error(`Đoạn không hợp lệ cho ${bookName} (1–${meta.chapters}).`);
  }

  const url = `https://bible.helloao.org/api/vie_1934/${meta.apiCode}/${chapter}.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Không tải được ${bookName} ${chapter} (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as {
    chapter?: { content?: HelloAoContentPart[] };
  };
  const items = data.chapter?.content ?? [];
  const verses: FetchedVerse[] = [];

  for (const part of items) {
    if (part.type !== 'verse' || typeof part.number !== 'number') continue;
    const text = (part.content ?? [])
      .map((chunk) => (typeof chunk === 'string' ? chunk : (chunk.text ?? '')))
      .join(' ')
      .replace(/\s+/g, ' ')
      .replace(/\bAáy\b/g, 'Ấy')
      .trim();
    if (text) {
      verses.push({ verse: part.number, vi: text });
    }
  }

  if (verses.length === 0) {
    throw new Error(`Không tìm thấy nội dung câu cho ${bookName} ${chapter}.`);
  }
  return verses;
}
