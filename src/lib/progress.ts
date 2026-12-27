import { ROADMAP_LESSONS, STUDY_QUESTIONS } from '../data/seedData';
import {
  CURRICULUM_LESSONS,
  isLessonDateUnlocked,
  type LessonTemplate,
} from '../data/curriculumTemplate';
import type { BaseQuestion, RoadmapLesson, StudyAnswer } from '../types';

/** Temporary preview switch — set back to false to re-enable strict sequential locking. */
export const DEV_UNLOCK_ALL = false;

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

  const videoUnlocked = DEV_UNLOCK_ALL || (unlocked && studyTotal > 0 && studyDone === studyTotal);
  const completed = studyTotal > 0 && studyDone === studyTotal && videoDone;

  const curriculumEntry = CURRICULUM_LESSONS.find((c) => c.id === lesson.id);
  const dateUnlocked = curriculumEntry ? isLessonDateUnlocked(curriculumEntry.unlockDate) : true;
  if (!dateUnlocked) {
    unlocked = false;
  }

  if (DEV_UNLOCK_ALL) {
    unlocked = true;
  }

  const label = !dateUnlocked && !DEV_UNLOCK_ALL && curriculumEntry
    ? `Mở khóa ngày ${curriculumEntry.unlockDateDisplay}`
    : !unlocked
      ? `Hoàn thành Bài ${lesson.index - 1} để mở khóa`
      : completed
        ? 'Đã xong cả bài'
        : !videoUnlocked
          ? `Còn ${studyTotal - studyDone} thẻ để mở Video`
          : 'Đã mở Video · xem hết để xong bài';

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

export interface CurriculumLessonProgress {
  completed: boolean;
  unlocked: boolean;
  dateUnlocked: boolean;
  isDraft: boolean;
  studyDone: number;
  studyTotal: number;
  videoDone: boolean;
  label: string;
}

export function getCurriculumLessonProgress(
  lesson: LessonTemplate,
  answers: Record<string, StudyAnswer>,
  completedVideoIds: string[],
  now: Date = new Date(),
): CurriculumLessonProgress {
  const dateUnlocked = isLessonDateUnlocked(lesson.unlockDate, now);
  const isDraft = lesson.status === 'draft';

  const questions = lesson.chapterId
    ? STUDY_QUESTIONS.filter((q) => q.chapterId === lesson.chapterId)
    : [];
  const studyTotal = questions.length > 0 ? questions.length : lesson.studyQuestionSlots.length;
  const studyDone = questions.filter((q) => isQuestionAnswered(q, answers[q.id])).length;
  const videoDone = completedVideoIds.includes(lesson.videoId);
  const completed = !isDraft && questions.length > 0 && studyDone === questions.length && videoDone;

  let prevDone = true;
  if (lesson.index > 1) {
    const prev = CURRICULUM_LESSONS[lesson.index - 2];
    if (prev && prev.status === 'ready' && prev.chapterId) {
      const prevQs = STUDY_QUESTIONS.filter((q) => q.chapterId === prev.chapterId);
      const prevStudyDone =
        prevQs.length > 0 && prevQs.every((q) => isQuestionAnswered(q, answers[q.id]));
      const prevVideoDone = completedVideoIds.includes(prev.videoId);
      prevDone = prevStudyDone && prevVideoDone;
    } else {
      prevDone = false;
    }
  }

  const unlocked = DEV_UNLOCK_ALL || (dateUnlocked && prevDone && !isDraft);

  const label = completed
    ? 'Đã xong cả bài'
    : !dateUnlocked && !DEV_UNLOCK_ALL
      ? `Mở ngày ${lesson.unlockDateDisplay}`
      : isDraft
        ? `Đang biên soạn · ${lesson.owner}`
        : !prevDone && !DEV_UNLOCK_ALL
          ? `Hoàn thành Bài ${lesson.index - 1} trước`
          : `${studyDone}/${studyTotal} câu · ${videoDone ? 'Đã xem video' : 'Sẵn sàng học'}`;

  return {
    completed,
    unlocked,
    dateUnlocked,
    isDraft,
    studyDone,
    studyTotal,
    videoDone,
    label,
  };
}

export type EvaluationStatus = 'correct' | 'review' | 'reflection' | 'unanswered';

export interface QuestionEvaluation {
  status: EvaluationStatus;
  label: string;
}

export function evaluateQuestion(
  q: BaseQuestion,
  ans: StudyAnswer | undefined,
): QuestionEvaluation {
  if (!isQuestionAnswered(q, ans)) {
    return { status: 'unanswered', label: 'Chưa trả lời' };
  }
  if (q.kind === 'reflection') {
    return { status: 'reflection', label: 'Chờ phản hồi' };
  }
  if (q.kind === 'choice' || q.kind === 'multi') {
    const selected = [...(ans?.selectedOptionIds ?? [])].sort();
    const expected = (q.options ?? [])
      .filter((o) => o.isCorrect)
      .map((o) => o.id)
      .sort();
    const match =
      selected.length === expected.length && selected.every((id, idx) => id === expected[idx]);
    return match
      ? { status: 'correct', label: 'Khớp ý văn bản' }
      : { status: 'review', label: 'Cần xem lại' };
  }
  if (q.kind === 'cloze') {
    const blanks = q.clozeBlanks ?? [];
    const filled = ans?.clozeFilled ?? [];
    const match = blanks.length > 0 && blanks.every((b, idx) => filled[idx] === b);
    return match
      ? { status: 'correct', label: 'Khớp câu gốc' }
      : { status: 'review', label: 'Cần xem lại' };
  }
  return { status: 'reflection', label: 'Suy ngẫm' };
}
