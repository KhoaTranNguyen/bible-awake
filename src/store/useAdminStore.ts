import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  CURRICULUM_LESSONS,
  type CurriculumOwner,
  type LessonContentStatus,
  type LessonTemplate,
} from '../data/curriculumTemplate';
import { STUDY_QUESTIONS, VIDEO_QUESTIONS } from '../data/seedData';
import type {
  EndingCard,
  PassageRange,
  QuestionKind,
  QuestionOption,
  QuestionSection,
  StudyQuestion,
  VideoQuestion,
} from '../types';

export interface EditableQuestionDraft {
  id: string;
  kind: QuestionKind;
  section?: QuestionSection;
  optional?: boolean;
  tag: string;
  refLabel: string;
  prompt: string;
  insight: string;
  options: QuestionOption[];
  clozeTemplate?: string;
  clozeBlanks?: string[];
  clozeDistractors?: string;
  clozeSelectedIndices?: number[];
  timestampSec?: number;
  sermonQuote?: string;
  verseRef?: string;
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
  passages?: PassageRange[] | null;
  chapterId?: string | null;
  youtubeId?: string | null;
  youtubeUrl?: string | null;
  vttPath?: string | null;
  subtitleSource?: 'manual' | 'auto' | 'none';
  videoTitle?: string;
  videoDurationSec?: number;
  studyQuestions?: EditableQuestionDraft[];
  videoQuestions?: EditableQuestionDraft[];
  endingCards?: EndingCard[];
  version?: number;
  updatedAt?: number;
}

export interface MergedAdminLesson extends LessonTemplate {
  ownerEmail?: string | null;
  subtitleSource?: 'manual' | 'auto' | 'none';
  videoTitle?: string;
  videoDurationSec?: number;
  passages?: PassageRange[] | null;
  studyQuestions: EditableQuestionDraft[];
  videoQuestions: EditableQuestionDraft[];
  endingCards: EndingCard[];
  version?: number;
  hasOverride: boolean;
}

