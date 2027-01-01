import type { SubtitleCue, SubtitleWord } from '../types';

/** Format a number of seconds as mm:ss, or hh:mm:ss for longer durations. */
export function formatTimestamp(seconds: number): string {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const totalHours = Math.floor(safeSeconds / 3600);
  const totalMinutes = Math.floor(safeSeconds / 60);
  const remainingMinutes = totalHours > 0 ? totalMinutes % 60 : totalMinutes;
  const remainingSeconds = safeSeconds % 60;

  if (totalHours > 0) {
    return `${String(totalHours).padStart(2, '0')}:${String(remainingMinutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
  }

  return `${String(remainingMinutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}

/** Return the 11-character video ID from a supported YouTube URL or raw ID. */
export function extractYouTubeId(input: string): string | null {
  const value = input.trim();
  const idPattern = /^[A-Za-z0-9_-]{11}$/;

  if (idPattern.test(value)) {
    return value;
  }

  let url: URL;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }

  const hostname = url.hostname.toLowerCase();
  let candidate: string | null = null;

  if (hostname === 'youtu.be') {
    candidate = url.pathname.split('/').filter(Boolean)[0] ?? null;
  } else if (hostname === 'youtube.com' || hostname.endsWith('.youtube.com')) {
    if (url.pathname === '/watch') {
      candidate = url.searchParams.get('v');
    } else {
      const segments = url.pathname.split('/').filter(Boolean);
      if ((segments[0] === 'embed' || segments[0] === 'shorts') && segments.length > 1) {
        candidate = segments[1];
      }
    }
  }

  return candidate && idPattern.test(candidate) ? candidate : null;
}

/** Split a line into words and distribute its duration in proportion to word length. */
export function interpolateWords(text: string, start: number, end: number): SubtitleWord[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }

  const safeStart = Number.isFinite(start) ? start : 0;
  const safeEnd = Number.isFinite(end) ? end : safeStart;
  const duration = Math.max(0, safeEnd - safeStart);
  const totalWeight = words.reduce((sum, word) => sum + Array.from(word).length, 0);
  let elapsedWeight = 0;

  return words.map((word, index) => {
    const wordStart = safeStart + (duration * elapsedWeight) / totalWeight;
    elapsedWeight += Array.from(word).length;
    const wordEnd = index === words.length - 1
      ? safeStart + duration
      : safeStart + (duration * elapsedWeight) / totalWeight;

    return { text: word, start: wordStart, end: wordEnd };
  });
}

function parseTimestamp(value: string): number | null {
  const normalized = value.replace(',', '.');
  const parts = normalized.split(':');
  if (parts.length !== 2 && parts.length !== 3) {
    return null;
  }

  const lastPart = parts[parts.length - 1];
  if (lastPart === undefined) {
    return null;
  }

  const seconds = Number(lastPart);
  const minutes = Number(parts[parts.length - 2]);
  const hours = parts.length === 3 ? Number(parts[0]) : 0;
  if (![hours, minutes, seconds].every(Number.isFinite)) {
    return null;
  }

  return hours * 3600 + minutes * 60 + seconds;
}

const TIMING_LINE = /^\s*(\d{1,}:\d{2}:\d{2}(?:[.,]\d+)?|\d{1,2}:\d{2}(?:[.,]\d+)?)\s*-->\s*(\d{1,}:\d{2}:\d{2}(?:[.,]\d+)?|\d{1,2}:\d{2}(?:[.,]\d+)?)(?:\s+.*)?\s*$/;

/** Parse SRT or WebVTT cues into Vietnamese subtitle cues. */
export function parseSrtOrVtt(raw: string): SubtitleCue[] {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  let lineIndex = 0;

  if (/^\uFEFF?WEBVTT(?:\s|$)/i.test(lines[0]?.trim() ?? '')) {
    lineIndex = 1;
    while (
      lineIndex < lines.length &&
      lines[lineIndex]?.trim() !== '' &&
      !TIMING_LINE.test(lines[lineIndex] ?? '') &&
      !TIMING_LINE.test(lines[lineIndex + 1] ?? '')
    ) {
      lineIndex += 1;
    }
  }

  const cues: SubtitleCue[] = [];
  const usedIds = new Set<string>();
  while (lineIndex < lines.length) {
    while (lineIndex < lines.length && lines[lineIndex]?.trim() === '') {
      lineIndex += 1;
    }
    if (lineIndex >= lines.length) {
      break;
    }

    let id: string | undefined;
    let timingLine = lines[lineIndex] ?? '';
    let timingMatch = TIMING_LINE.exec(timingLine);
    if (!timingMatch) {
      id = timingLine.trim();
      lineIndex += 1;
      timingLine = lines[lineIndex] ?? '';
      timingMatch = TIMING_LINE.exec(timingLine);
    }

    if (!timingMatch) {
      while (lineIndex < lines.length && lines[lineIndex]?.trim() !== '') {
        lineIndex += 1;
      }
      continue;
    }

    const start = parseTimestamp(timingMatch[1] ?? '');
    const end = parseTimestamp(timingMatch[2] ?? '');
    lineIndex += 1;
    const bodyLines: string[] = [];
    while (lineIndex < lines.length && lines[lineIndex]?.trim() !== '') {
      bodyLines.push(lines[lineIndex] ?? '');
      lineIndex += 1;
    }

    if (start === null || end === null) {
      continue;
    }

    const vi = bodyLines
      .join(' ')
      .replace(/<br\s*\/?\s*>/gi, ' ')
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (vi.length === 0) {
      continue;
    }

    const baseId = id && id.length > 0 ? id : String(cues.length + 1);
    let uniqueId = baseId;
    let suffix = 2;
    while (usedIds.has(uniqueId)) {
      uniqueId = `${baseId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(uniqueId);

    cues.push({
      id: uniqueId,
      start,
      end,
      vi,
      wordsVi: interpolateWords(vi, start, end),
    });
  }

  return cues;
}
