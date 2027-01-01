import type { BibleChapter } from '../types';

function normalizeBookName(value: string): string {
  return value
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Find a verse reference in the supplied chapters, using the active book as context. */
export function findVerseByMention(
  query: string,
  chapters: BibleChapter[],
  activeChapterId: string,
): { chapter: BibleChapter; verse: number; text: string } | null {
  const value = query.trim().replace(/^@/, '').trim();
  const referenceMatch = /^(?:(.+?)\s+)?(\d+):(\d+)$/.exec(value);

  if (!referenceMatch) {
    const verseMatch = /^(?:@)?(\d+)$/.exec(query.trim());
    const activeChapter = chapters.find((chapter) => chapter.id === activeChapterId);
    const verseNumber = Number(verseMatch?.[1]);
    const verse = activeChapter?.verses.find((item) => item.verse === verseNumber);
    return verseMatch && activeChapter && verse
      ? { chapter: activeChapter, verse: verse.verse, text: verse.vi }
      : null;
  }

  const bookName = referenceMatch[1]?.trim();
  const chapterNumber = Number(referenceMatch[2]);
  const verseNumber = Number(referenceMatch[3]);
  const activeChapter = chapters.find((chapter) => chapter.id === activeChapterId);
  let candidates = chapters.filter((chapter) => chapter.chapter === chapterNumber);

  if (bookName) {
    const normalizedBook = normalizeBookName(bookName);
    candidates = candidates.filter((chapter) => normalizeBookName(chapter.book) === normalizedBook);
  } else if (activeChapter) {
    const activeBook = normalizeBookName(activeChapter.book);
    candidates = candidates.filter((chapter) => normalizeBookName(chapter.book) === activeBook);
  }

  for (const chapter of candidates) {
    const verse = chapter.verses.find((item) => item.verse === verseNumber);
    if (verse) {
      return { chapter, verse: verse.verse, text: verse.vi };
    }
  }

  return null;
}

/** Extract a trailing @ reference token immediately before the cursor. */
export function extractMentionToken(
  text: string,
  cursorIndex: number,
): { token: string; start: number; end: number } | null {
  if (!Number.isInteger(cursorIndex) || cursorIndex < 0 || cursorIndex > text.length) {
    return null;
  }

  const prefix = text.slice(0, cursorIndex);
  const mentionStart = prefix.lastIndexOf('@');
  if (mentionStart < 0) {
    return null;
  }

  const precedingCharacter = prefix[mentionStart - 1];
  if (precedingCharacter && !/[\s([{"'“‘]/u.test(precedingCharacter)) {
    return null;
  }

  const token = prefix.slice(mentionStart);
  if (!/^@[\p{L}\p{M}\d: .'-]*$/u.test(token)) {
    return null;
  }

  return { token, start: mentionStart, end: cursorIndex };
}

/** Format a book, chapter, and verse as a readable citation label. */
export function formatCitationLabel(book: string, chapter: number, verse: number): string {
  return `${book.trim()} ${chapter}:${verse}`;
}
