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
  clozeTemplate?: string;
  clozeBlanks?: string[];
  clozeDistractors?: string;
  clozeSelectedIndices?: number[];
}

export interface LessonDraftOverride {
  topic?: string;
  book?: string;
  principleCode?: string;
  owner?: CurriculumOwner;
  ownerEmail?: string | null;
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
  ownerEmail?: string | null;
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
  ownerGroupEmails: Partial<Record<CurriculumOwner, string>> = {},
): MergedAdminLesson {
  const defaults = buildDefaultQuestions(lesson);
  const unlockDate = override?.unlockDate ?? lesson.unlockDate;
  const effectiveOwner = override?.owner ?? lesson.owner;
  const resolvedOwnerEmail =
    override?.ownerEmail !== undefined
      ? override.ownerEmail
      : lesson.ownerEmail ?? ownerGroupEmails[effectiveOwner] ?? null;

  return {
    ...lesson,
    topic: override?.topic ?? lesson.topic,
    book: override?.book ?? lesson.book,
    principleCode: override?.principleCode ?? lesson.principleCode,
    owner: effectiveOwner,
    ownerEmail: resolvedOwnerEmail,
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

export interface CustomStageDraft {
  stage: number;
  id: string;
  title: string;
  unlockDate: string;
  unlockDateDisplay: string;
}

export interface RewindOverride {
  title?: string;
  subtitle?: string;
  unlockDate?: string;
  threadInsight1?: string;
  threadInsight2?: string;
  fallbackAnchorRef?: string;
  fallbackAnchorText?: string;
  updatedAt?: number;
}

interface AdminState {
  overrides: Record<string, LessonDraftOverride>;
  rewindOverrides: Record<number, RewindOverride>;
  ownerGroupEmails: Partial<Record<CurriculumOwner, string>>;
  customStages: CustomStageDraft[];
  customLessons: LessonTemplate[];
  updateLesson: (lessonId: string, patch: Partial<LessonDraftOverride>) => void;
  updateRewind: (stage: number, patch: Partial<RewindOverride>) => void;
  setOwnerGroupEmail: (group: CurriculumOwner, email: string | null) => void;
  replaceOwnerGroupEmails: (mapping: Partial<Record<CurriculumOwner, string>>) => void;
  addStage: () => CustomStageDraft;
  deleteCustomStage: (stage: number) => void;
  addLessonToStage: (stage: number) => LessonTemplate;
  deleteCustomLesson: (lessonId: string) => void;
  resetLesson: (lessonId: string) => void;
  resetAll: () => void;
}

export const useAdminStore = create<AdminState>()(
  persist(
    (set, get) => ({
      overrides: {},
      rewindOverrides: {},
      ownerGroupEmails: {},
      customStages: [],
      customLessons: [],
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
      updateRewind: (stage, patch) =>
        set((state) => ({
          rewindOverrides: {
            ...state.rewindOverrides,
            [stage]: {
              ...(state.rewindOverrides[stage] ?? {}),
              ...patch,
              updatedAt: Date.now(),
            },
          },
        })),
      setOwnerGroupEmail: (group, email) =>
        set((state) => {
          const next = { ...state.ownerGroupEmails };
          if (email && email.trim()) {
            next[group] = email.trim().toLowerCase();
          } else {
            delete next[group];
          }
          return { ownerGroupEmails: next };
        }),
      replaceOwnerGroupEmails: (mapping) =>
        set({ ownerGroupEmails: { ...mapping } }),
      addStage: () => {
        const state = get();
        const existingMax = Math.max(
          26,
          ...state.customStages.map((s) => s.stage),
        );
        const nextStage = existingMax + 1;
        const todayIso = new Date().toISOString().slice(0, 10);
        const created: CustomStageDraft = {
          stage: nextStage,
          id: `rewind-stage-${String(nextStage).padStart(2, '0')}`,
          title: `Nhìn lại · Chặng ${nextStage}`,
          unlockDate: todayIso,
          unlockDateDisplay: formatDmy(todayIso),
        };
        set({ customStages: [...state.customStages, created] });
        return created;
      },
      deleteCustomStage: (stage) =>
        set((state) => {
          const nextRw = { ...state.rewindOverrides };
          delete nextRw[stage];
          const removedIds = new Set(
            state.customLessons.filter((l) => l.stage === stage).map((l) => l.id),
          );
          const nextOverrides = { ...state.overrides };
          for (const id of removedIds) delete nextOverrides[id];
          return {
            customStages: state.customStages.filter((s) => s.stage !== stage),
            customLessons: state.customLessons.filter((l) => l.stage !== stage),
            overrides: nextOverrides,
            rewindOverrides: nextRw,
          };
        }),
      addLessonToStage: (stage) => {
        const state = get();
        const maxIndex = Math.max(
          0,
          ...CURRICULUM_LESSONS.map((l) => l.index),
          ...state.customLessons.map((l) => l.index),
        );
        const nextIndex = maxIndex + 1;
        const stageCount =
          CURRICULUM_LESSONS.filter((l) => l.stage === stage).length +
          state.customLessons.filter((l) => l.stage === stage).length;
        const todayIso = new Date().toISOString().slice(0, 10);
        const id = `custom-lesson-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const created: LessonTemplate = {
          index: nextIndex,
          id,
          stage,
          stageLessonOrder: Math.min(3, stageCount + 1) as 1 | 2 | 3,
          topic: `Bài mới ${nextIndex}`,
          book: 'Chưa chọn sách',
          principleCode: 'NT1',
          owner: 'Quân',
          unlockDate: todayIso,
          unlockDateDisplay: formatDmy(todayIso),
          chapterId: null,
          passageRef: null,
          videoId: `vid-${id}`,
          youtubeId: null,
          youtubeUrl: null,
          vttPath: null,
          status: 'draft',
          studyQuestionSlots: [
            { order: 1, kind: 'multi', tag: 'Quan sát · Cấu trúc' },
            { order: 2, kind: 'cloze', tag: 'Quan sát · Neo câu gốc' },
            { order: 3, kind: 'reflection', tag: 'Quan sát · Đặt câu hỏi' },
          ],
          videoQuestionSlots: [
            { order: 1, kind: 'choice', tag: 'Giải nghĩa · Soi bối cảnh' },
            { order: 2, kind: 'reflection', tag: 'Áp dụng · Đời sống' },
          ],
        };
        set({ customLessons: [...state.customLessons, created] });
        return created;
      },
      deleteCustomLesson: (lessonId) =>
        set((state) => {
          const nextOverrides = { ...state.overrides };
          delete nextOverrides[lessonId];
          return {
            customLessons: state.customLessons.filter((l) => l.id !== lessonId),
            overrides: nextOverrides,
          };
        }),
      resetLesson: (lessonId) =>
        set((state) => {
          const next = { ...state.overrides };
          delete next[lessonId];
          return { overrides: next };
        }),
      resetAll: () =>
        set({
          overrides: {},
          rewindOverrides: {},
          ownerGroupEmails: {},
          customStages: [],
          customLessons: [],
        }),
    }),
    { name: 'bible-study-admin-v1' },
  ),
);

export function getAllMergedLessons(
  overrides: Record<string, LessonDraftOverride>,
  customLessons: LessonTemplate[] = [],
  ownerGroupEmails: Partial<Record<CurriculumOwner, string>> = {},
) {
  return [...CURRICULUM_LESSONS, ...customLessons].map((l) =>
    mergeLessonWithOverride(l, overrides[l.id], ownerGroupEmails),
  );
}
