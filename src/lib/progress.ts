import { ROADMAP_LESSONS, STUDY_QUESTIONS } from '../data/seedData';
import type { BaseQuestion, RoadmapLesson, StudyAnswer } from '../types';

export function isQuestionAnswered(
  q: BaseQuestion,
  ans: StudyAnswer | undefined,
): boolean {
  if (!ans) return false;
  if (q.kind === 'choice' || q.kind === 'multi') {
    return (ans.selectedOptionIds?.length ?? 0) > 0;
  }
  if (q.kind === 'cloze') {
    const total = q.clozeBlanks?.length ?? 0;
    const filled = ans.clozeFilled ?? [];
    return total > 0 && filled.length >= total && filled.slice(0, total).every((v) => Boolean(v));
  }
  return ans.text.trim().length > 0;
}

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

  let unlocked = true;
  if (lessonIdx > 0) {
    const prev = ROADMAP_LESSONS[lessonIdx - 1];
    const prevQs = STUDY_QUESTIONS.filter((q) => q.chapterId === prev.chapterId);
    const prevStudyDone =
      prevQs.length > 0 && prevQs.every((q) => isQuestionAnswered(q, answers[q.id]));
    const prevVideoDone = completedVideoIds.includes(prev.videoId);
    unlocked = prevStudyDone && prevVideoDone;
  }

  const questions = STUDY_QUESTIONS.filter((q) => q.chapterId === lesson.chapterId);
  const studyTotal = questions.length;
  const firstUnanswered = questions.find((q) => !isQuestionAnswered(q, answers[q.id]));
  const studyDone = questions.filter((q) => isQuestionAnswered(q, answers[q.id])).length;
  const videoDone = completedVideoIds.includes(lesson.videoId);

  const videoUnlocked = unlocked && studyTotal > 0 && studyDone === studyTotal;
  const completed = videoUnlocked && videoDone;

  const label = !unlocked
    ? `Hoàn thành Bài ${lesson.index - 1} để mở khóa`
    : completed
      ? 'Đã hoàn thành trọn vẹn'
      : !videoUnlocked
        ? `Cần xong ${studyTotal - studyDone}/${studyTotal} thẻ quan sát để mở Video`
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
