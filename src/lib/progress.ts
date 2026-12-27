import { ROADMAP_LESSONS, STUDY_QUESTIONS } from '../data/seedData';
import {
  CURRICULUM_LESSONS,
  isLessonDateUnlocked,
  type LessonTemplate,
} from '../data/curriculumTemplate';
import type { BaseQuestion, RoadmapLesson, StudyAnswer } from '../types';

/** Temporary preview switch — set back to false to re-enable strict sequential locking. */
export const DEV_UNLOCK_ALL = false;

const VI_WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

function getMondayStartMs(d: Date): number {
  const monOffset = (d.getDay() + 6) % 7; // Mon=0 .. Sun=6
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - monOffset).getTime();
}

/**
 * Ultra-minimal learner-facing unlock label (paired with a Lock icon in UI):
 * - 0 days            -> "Hôm nay"
 * - 1 day             -> "Ngày mai"
 * - 2..6 days         -> "N ngày"
 * - 7..13 days & next calendar week -> "T2 tuần sau" .. "CN tuần sau"
 * - > 13 days (or beyond next week):
 *     same year       -> "dd/mm"
 *     different year  -> "dd/mm/yyyy"
 */
export function formatUnlockCountdown(
  unlockDateIso: string,
  unlockDateDisplay: string,
  now: Date = new Date(),
): string {
  const match = unlockDateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return unlockDateDisplay;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const target = new Date(year, month - 1, day);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
  const weekDiff = Math.round(
    (getMondayStartMs(target) - getMondayStartMs(today)) / (7 * 86_400_000),
  );

  if (diffDays <= 0) return 'Hôm nay';
  if (diffDays === 1) return 'Ngày mai';
  if (diffDays <= 6) return `${diffDays} ngày`;
  if (diffDays <= 13 && weekDiff === 1) return `${VI_WEEKDAYS[target.getDay()]} tuần sau`;

  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return year === today.getFullYear() ? `${dd}/${mm}` : `${dd}/${mm}/${year}`;
}

export interface LessonViewerContext {
  role?: 'admin' | 'mod' | 'learner' | null;
  name?: string | null;
  email?: string | null;
  ownerGroupEmails?: Partial<Record<string, string>>;
}

/**
 * Returns true when `viewer` is a Mod assigned to author `lesson`
 * (checks `ownerEmail` first when mapped, falling back to `owner` name).
 */
export function isAssignedModLesson(
  lesson: { owner?: string; ownerEmail?: string | null } | undefined,
  viewer?: LessonViewerContext,
): boolean {
  if (!lesson || viewer?.role !== 'mod') return false;
  const mappedEmail =
    lesson.ownerEmail ??
    (lesson.owner ? viewer.ownerGroupEmails?.[lesson.owner] : undefined);
  if (mappedEmail && viewer.email) {
    return mappedEmail.trim().toLowerCase() === viewer.email.trim().toLowerCase();
  }
  if (lesson.owner && viewer.name) {
    return lesson.owner.trim().toLowerCase() === viewer.name.trim().toLowerCase();
  }
  return false;
}

/**
 * Staff preview bypass rules:
 * - Admin: bypass all locks on every lesson (ready or draft, any date).
 * - Mod & Learner: follow strict date, sequential, and draft locks on the learning path
 *   (Mods access their own assigned lessons via explicit "Biên soạn" / "Xem thử" actions).
 */
export function canBypassLessonLock(
  _lesson: { owner?: string; ownerEmail?: string | null } | undefined,
  viewer?: LessonViewerContext,
): boolean {
  if (DEV_UNLOCK_ALL) return true;
  return viewer?.role === 'admin';
}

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
  viewer?: LessonViewerContext,
): LessonProgress {
  const lessonIdx = ROADMAP_LESSONS.findIndex((l) => l.id === lesson.id);
  const curriculumEntry = CURRICULUM_LESSONS.find((c) => c.id === lesson.id);
  const bypassLock = canBypassLessonLock(curriculumEntry, viewer);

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

  const videoUnlocked = bypassLock || (unlocked && studyTotal > 0 && studyDone === studyTotal);
  const completed = studyTotal > 0 && studyDone === studyTotal && videoDone;

  const dateUnlocked = curriculumEntry ? isLessonDateUnlocked(curriculumEntry.unlockDate) : true;
  if (!dateUnlocked) {
    unlocked = false;
  }

  if (bypassLock) {
    unlocked = true;
  }

  const label = !dateUnlocked && !bypassLock && curriculumEntry
    ? formatUnlockCountdown(curriculumEntry.unlockDate, curriculumEntry.unlockDateDisplay)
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
  viewer?: LessonViewerContext,
): CurriculumLessonProgress {
  const dateUnlocked = isLessonDateUnlocked(lesson.unlockDate, now);
  const isDraft = lesson.status === 'draft';
  const bypassLock = canBypassLessonLock(lesson, viewer);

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

  const unlocked = bypassLock || (dateUnlocked && prevDone && !isDraft);

  const label = completed
    ? 'Đã xong cả bài'
    : !dateUnlocked && !bypassLock
      ? formatUnlockCountdown(lesson.unlockDate, lesson.unlockDateDisplay, now)
      : isDraft
        ? `Đang biên soạn · ${lesson.owner}`
        : !prevDone && !bypassLock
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
