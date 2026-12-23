import { ROADMAP_LESSONS, STUDY_QUESTIONS } from '../data/seedData';
import type { RoadmapLesson, StudyAnswer } from '../types';

export interface LessonProgress {
  completed: boolean;
  doneCount: number;
  totalCount: number;
  label: string;
}

export function getLessonProgress(
  lesson: RoadmapLesson,
  answers: Record<string, StudyAnswer>,
  completedVideoIds: string[],
): LessonProgress {
  if (lesson.type === 'video') {
    const done = Boolean(lesson.videoId && completedVideoIds.includes(lesson.videoId));
    return {
      completed: done,
      doneCount: done ? 1 : 0,
      totalCount: 1,
      label: done ? 'Đã xem xong video' : 'Xem hết video để hoàn thành',
    };
  }

  const questions = STUDY_QUESTIONS.filter((q) => q.chapterId === lesson.chapterId);
  const totalCount = questions.length;
  const doneCount = questions.filter((q) => (answers[q.id]?.text ?? '').trim().length > 0).length;
  const completed = totalCount > 0 && doneCount === totalCount;

  return {
    completed,
    doneCount,
    totalCount,
    label: completed
      ? `Đã hoàn thành ${doneCount}/${totalCount} thẻ`
      : `Hoàn thành ${doneCount}/${totalCount} câu hỏi`,
  };
}

export function countCompletedLessons(
  answers: Record<string, StudyAnswer>,
  completedVideoIds: string[],
): number {
  return ROADMAP_LESSONS.filter((l) => getLessonProgress(l, answers, completedVideoIds).completed)
    .length;
}
