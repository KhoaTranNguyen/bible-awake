import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActivityDay,
  OutfitId,
  StudyAnswer,
  SubmissionSnapshot,
  SubtitleMode,
  ThemeMode,
  TranslationMode,
  UserProfile,
  VerseCitation,
  VideoLesson,
} from '../types';
import { VIDEO_LESSONS } from '../data/seedData';

function generateInitialActivity(): ActivityDay[] {
  const pattern: Array<0 | 1 | 2 | 3 | 4> = [
    0, 1, 2, 0, 3, 2, 1,  2, 3, 4, 1, 0, 2, 3,  1, 0, 2, 3, 4, 2, 1,  0, 0, 1, 2, 3, 1, 0,
    2, 4, 3, 2, 1, 2, 4,  1, 2, 0, 1, 2, 3, 2,  3, 4, 4, 2, 1, 0, 2,  1, 2, 3, 2, 3, 4, 3,
    0, 1, 2, 4, 3, 2, 1,  2, 2, 1, 0, 2, 3, 4,  1, 3, 4, 3, 2, 1, 2,  0, 1, 1, 2, 3, 2, 1,
    2, 3, 2, 1, 4, 3, 2,  1, 2, 3, 4, 2, 1, 0,  2, 3, 4, 3, 2, 2, 3,  1, 2, 3, 4, 4, 3, 2,
  ];
  const today = new Date();
  return pattern.map((lvl, idx) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (pattern.length - 1 - idx));
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { date, level: lvl, minutes: lvl * 8 };
  });
}

function emptyAnswer(): StudyAnswer {
  return { text: '', citations: [], selectedOptionIds: [], clozeFilled: [], updatedAt: Date.now() };
}

let onResetFlushHook: (() => void) | null = null;

export function registerProgressFlushHook(fn: (() => void) | null): void {
  onResetFlushHook = fn;
}

interface AppState {
  theme: ThemeMode;
  translation: TranslationMode;
  subtitleMode: SubtitleMode;
  activeChapterId: string;
  activeQuestionId: string;
  activeLessonId: string;
  studyStateUpdatedAt: number;
  completedVideoIds: string[];
  submittedStudyChapterIds: string[];
  submittedVideoIds: string[];
  answeredStudyQIds: string[];
  answeredVideoQIds: string[];
  submissionSnapshots: Record<string, SubmissionSnapshot>;
  rewindCompleted: boolean;
  rewindAnchor: { chapterId: string; refLabel: string; text: string } | null;
  completedRewindStages: number[];
  rewindAnchorsByStage: Record<number, { chapterId: string; refLabel: string; text: string }>;
  highlights: Record<string, boolean>;
  answers: Record<string, StudyAnswer>;
  videoAnswers: Record<string, StudyAnswer>;
  activeVideoQuestionId: string;
  profile: UserProfile;
  activity: ActivityDay[];
  customVideos: VideoLesson[];
  activeVideoId: string;

  setTheme: (theme: ThemeMode) => void;
  cycleTheme: () => void;
  setTranslation: (t: TranslationMode) => void;
  setSubtitleMode: (m: SubtitleMode) => void;
  setActiveChapterId: (id: string) => void;
  setActiveQuestionId: (id: string) => void;
  setActiveLessonId: (id: string) => void;
  markVideoCompleted: (videoId: string) => void;
  submitStudyChapter: (chapterId: string, snapshot?: SubmissionSnapshot) => void;
  resetStudyChapter: (chapterId: string, questionIds: string[], clearHighlights?: boolean) => void;
  submitVideoQuestions: (videoId: string, snapshot?: SubmissionSnapshot) => void;
  resetVideoQuestions: (videoId: string, questionIds: string[]) => void;
  resetLessonProgress: (params: {
    chapterId?: string | null;
    videoId?: string | null;
    studyQuestionIds: string[];
    videoQuestionIds: string[];
    clearHighlights?: boolean;
  }) => void;
  completeRewind: (anchor: { chapterId: string; refLabel: string; text: string }, stage?: number) => void;
  toggleHighlight: (chapterId: string, verse: number) => void;
  updateAnswerText: (questionId: string, text: string) => void;
  setAnswerOptions: (questionId: string, optionIds: string[]) => void;
  setAnswerCloze: (questionId: string, filled: (string | null)[]) => void;
  addCitation: (questionId: string, citation: VerseCitation) => void;
  removeCitation: (questionId: string, citationId: string) => void;
  updateVideoAnswerText: (questionId: string, text: string) => void;
  setVideoAnswerOptions: (questionId: string, optionIds: string[]) => void;
  setVideoAnswerCloze: (questionId: string, filled: (string | null)[]) => void;
  setActiveVideoQuestionId: (id: string) => void;
  updateProfile: (partial: Partial<UserProfile>) => void;
  cycleOutfit: () => void;
  addCustomVideo: (video: VideoLesson) => void;
  setActiveVideoId: (id: string) => void;
  resetUserData: () => void;
}

