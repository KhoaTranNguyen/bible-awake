import { ROADMAP_LESSONS, STUDY_QUESTIONS } from '../data/seedData';
import type { RoadmapLesson, StudyAnswer } from '../types';

export interface LessonProgress {
  completed: boolean;
  unlocked: boolean;
  videoUnlocked: boolean;
  studyDone: number;
  studyTotal: number;
  videoDone: boolean;
  firstUnansweredQuestionId: string | null;
  label: string;
}

export function getLessonProgress(
  lesson: RoadmapLesson,
  answers: Record<string, StudyAnswer>,
  completedVideoIds: string[],
): LessonProgress {
  const lessonIdx = ROADMAP_LESSONS.findIndex((l) => l.id === lesson.id);

  // Determine sequential unlock: Lesson 1 is always unlocked; Lesson N unlocks when Lesson N-1 is completed
  let unlocked = true;
  if (lessonIdx > 0) {
    const prev = ROADMAP_LESSONS[lessonIdx - 1];
    const prevQs = STUDY_QUESTIONS.filter((q) => q.chapterId === prev.chapterId);
    const prevStudyDone =
      prevQs.length > 0 && prevQs.every((q) => (answers[q.id]?.text ?? '').trim().length > 0);
    const prevVideoDone = completedVideoIds.includes(prev.videoId);
    unlocked = prevStudyDone && prevVideoDone;
  }

  const questions = STUDY_QUESTIONS.filter((q) => q.chapterId === lesson.chapterId);
  const studyTotal = questions.length;
  const firstUnanswered = questions.find((q) => (answers[q.id]?.text ?? '').trim().length === 0);
  const studyDone = questions.filter((q) => (answers[q.id]?.text ?? '').trim().length > 0).length;
  const videoDone = completedVideoIds.includes(lesson.videoId);

  const videoUnlocked = unlocked && studyTotal > 0 && studyDone === studyTotal;
  const completed = videoUnlocked && videoDone;

  const label = !unlocked
    ? `Hoàn thành Bài ${lesson.index - 1} để mở khóa`
    : completed
      ? 'Đã hoàn thành trọn vẹn'
      : !videoUnlocked
        ? `Cần xong ${studyTotal - studyDone}/${studyTotal} câu hỏi đọc để mở Video`
        : 'Đã mở khóa Video · xem hết để xong bài';

  return {
    completed,
    unlocked,
    videoUnlocked,
    studyDone,
    studyTotal,
    videoDone,
    firstUnansweredQuestionId: firstUnanswered?.id ?? null,
    label,
  };
}

export function countCompletedLessons(
  answers: Record<string, StudyAnswer>,
  completedVideoIds: string[],
): number {
  return ROADMAP_LESSONS.filter((l) => getLessonProgress(l, answers, completedVideoIds).completed)
    .length;
}

export function getUnlockedVideos(
  answers: Record<string, StudyAnswer>,
  completedVideoIds: string[],
): RoadmapLesson[] {
  return ROADMAP_LESSONS.filter(
    (l) => getLessonProgress(l, answers, completedVideoIds).videoUnlocked,
  );
}