function formatDmy(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function draftToClozeBank(d: EditableQuestionDraft): string[] | undefined {
  if (d.kind !== 'cloze') return undefined;
  const blanks = d.clozeBlanks ?? [];
  const distractors = (d.clozeDistractors ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const bank = Array.from(new Set([...blanks, ...distractors]));
  return bank.length > 0 ? bank : undefined;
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

export function getEffectiveStudyQuestions(
  chapterId: string,
  lessonId: string | undefined,
  overrides: Record<string, LessonDraftOverride>,
): StudyQuestion[] {
  const ov = lessonId ? overrides[lessonId] : undefined;
  const authored = ov?.studyQuestions?.filter((q) => q.prompt.trim().length > 0);
  if (!authored || authored.length === 0) return [];
  const fallback = STUDY_QUESTIONS.filter((q) => q.chapterId === chapterId);
  return authored.map((d) => {
    const matchSeed = fallback.find((s) => s.id === d.id);
    return {
      id: d.id,
      chapterId,
      linkedVerses: matchSeed?.linkedVerses ?? [],
      kind: d.kind,
      section: 'observation',
      optional: Boolean(d.optional),
      tag: d.tag,
      refLabel: d.refLabel,
      prompt: d.prompt,
      placeholder: matchSeed?.placeholder,
      options: d.options.length > 0 ? d.options : undefined,
      insight: d.insight || undefined,
      clozeTemplate: d.clozeTemplate,
      clozeBlanks: d.clozeBlanks,
      clozeBank: draftToClozeBank(d),
    };
  });
}

export function getEffectiveVideoQuestions(
  videoId: string,
  lessonId: string | undefined,
  overrides: Record<string, LessonDraftOverride>,
): VideoQuestion[] {
  const ov = lessonId ? overrides[lessonId] : undefined;
  const authored = ov?.videoQuestions?.filter((q) => q.prompt.trim().length > 0);
  if (!authored || authored.length === 0) return [];
  const fallback = VIDEO_QUESTIONS.filter((q) => q.videoId === videoId);
  const mapped = authored.map((d) => {
    const matchSeed = fallback.find((s) => s.id === d.id);
    const isApp = d.section === 'application' || Boolean(d.optional);
    return {
      id: d.id,
      videoId,
      timestampSec: d.timestampSec ?? matchSeed?.timestampSec,
      sermonQuote: d.sermonQuote?.trim() || undefined,
      verseRef: d.verseRef?.trim() || undefined,
      kind: d.kind,
      section: isApp ? ('application' as const) : ('reflection' as const),
      optional: isApp ? true : false,
      tag: d.tag,
      refLabel: d.refLabel,
      prompt: d.prompt,
      placeholder: matchSeed?.placeholder,
      options: d.options.length > 0 ? d.options : undefined,
      insight: d.insight || undefined,
      clozeTemplate: d.clozeTemplate,
      clozeBlanks: d.clozeBlanks,
      clozeBank: draftToClozeBank(d),
    };
  });
  const reflection = mapped.filter((q) => q.section !== 'application');
  const application = mapped.filter((q) => q.section === 'application');
  return [...reflection, ...application];
}

export function getEffectiveEndingCards(
  lessonId: string | undefined,
  overrides: Record<string, LessonDraftOverride>,
): EndingCard[] {
  const ov = lessonId ? overrides[lessonId] : undefined;
  const raw = ov?.endingCards ?? [];
  return raw.filter((c) => Boolean(c.title?.trim() || c.body?.trim()));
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
    principleCode: override?.principleCode !== undefined ? override.principleCode : lesson.principleCode,
    owner: effectiveOwner,
    ownerEmail: resolvedOwnerEmail,
    unlockDate,
    unlockDateDisplay: formatDmy(unlockDate),
    status: override?.status ?? lesson.status,
    passageRef: override?.passageRef !== undefined ? override.passageRef : lesson.passageRef,
    passages: override?.passages !== undefined ? override.passages : undefined,
    chapterId: override?.chapterId !== undefined ? override.chapterId : lesson.chapterId,
    youtubeId: override?.youtubeId !== undefined ? override.youtubeId : lesson.youtubeId,
    youtubeUrl: override?.youtubeUrl !== undefined ? override.youtubeUrl : lesson.youtubeUrl,
    vttPath: override?.vttPath !== undefined ? override.vttPath : lesson.vttPath,
    subtitleSource: override?.subtitleSource,
    videoTitle: override?.videoTitle,
    videoDurationSec: override?.videoDurationSec,
    studyQuestions: override?.studyQuestions ?? defaults.studyQuestions,
    videoQuestions: override?.videoQuestions ?? defaults.videoQuestions,
    endingCards: override?.endingCards ?? [],
    version: override?.version,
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

export interface StageIntroOverride {
  title?: string;
  summary?: string;
  verse?: string;
  startDate?: string; // ISO YYYY-MM-DD
  endDate?: string; // ISO YYYY-MM-DD (inclusive; stage locks after this date)
  updatedAt?: number;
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
  stageIntroOverrides: Record<number, StageIntroOverride>;
  ownerGroupEmails: Partial<Record<CurriculumOwner, string>>;
  customStages: CustomStageDraft[];
  customLessons: LessonTemplate[];
  updateLesson: (lessonId: string, patch: Partial<LessonDraftOverride>) => void;
  hydrateOverrides: (remote: Record<string, LessonDraftOverride>) => void;
  hydrateCustomLessons: (lessons: LessonTemplate[]) => void;
  updateRewind: (stage: number, patch: Partial<RewindOverride>) => void;
  updateStageIntro: (stage: number, patch: Partial<StageIntroOverride>) => void;
  hydrateStageIntros: (map: Record<number, StageIntroOverride>) => void;
  resetStageIntro: (stage: number) => void;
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
      stageIntroOverrides: {},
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
      hydrateOverrides: (remote) =>
        set((state) => {
          const toEpochMs = (val: unknown): number => {
            if (typeof val === 'number' && Number.isFinite(val)) return val;
            if (typeof val === 'string' && val.trim()) {
              const parsed = Date.parse(val);
              return Number.isFinite(parsed) ? parsed : 0;
            }
            return 0;
          };
          const next = { ...state.overrides };
          for (const [id, item] of Object.entries(remote)) {
            const localItem = next[id];
            const localTs = toEpochMs(localItem?.updatedAt);
            const remoteTs = toEpochMs(item.updatedAt);
            const localVer = typeof localItem?.version === 'number' ? localItem.version : 0;
            const remoteVer = typeof item.version === 'number' ? item.version : 0;
            if (!localItem || remoteVer > localVer || (remoteVer === localVer && remoteTs >= localTs)) {
              next[id] = {
                ...(localItem ?? {}),
                ...item,
                updatedAt: remoteTs || localTs || Date.now(),
              };
            }
          }
          return { overrides: next };
        }),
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
      updateStageIntro: (stage, patch) =>
        set((state) => ({
          stageIntroOverrides: {
            ...state.stageIntroOverrides,
            [stage]: {
              ...(state.stageIntroOverrides[stage] ?? {}),
              ...patch,
              updatedAt: Date.now(),
            },
          },
        })),
      hydrateStageIntros: (map) =>
        set((state) => ({
          stageIntroOverrides: {
            ...state.stageIntroOverrides,
            ...map,
          },
        })),
      resetStageIntro: (stage) =>
        set((state) => {
          const next = { ...state.stageIntroOverrides };
          delete next[stage];
          return { stageIntroOverrides: next };
        }),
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
        const now = new Date();
        const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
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
          const nextIntro = { ...state.stageIntroOverrides };
          delete nextIntro[stage];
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
            stageIntroOverrides: nextIntro,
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
        const now = new Date();
        const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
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
      hydrateCustomLessons: (lessons) =>
        set((state) => {
          const byId = new Map<string, LessonTemplate>();
          for (const l of state.customLessons) byId.set(l.id, l);
          for (const l of lessons) {
            if (!l?.id) continue;
            byId.set(l.id, l);
          }
          return { customLessons: Array.from(byId.values()) };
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
          stageIntroOverrides: {},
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
