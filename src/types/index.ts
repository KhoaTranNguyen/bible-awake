export type ThemeMode = 'light' | 'sepia' | 'dark';
export type TranslationMode = 'vi' | 'en' | 'parallel';
export type SubtitleMode = 'vi' | 'en' | 'bilingual';

export type OutfitId = 'sage' | 'bronze' | 'indigo' | 'linen';

export interface BibleVerse {
  verse: number;
  vi: string;
  en: string;
}

export interface BibleChapter {
  id: string; // e.g. 'john-3'
  book: string; // e.g. 'Giăng'
  chapter: number;
  title: string;
  verses: BibleVerse[];
}

export interface VerseCitation {
  id: string;
  chapterId: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface StudyQuestion {
  id: string;
  chapterId: string;
  refLabel: string; // e.g. '3:16'
  linkedVerses: number[];
  prompt: string;
}

export interface StudyAnswer {
  text: string;
  citations: VerseCitation[];
  updatedAt: number;
}

export interface RoadmapLesson {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  type: 'study' | 'video';
  chapterId?: string;
  videoId?: string;
  route: string;
  quip: string;
}

export interface SubtitleWord {
  text: string;
  start: number;
  end: number;
}

export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  vi: string;
  en?: string;
  wordsVi?: SubtitleWord[];
  wordsEn?: SubtitleWord[];
}

export interface VideoLesson {
  id: string;
  youtubeId: string;
  title: string;
  reference: string;
  durationSec: number;
  cues: SubtitleCue[];
}

export interface UserProfile {
  characterName: string;
  displayName: string;
  bio: string;
  email: string;
  outfit: OutfitId;
}

export interface ActivityDay {
  date: string; // YYYY-MM-DD
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
}
