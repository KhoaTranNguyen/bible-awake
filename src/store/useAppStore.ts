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

interface AppState {
  theme: ThemeMode;
  translation: TranslationMode;
  subtitleMode: SubtitleMode;
  activeChapterId: string;
  activeQuestionId: string;
  activeLessonId: string;
  completedLessonIds: string[];
  highlights: Record<string, boolean>; // key: `${chapterId}:${verse}`
  answers: Record<string, StudyAnswer>;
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
  toggleLessonComplete: (id: string) => void;
  toggleHighlight: (chapterId: string, verse: number) => void;
  updateAnswerText: (questionId: string, text: string) => void;
  addCitation: (questionId: string, citation: VerseCitation) => void;
  removeCitation: (questionId: string, citationId: string) => void;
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
      subtitleMode: 'bilingual',
      activeChapterId: 'john-3',
      activeQuestionId: 'q-john3-2',
      activeLessonId: 'john-3-study',
      completedLessonIds: ['john-1-study', 'john-1-video'],
      highlights: {
        'john-3:16': true,
      },
      answers: {
        'q-john3-2': {
          text: 'Tình yêu của Ngài không chỉ dừng ở lời nói hay sự thương xót từ xa, mà là sự hiến dâng trọn vẹn và đắt giá nhất — trao ban chính Con yêu dấu để mở lại con đường sự sống cho nhân loại.',
          citations: [
            {
              id: 'seed-cite-john3-16',
              chapterId: 'john-3',
              book: 'Giăng',
              chapter: 3,
              verse: 16,
              text: 'Vì Đức Chúa Trời yêu thương thế gian, đến nỗi đã ban Con một của Ngài…',
            },
          ],
          updatedAt: Date.now(),
        },
      },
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
      toggleLessonComplete: (id) =>
        set((s) => {
          const exists = s.completedLessonIds.includes(id);
          return {
            completedLessonIds: exists
              ? s.completedLessonIds.filter((x) => x !== id)
              : [...s.completedLessonIds, id],
          };
        }),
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
              text,
              citations: s.answers[questionId]?.citations ?? [],
              updatedAt: Date.now(),
            },
          },
        })),
      addCitation: (questionId, citation) =>
        set((s) => {
          const prev = s.answers[questionId] ?? { text: '', citations: [], updatedAt: Date.now() };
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
    { name: 'bible-study-app-v1' },
  ),
);
