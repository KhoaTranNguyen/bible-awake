export type ThemeMode = 'light' | 'dark';
export type TranslationMode = 'vi' | 'en' | 'parallel';
export type SubtitleMode = 'vi' | 'en' | 'bilingual';

export type OutfitId = 'sage' | 'bronze' | 'indigo' | 'linen';

export type QuestionKind = 'choice' | 'multi' | 'cloze' | 'reflection';

export type EndingCardKind = 'funfact' | 'crossref' | 'aftercredit';

export interface EndingCard {
  id: string;
  kind: EndingCardKind;
  title: string;
  body: string;
  verseRef?: string;
  verseText?: string;
}

export interface QuestionOption {
  id: string;
  label: string;
  isCorrect?: boolean;
}

export interface BibleVerse {
  verse: number;
  vi: string;
  en: string;
}

export interface BibleChapter {
  id: string; // e.g. 'rom-10'
  book: string; // e.g. 'Rô-ma'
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

export type QuestionSection = 'observation' | 'reflection' | 'application';

export interface BaseQuestion {
  id: string;
  kind: QuestionKind;
  section?: QuestionSection;
  optional?: boolean;
  tag: string; // e.g. 'Quan sát · Tương phản'
  refLabel: string;
  prompt: string;
  placeholder?: string;
  options?: QuestionOption[];
  insight?: string;
  clozeTemplate?: string; // Uses {{0}}, {{1}} placeholders
  clozeBlanks?: string[];
  clozeBank?: string[];
  timestampSec?: number;
  sermonQuote?: string;
  verseRef?: string;
}

export interface StudyQuestion extends BaseQuestion {
  chapterId: string;
  linkedVerses: number[];
}

export interface VideoQuestion extends BaseQuestion {
  videoId: string;
  timestampSec?: number;
}

export interface StudyAnswer {
  text: string;
  citations: VerseCitation[];
  selectedOptionIds?: string[];
  clozeFilled?: (string | null)[];
  updatedAt: number;
}

export interface RoadmapLesson {
  id: string;
  index: number;
  title: string; // Chủ đề: Địa Vị Mới
  subtitle: string; // Nguyên tắc: Rô-ma · Đoạn 10
  chapterId: string;
  videoId: string;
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
  chapterId: string;
  durationSec: number;
  cues: SubtitleCue[];
}

export type YouthGroupId = 'A' | 'B' | 'C' | 'D' | '';

export interface UserProfile {
  characterName: string;
  displayName: string;
  lastName?: string;
  firstName?: string;
  birthday?: string; // YYYY-MM-DD
  youthGroup?: YouthGroupId;
  onboardingCompleted?: boolean;
  bio: string;
  email: string;
  outfit: OutfitId;
}

export interface ActivityDay {
  date: string; // YYYY-MM-DD
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface SubmissionSnapshot {
  kind: 'study' | 'video';
  targetId: string;
  lessonId?: string;
  submittedAt: number;
  questions: BaseQuestion[];
  answers: Record<string, StudyAnswer>;
  summary: {
    gradedCount: number;
    correctCount: number;
    reflectionCount: number;
    maxPoints?: number;
    bonusMaxPoints?: number;
    autoScore?: number;
    bonusEarned?: number;
    pendingManualPoints?: number;
  };
  review?: {
    status: 'pending' | 'reviewed';
    reviewedBy?: string;
    reviewedAt?: number;
    comment?: string;
    questionFeedback?: Record<string, string>;
  };
}

export interface PassageRange {
  id: string;
  book: string;
  startChapter: number;
  startVerse?: number;
  endChapter?: number;
  endVerse?: number;
}
