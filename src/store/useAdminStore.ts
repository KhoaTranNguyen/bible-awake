import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  CURRICULUM_LESSONS,
  type CurriculumOwner,
  type LessonContentStatus,
  type LessonTemplate,
} from '../data/curriculumTemplate';
import type { QuestionKind, QuestionOption } from '../types';

export interface EditableQuestionDraft {
  id: string;
  kind: QuestionKind;
  tag: string;
  refLabel: string;
  prompt: string;
  insight: string;
  options: QuestionOption[];
}

export interface LessonDraftOverride {
  topic?: string;
  book?: string;
  principleCode?: string;
  owner?: CurriculumOwner;
  unlockDate?: string; // YYYY-MM-DD
  status?: LessonContentStatus;
  passageRef?: string | null;
  chapterId?: string | null;
  youtubeId?: string | null;
  youtubeUrl?: string | null;
  vttPath?: string | null;
  subtitleSource?: 'manual' | 'auto' | 'none';
  videoTitle?: string;
  videoDurationSec?: number;
  studyQuestions?: EditableQuestionDraft[];
  videoQuestions?: EditableQuestionDraft[];
  updatedAt?: number;
}

export interface MergedAdminLesson extends LessonTemplate {
  subtitleSource?: 'manual' | 'auto' | 'none';
  videoTitle?: string;
  videoDurationSec?: number;
  studyQuestions: EditableQuestionDraft[];
  videoQuestions: EditableQuestionDraft[];
  hasOverride: boolean;
}

function formatDmy(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function buildDefaultQuestions(lesson: LessonTemplate): {
  studyQuestions: EditableQuestionDraft[];
  videoQuestions: EditableQuestionDraft[];
} {
  return {
    studyQuestions: lesson.studyQuestionSlots.map((slot) => ({
      id: `${lesson.id}-sq-${slot.order}`,
      kind: slot.kind,
      tag: slot.tag,
      refLabel: lesson.passageRef ?? `${lesson.book} · ${lesson.principleCode}`,
      prompt: '',
      insight: '',
      options:
        slot.kind === 'choice' || slot.kind === 'multi'
          ? [
              { id: 'a', label: '', isCorrect: true },
              { id: 'b', label: '', isCorrect: false },
            ]
          : [],
    })),
    videoQuestions: lesson.videoQuestionSlots.map((slot) => ({
      id: `${lesson.id}-vq-${slot.order}`,
      kind: slot.kind,
      tag: slot.tag,
      refLabel: `Video · ${slot.order}`,
      prompt: '',
      insight: '',
      options:
        slot.kind === 'choice' || slot.kind === 'multi'
          ? [
              { id: 'a', label: '', isCorrect: true },
              { id: 'b', label: '', isCorrect: false },
            ]
          : [],
    })),
  };
}

export function mergeLessonWithOverride(
  lesson: LessonTemplate,
  override?: LessonDraftOverride,
): MergedAdminLesson {
  const defaults = buildDefaultQuestions(lesson);
  const unlockDate = override?.unlockDate ?? lesson.unlockDate;

  return {
    ...lesson,
    topic: override?.topic ?? lesson.topic,
    book: override?.book ?? lesson.book,
    principleCode: override?.principleCode ?? lesson.principleCode,
    owner: override?.owner ?? lesson.owner,
    unlockDate,
    unlockDateDisplay: formatDmy(unlockDate),
    status: override?.status ?? lesson.status,
    passageRef: override?.passageRef !== undefined ? override.passageRef : lesson.passageRef,
    chapterId: override?.chapterId !== undefined ? override.chapterId : lesson.chapterId,
    youtubeId: override?.youtubeId !== undefined ? override.youtubeId : lesson.youtubeId,
    youtubeUrl: override?.youtubeUrl !== undefined ? override.youtubeUrl : lesson.youtubeUrl,
    vttPath: override?.vttPath !== undefined ? override.vttPath : lesson.vttPath,
    subtitleSource: override?.subtitleSource,
    videoTitle: override?.videoTitle,
    videoDurationSec: override?.videoDurationSec,
    studyQuestions: override?.studyQuestions ?? defaults.studyQuestions,
    videoQuestions: override?.videoQuestions ?? defaults.videoQuestions,
    hasOverride: Boolean(override),
  };
}

interface AdminState {
  overrides: Record<string, LessonDraftOverride>;
  updateLesson: (lessonId: string, patch: Partial<LessonDraftOverride>) => void;
  resetLesson: (lessonId: string) => void;
  resetAll: () => void;
}

export const useAdminStore = create<AdminState>()(
  persist(
    (set) => ({
      overrides: {},
      updateLesson: (lessonId, patch) =>
        set((state) => ({
          overrides: {
            ...state.overrides,
            [lessonId]: {
              ...(state.overrides[lessonId] ?? {}),
              ...patch,
              updatedAt: Date.now(),
            },
          },
        })),
      resetLesson: (lessonId) =>
        set((state) => {
          const next = { ...state.overrides };
          delete next[lessonId];
          return { overrides: next };
        }),
      resetAll: () => set({ overrides: {} }),
    }),
    { name: 'bible-study-admin-v1' },
  ),
);

export function getAllMergedLessons(overrides: Record<string, LessonDraftOverride>) {
  return CURRICULUM_LESSONS.map((l) => mergeLessonWithOverride(l, overrides[l.id]));
}