const OUTFIT_ORDER: OutfitId[] = ['sage', 'bronze', 'indigo', 'linen'];

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      theme: 'light',
      translation: 'parallel',
      subtitleMode: 'vi',
      activeChapterId: 'rom-6',
      activeQuestionId: 'q-rom10-1',
      activeLessonId: 'lesson-dia-vi-moi',
      studyStateUpdatedAt: 0,
      completedVideoIds: [],
      submittedStudyChapterIds: [],
      submittedVideoIds: [],
      answeredStudyQIds: [],
      answeredVideoQIds: [],
      submissionSnapshots: {},
      rewindCompleted: false,
      rewindAnchor: null,
      completedRewindStages: [],
      rewindAnchorsByStage: {},
      highlights: {},
      answers: {},
      videoAnswers: {},
      activeVideoQuestionId: 'vq-rom10-1',
      profile: {
        characterName: 'Bé Lữ Khách',
        displayName: 'Khoa Nguyễn',
        bio: 'Mỗi tối một chương Kinh Thánh ✨',
        email: 'khoa@example.com',
        outfit: 'sage',
      },
      activity: generateInitialActivity(),
      customVideos: [],
      activeVideoId: VIDEO_LESSONS[0].id,

      setTheme: () => set({ theme: 'light' }),
      cycleTheme: () => set({ theme: 'light' }),
      setTranslation: (translation) => set({ translation }),
      setSubtitleMode: (subtitleMode) => set({ subtitleMode }),
      setActiveChapterId: (activeChapterId) => set({ activeChapterId }),
      setActiveQuestionId: (activeQuestionId) => set({ activeQuestionId }),
      setActiveLessonId: (activeLessonId) => set({ activeLessonId }),
      markVideoCompleted: (videoId) =>
        set((s) =>
          s.completedVideoIds.includes(videoId)
            ? s
            : { completedVideoIds: [...s.completedVideoIds, videoId] },
        ),
      submitStudyChapter: (chapterId, snapshot) =>
        set((s) => {
          const already = s.submittedStudyChapterIds.includes(chapterId);
          const snapKey = `study:${chapterId}`;
          const nextSnapshots = snapshot
            ? { ...s.submissionSnapshots, [snapKey]: snapshot }
            : s.submissionSnapshots;
          if (already && !snapshot) return s;
          return {
            submittedStudyChapterIds: already
              ? s.submittedStudyChapterIds
              : [...s.submittedStudyChapterIds, chapterId],
            submissionSnapshots: nextSnapshots,
            studyStateUpdatedAt: Date.now(),
          };
        }),
      resetStudyChapter: (chapterId, questionIds, clearHighlights = true) => {
        set((s) => {
          const nextAnswers = { ...s.answers };
          for (const id of questionIds) delete nextAnswers[id];
          const nextHighlights = clearHighlights ? { ...s.highlights } : s.highlights;
          if (clearHighlights) {
            const prefix = `${chapterId}:`;
            for (const key of Object.keys(nextHighlights)) {
              if (key.startsWith(prefix)) delete nextHighlights[key];
            }
          }
          const nextSnapshots = { ...s.submissionSnapshots };
          delete nextSnapshots[`study:${chapterId}`];
          const resetSet = new Set(questionIds);
          return {
            submittedStudyChapterIds: s.submittedStudyChapterIds.filter((id) => id !== chapterId),
            answeredStudyQIds: s.answeredStudyQIds.filter((id) => !resetSet.has(id)),
            answers: nextAnswers,
            highlights: nextHighlights,
            submissionSnapshots: nextSnapshots,
            studyStateUpdatedAt: Date.now(),
          };
        });
        onResetFlushHook?.();
      },
      submitVideoQuestions: (videoId, snapshot) =>
        set((s) => {
          const already = s.submittedVideoIds.includes(videoId);
          const snapKey = `video:${videoId}`;
          const nextSnapshots = snapshot
            ? { ...s.submissionSnapshots, [snapKey]: snapshot }
            : s.submissionSnapshots;
          if (already && !snapshot) return s;
          return {
            submittedVideoIds: already
              ? s.submittedVideoIds
              : [...s.submittedVideoIds, videoId],
            completedVideoIds: s.completedVideoIds.includes(videoId)
              ? s.completedVideoIds
              : [...s.completedVideoIds, videoId],
            submissionSnapshots: nextSnapshots,
            studyStateUpdatedAt: Date.now(),
          };
        }),
      resetVideoQuestions: (videoId, questionIds) => {
        set((s) => {
          const nextVideoAnswers = { ...s.videoAnswers };
          for (const id of questionIds) delete nextVideoAnswers[id];
          const nextSnapshots = { ...s.submissionSnapshots };
          delete nextSnapshots[`video:${videoId}`];
          const resetSet = new Set(questionIds);
          return {
            submittedVideoIds: s.submittedVideoIds.filter((id) => id !== videoId),
            completedVideoIds: s.completedVideoIds.filter((id) => id !== videoId),
            answeredVideoQIds: s.answeredVideoQIds.filter((id) => !resetSet.has(id)),
            videoAnswers: nextVideoAnswers,
            submissionSnapshots: nextSnapshots,
            studyStateUpdatedAt: Date.now(),
          };
        });
        onResetFlushHook?.();
      },
      resetLessonProgress: ({
        chapterId,
        videoId,
        studyQuestionIds,
        videoQuestionIds,
        clearHighlights = true,
      }) => {
        set((s) => {
          const nextAnswers = { ...s.answers };
          for (const id of studyQuestionIds) delete nextAnswers[id];
          const nextVideoAnswers = { ...s.videoAnswers };
          for (const id of videoQuestionIds) delete nextVideoAnswers[id];
          const nextHighlights = clearHighlights && chapterId ? { ...s.highlights } : s.highlights;
          if (clearHighlights && chapterId) {
            const prefix = `${chapterId}:`;
            for (const key of Object.keys(nextHighlights)) {
              if (key.startsWith(prefix)) delete nextHighlights[key];
            }
          }
          const nextSnapshots = { ...s.submissionSnapshots };
          if (chapterId) delete nextSnapshots[`study:${chapterId}`];
          if (videoId) delete nextSnapshots[`video:${videoId}`];
          const resetStudySet = new Set(studyQuestionIds);
          const resetVideoSet = new Set(videoQuestionIds);
          return {
            submittedStudyChapterIds: chapterId
              ? s.submittedStudyChapterIds.filter((id) => id !== chapterId)
              : s.submittedStudyChapterIds,
            submittedVideoIds: videoId
              ? s.submittedVideoIds.filter((id) => id !== videoId)
              : s.submittedVideoIds,
            completedVideoIds: videoId
              ? s.completedVideoIds.filter((id) => id !== videoId)
              : s.completedVideoIds,
            answeredStudyQIds: s.answeredStudyQIds.filter((id) => !resetStudySet.has(id)),
            answeredVideoQIds: s.answeredVideoQIds.filter((id) => !resetVideoSet.has(id)),
            answers: nextAnswers,
            videoAnswers: nextVideoAnswers,
            highlights: nextHighlights,
            submissionSnapshots: nextSnapshots,
            studyStateUpdatedAt: Date.now(),
          };
        });
        onResetFlushHook?.();
      },
      completeRewind: (anchor, stage = 1) =>
        set((s) => ({
          rewindCompleted: stage === 1 ? true : s.rewindCompleted,
          rewindAnchor: stage === 1 ? anchor : s.rewindAnchor,
          completedRewindStages: s.completedRewindStages.includes(stage)
            ? s.completedRewindStages
            : [...s.completedRewindStages, stage],
          rewindAnchorsByStage: {
            ...s.rewindAnchorsByStage,
            [stage]: anchor,
          },
        })),
      toggleHighlight: (chapterId, verse) =>
        set((s) => {
          const key = `${chapterId}:${verse}`;
          const next = { ...s.highlights };
          if (next[key]) delete next[key];
          else next[key] = true;
          return { highlights: next };
        }),
      updateAnswerText: (questionId, text) =>
        set((s) => ({
          answers: {
            ...s.answers,
            [questionId]: {
              ...(s.answers[questionId] ?? emptyAnswer()),
              text,
              updatedAt: Date.now(),
            },
          },
        })),
      setAnswerOptions: (questionId, selectedOptionIds) =>
        set((s) => ({
          answers: {
            ...s.answers,
            [questionId]: {
              ...(s.answers[questionId] ?? emptyAnswer()),
              selectedOptionIds,
              updatedAt: Date.now(),
            },
          },
        })),
      setAnswerCloze: (questionId, clozeFilled) =>
        set((s) => ({
          answers: {
            ...s.answers,
            [questionId]: {
              ...(s.answers[questionId] ?? emptyAnswer()),
              clozeFilled,
              updatedAt: Date.now(),
            },
          },
        })),
      addCitation: (questionId, citation) =>
        set((s) => {
          const prev = s.answers[questionId] ?? emptyAnswer();
          const already = prev.citations.some(
            (c) => c.chapterId === citation.chapterId && c.verse === citation.verse,
          );
          if (already) return s;
          return {
            answers: {
              ...s.answers,
              [questionId]: {
                ...prev,
                citations: [...prev.citations, citation],
                updatedAt: Date.now(),
              },
            },
          };
        }),
      removeCitation: (questionId, citationId) =>
        set((s) => {
          const prev = s.answers[questionId];
          if (!prev) return s;
          return {
            answers: {
              ...s.answers,
              [questionId]: {
                ...prev,
                citations: prev.citations.filter((c) => c.id !== citationId),
                updatedAt: Date.now(),
              },
            },
          };
        }),
      updateVideoAnswerText: (questionId, text) =>
        set((s) => ({
          videoAnswers: {
            ...s.videoAnswers,
            [questionId]: {
              ...(s.videoAnswers[questionId] ?? emptyAnswer()),
              text,
              updatedAt: Date.now(),
            },
          },
        })),
      setVideoAnswerOptions: (questionId, selectedOptionIds) =>
        set((s) => ({
          videoAnswers: {
            ...s.videoAnswers,
            [questionId]: {
              ...(s.videoAnswers[questionId] ?? emptyAnswer()),
              selectedOptionIds,
              updatedAt: Date.now(),
            },
          },
        })),
      setVideoAnswerCloze: (questionId, clozeFilled) =>
        set((s) => ({
          videoAnswers: {
            ...s.videoAnswers,
            [questionId]: {
              ...(s.videoAnswers[questionId] ?? emptyAnswer()),
              clozeFilled,
              updatedAt: Date.now(),
            },
          },
        })),
      setActiveVideoQuestionId: (activeVideoQuestionId) => set({ activeVideoQuestionId }),
      updateProfile: (partial) => set((s) => ({ profile: { ...s.profile, ...partial } })),
      cycleOutfit: () =>
        set((s) => {
          const i = OUTFIT_ORDER.indexOf(s.profile.outfit);
          const next = OUTFIT_ORDER[(i + 1) % OUTFIT_ORDER.length];
          return { profile: { ...s.profile, outfit: next } };
        }),
      addCustomVideo: (video) =>
        set((s) => ({
          customVideos: [video, ...s.customVideos],
          activeVideoId: video.id,
        })),
      setActiveVideoId: (activeVideoId) => set({ activeVideoId }),
      resetUserData: () =>
        set({
          activeChapterId: 'rom-6',
          activeQuestionId: 'q-rom10-1',
          activeLessonId: 'lesson-dia-vi-moi',
          studyStateUpdatedAt: 0,
          completedVideoIds: [],
          submittedStudyChapterIds: [],
          submittedVideoIds: [],
          answeredStudyQIds: [],
          answeredVideoQIds: [],
          submissionSnapshots: {},
          rewindCompleted: false,
          rewindAnchor: null,
          completedRewindStages: [],
          rewindAnchorsByStage: {},
          highlights: {},
          answers: {},
          videoAnswers: {},
          activeVideoQuestionId: 'vq-rom10-1',
          customVideos: [],
          activeVideoId: VIDEO_LESSONS[0].id,
          profile: {
            characterName: 'Bé Lữ Khách',
            displayName: '',
            lastName: '',
            firstName: '',
            birthday: '',
            youthGroup: '',
            bio: '',
            email: '',
            outfit: 'sage',
            onboardingCompleted: false,
          },
        }),
    }),
    { name: 'bible-study-app-v5' },
  ),
);
