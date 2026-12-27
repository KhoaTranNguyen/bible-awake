import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActivityDay,
  OutfitId,
  StudyAnswer,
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
    const date = d.toISOString().slice(0, 10);
    return { date, level: lvl, minutes: lvl * 8 };
  });
}

function emptyAnswer(): StudyAnswer {
  return { text: '', citations: [], selectedOptionIds: [], clozeFilled: [], updatedAt: Date.now() };
}

interface AppState {
  theme: ThemeMode;
  translation: TranslationMode;
  subtitleMode: SubtitleMode;
  activeChapterId: string;
  activeQuestionId: string;
  activeLessonId: string;
  completedVideoIds: string[];
  submittedStudyChapterIds: string[];
  submittedVideoIds: string[];
  rewindCompleted: boolean;
  rewindAnchor: { chapterId: string; refLabel: string; text: string } | null;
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
  submitStudyChapter: (chapterId: string) => void;
  submitVideoQuestions: (videoId: string) => void;
  completeRewind: (anchor: { chapterId: string; refLabel: string; text: string }) => void;
  toggleHighlight: (chapterId: string, verse: number) => void;
  updateAnswerText: (questionId: string, text: string) => void;
  setAnswerOptions: (questionId: string, optionIds: string[]) => void;
  setAnswerCloze: (questionId: string, filled: (string | null)[]) => void;
  addCitation: (questionId: string, citation: VerseCitation) => void;
  removeCitation: (questionId: string, citationId: string) => void;
  updateVideoAnswerText: (questionId: string, text: string) => void;
  setVideoAnswerOptions: (questionId: string, optionIds: string[]) => void;
  setActiveVideoQuestionId: (id: string) => void;
  updateProfile: (partial: Partial<UserProfile>) => void;
  cycleOutfit: () => void;
  addCustomVideo: (video: VideoLesson) => void;
  setActiveVideoId: (id: string) => void;
}

const OUTFIT_ORDER: OutfitId[] = ['sage', 'bronze', 'indigo', 'linen'];

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      theme: 'light',
      translation: 'parallel',
      subtitleMode: 'vi',
      activeChapterId: 'rom-10',
      activeQuestionId: 'q-rom10-1',
      activeLessonId: 'lesson-dia-vi-moi',
      completedVideoIds: [],
      submittedStudyChapterIds: [],
      submittedVideoIds: [],
      rewindCompleted: false,
      rewindAnchor: null,
      highlights: { 'rom-10:9': true },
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

      setTheme: (theme) => set({ theme }),
      cycleTheme: () =>
        set((s) => ({
          theme: s.theme === 'light' ? 'sepia' : s.theme === 'sepia' ? 'dark' : 'light',
        })),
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
      submitStudyChapter: (chapterId) =>
        set((s) =>
          s.submittedStudyChapterIds.includes(chapterId)
            ? s
            : { submittedStudyChapterIds: [...s.submittedStudyChapterIds, chapterId] },
        ),
      submitVideoQuestions: (videoId) =>
        set((s) =>
          s.submittedVideoIds.includes(videoId)
            ? s
            : {
                submittedVideoIds: [...s.submittedVideoIds, videoId],
                completedVideoIds: s.completedVideoIds.includes(videoId)
                  ? s.completedVideoIds
                  : [...s.completedVideoIds, videoId],
              },
        ),
      completeRewind: (anchor) => set({ rewindCompleted: true, rewindAnchor: anchor }),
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
    }),
    { name: 'bible-study-app-v5' },
  ),
);
