import { ROADMAP_LESSONS, STUDY_QUESTIONS } from '../data/seedData';
import type { RoadmapLesson, StudyAnswer } from '../types';

export interface LessonProgress {
  completed: boolean;
  studyDone: number;
  studyTotal: number;
  videoDone: boolean;
  label: string;
}

export function getLessonProgress(
  lesson: RoadmapLesson,
  answers: Record<string, StudyAnswer>,
  completedVideoIds: string[],
): LessonProgress {
  const questions = STUDY_QUESTIONS.filter((q) => q.chapterId === lesson.chapterId);
  const studyTotal = questions.length;
  const studyDone = questions.filter((q) => (answers[q.id]?.text ?? '').trim().length > 0).length;
  const videoDone = completedVideoIds.includes(lesson.videoId);
  const completed = studyTotal > 0 && studyDone === studyTotal && videoDone;

  const label = completed
    ? 'Đã hoàn thành trọn vẹn 3 bước'
    : `Thẻ hỏi ${studyDone}/${studyTotal} · Video ${videoDone ? 'đã xem' : 'chưa xem'}`;

  return {
    completed,
    studyDone,
    studyTotal,
    videoDone,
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
