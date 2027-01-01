import { ROADMAP_LESSONS, STUDY_QUESTIONS, VIDEO_QUESTIONS } from '../data/seedData';
import {
  CURRICULUM_LESSONS,
  isLessonDateUnlocked,
  type LessonTemplate,
} from '../data/curriculumTemplate';
import type { BaseQuestion, RoadmapLesson, StudyAnswer, SubmissionSnapshot } from '../types';
import {
  getEffectiveStudyQuestions,
  getEffectiveVideoQuestions,
  type LessonDraftOverride,
} from '../store/useAdminStore';

export function toLocalIsoDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface StageWindow {
  startDate: string;
  endDate: string;
  isEnded: boolean;
  isUpcoming: boolean;
  isActive: boolean;
}

function getDefaultStageBounds(
  stage: number,
  allLessons: LessonTemplate[] = CURRICULUM_LESSONS,
): { startDate: string; endDate: string } {
  const stageLessons = allLessons.filter((l) => l.stage === stage);
  const earliest = stageLessons.map((l) => l.unlockDate).filter(Boolean).sort()[0];
  if (!earliest) return { startDate: '', endDate: '' };
  const m = earliest.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return { startDate: earliest, endDate: '' };
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const monOffset = (d.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - monOffset);
  const sat = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 5);
  return {
    startDate: toLocalIsoDate(mon),
    endDate: toLocalIsoDate(sat),
  };
}

/**
 * Compute start/end window & status for a stage.
 * - Default window: Monday of the stage's week -> Saturday of the stage's week.
 * - `endDate` is inclusive (stage locks strictly after `endDate`).
 * - Admin overrides in `stageIntroOverrides[stage]` take precedence.
 */
export function getStageWindow(
  stage: number,
  stageIntroOverrides: Record<number, { startDate?: string; endDate?: string }> = {},
  allLessons: LessonTemplate[] = CURRICULUM_LESSONS,
  now: Date = new Date(),
): StageWindow {
  const ov = stageIntroOverrides[stage];
  const defaults = getDefaultStageBounds(stage, allLessons);
  const startDate = ov?.startDate?.trim() || defaults.startDate;
  const endDate = ov?.endDate?.trim() || defaults.endDate;
  const today = toLocalIsoDate(now);
  const isEnded = Boolean(endDate && today > endDate);
  const isUpcoming = Boolean(startDate && today < startDate);
  const isActive = !isEnded && !isUpcoming;
  return { startDate, endDate, isEnded, isUpcoming, isActive };
}

export function isLessonStageEnded(
  stage: number | undefined,
  stageIntroOverrides: Record<number, { startDate?: string; endDate?: string }> = {},
  allLessons: LessonTemplate[] = CURRICULUM_LESSONS,
  now: Date = new Date(),
): boolean {
  if (!stage || stage <= 0) return false;
  return getStageWindow(stage, stageIntroOverrides, allLessons, now).isEnded;
}

/**
 * Determine the learner's real active stage:
 * 1. First stage whose window is currently active (startDate <= today <= endDate)
 * 2. Else first stage that has not ended yet (`!isEnded`)
 * 3. Else the last available stage
 */
export function getCurrentActiveStage(
  stageIntroOverrides: Record<number, { startDate?: string; endDate?: string }> = {},
  allLessons: LessonTemplate[] = CURRICULUM_LESSONS,
  now: Date = new Date(),
): number {
  const stages = Array.from(new Set(allLessons.map((l) => l.stage))).sort((a, b) => a - b);
  if (stages.length === 0) return 1;
  const activeHit = stages.find((st) => getStageWindow(st, stageIntroOverrides, allLessons, now).isActive);
  if (activeHit !== undefined) return activeHit;
  const notEndedHit = stages.find((st) => !getStageWindow(st, stageIntroOverrides, allLessons, now).isEnded);
  if (notEndedHit !== undefined) return notEndedHit;
  return stages[stages.length - 1];
}

/** Temporary preview switch — set back to false to re-enable strict sequential locking. */
export const DEV_UNLOCK_ALL = false;

const VI_WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

function getMondayStartMs(d: Date): number {
  const monOffset = (d.getDay() + 6) % 7; // Mon=0 .. Sun=6
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - monOffset).getTime();
}

/**
 * Learner-facing unlock label (paired with a Lock icon in UI):
 * - Same week (Mon–Sun, weekDiff === 0):
 *     <= -3 days     -> "N ngày trước"
 *     -2 / -1 / 0    -> "Hôm trước" / "Hôm qua" / "Hôm nay"
 *     +1 / +2        -> "Ngày mai" / "Ngày mốt"
 *     >= +3 days     -> "T2 tuần này" .. "CN tuần này"
 * - Next week (+1)   -> "T2 tuần sau" .. "CN tuần sau"
 * - Prev week (-1)   -> "T2 tuần trước" .. "CN tuần trước"
 * - Earlier (<= -2w) -> "N ngày trước"
 * - Later (>= +2w)   -> "dd/mm" (or "dd/mm/yyyy" if different year)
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
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  const weekDiff = Math.round(
    (getMondayStartMs(target) - getMondayStartMs(today)) / (7 * 86_400_000),
  );

  if (weekDiff === 0) {
    if (diffDays <= -3) return `${Math.abs(diffDays)} ngày trước`;
    if (diffDays === -2) return 'Hôm trước';
    if (diffDays === -1) return 'Hôm qua';
    if (diffDays === 0) return 'Hôm nay';
    if (diffDays === 1) return 'Ngày mai';
    if (diffDays === 2) return 'Ngày mốt';
    return `${VI_WEEKDAYS[target.getDay()]} tuần này`;
  }
  if (weekDiff === 1) return `${VI_WEEKDAYS[target.getDay()]} tuần sau`;
  if (weekDiff === -1) return `${VI_WEEKDAYS[target.getDay()]} tuần trước`;
  if (diffDays < 0) return `${Math.abs(diffDays)} ngày trước`;

  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  return year === today.getFullYear() ? `${dd}/${mm}` : `${dd}/${mm}/${year}`;
}

export function formatStageEndCountdown(
  endDateIso: string | undefined,
  now: Date = new Date(),
): string | null {
  if (!endDateIso) return null;
  const match = endDateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const target = new Date(year, month - 1, day);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (diffDays < 0) return null;
  if (diffDays === 0) return 'Đóng chặng hôm nay';
  if (diffDays === 1) return 'Còn 1 ngày nữa đóng chặng';
  return `Còn ${diffDays} ngày nữa đóng chặng`;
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
 * - Admin & Mod: bypass all locks (date, sequential, draft, and video) for smooth review & authoring.
 * - Learner: follow strict date, sequential, and draft locks on the learning path.
 */
export function canBypassLessonLock(
  _lesson: { owner?: string; ownerEmail?: string | null } | undefined,
  viewer?: LessonViewerContext,
): boolean {
  if (DEV_UNLOCK_ALL) return true;
  return viewer?.role === 'admin' || viewer?.role === 'mod';
}

export const OBSERVATION_TOTAL_POINTS = 10;
export const REFLECTION_TOTAL_POINTS = 20;
export const APPLICATION_BONUS_POINTS = 5;

export function isOptionalQuestion(q: BaseQuestion): boolean {
  return Boolean(q.optional || q.section === 'application');
}

export function formatPoints(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function computeQuestionPoints(
  questions: BaseQuestion[],
  kind: 'study' | 'video',
): Record<string, { points: number; isBonus: boolean }> {
  const map: Record<string, { points: number; isBonus: boolean }> = {};
  if (kind === 'study') {
    for (const q of questions) {
      map[q.id] = { points: OBSERVATION_TOTAL_POINTS, isBonus: false };
    }
    return map;
  }
  for (const q of questions) {
    if (isOptionalQuestion(q)) {
      map[q.id] = { points: APPLICATION_BONUS_POINTS, isBonus: true };
    } else {
      map[q.id] = { points: REFLECTION_TOTAL_POINTS, isBonus: false };
    }
  }
  return map;
}

export function scoreSubmission(params: {
  kind: 'study' | 'video';
  questions: BaseQuestion[];
  answers: Record<string, StudyAnswer>;
}): {
  maxPoints: number;
  bonusMaxPoints: number;
  autoScore: number;
  bonusEarned: number;
  pendingManualPoints: number;
} {
  const pointMap = computeQuestionPoints(params.questions, params.kind);
  let maxPoints = 0;
  let bonusMaxPoints = 0;
  let autoScore = 0;
  let bonusEarned = 0;
  let pendingManualPoints = 0;

  for (const q of params.questions) {
    const entry = pointMap[q.id];
    if (!entry) continue;
    if (entry.isBonus) {
      bonusMaxPoints += entry.points;
      if (isQuestionAnswered(q, params.answers[q.id])) {
        bonusEarned += entry.points;
      }
      continue;
    }
    maxPoints += entry.points;
    const ev = evaluateQuestion(q, params.answers[q.id]);
    if (ev.status === 'correct') {
      autoScore += entry.points;
    } else if (ev.status === 'reflection') {
      pendingManualPoints += entry.points;
    }
  }

  const r = (n: number) => Math.round(n * 10) / 10;
  return {
    maxPoints: r(maxPoints),
    bonusMaxPoints: r(bonusMaxPoints),
    autoScore: r(autoScore),
    bonusEarned: r(bonusEarned),
    pendingManualPoints: r(pendingManualPoints),
  };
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
  videoWatched: boolean;
  videoQDone: number;
  videoQTotal: number;
  firstUnansweredQuestionId: string | null;
  label: string;
}

export function getLessonProgress(
  lesson: RoadmapLesson,
  answers: Record<string, StudyAnswer>,
  completedVideoIds: string[],
  viewer?: LessonViewerContext,
  overrides?: Record<string, LessonDraftOverride>,
  videoAnswers?: Record<string, StudyAnswer>,
  answeredIds?: { study?: string[]; video?: string[] },
): LessonProgress {
  const studyIdSet = answeredIds?.study ? new Set(answeredIds.study) : null;
  const videoIdSet = answeredIds?.video ? new Set(answeredIds.video) : null;
  const isStudyAnswered = (q: Parameters<typeof isQuestionAnswered>[0]) =>
    isQuestionAnswered(q, answers[q.id]) || Boolean(studyIdSet?.has(q.id));
  const isVideoAnswered = (q: Parameters<typeof isQuestionAnswered>[0]) =>
    (videoAnswers ? isQuestionAnswered(q, videoAnswers[q.id]) : false) ||
    Boolean(videoIdSet?.has(q.id));

  const lessonIdx = ROADMAP_LESSONS.findIndex((l) => l.id === lesson.id);
  const curriculumEntry = CURRICULUM_LESSONS.find((c) => c.id === lesson.id);
  const bypassLock = canBypassLessonLock(curriculumEntry, viewer);

  let unlocked = true;
  if (lessonIdx > 0) {
    const prev = ROADMAP_LESSONS[lessonIdx - 1];
    const prevQs = overrides
      ? getEffectiveStudyQuestions(prev.chapterId, prev.id, overrides)
      : STUDY_QUESTIONS.filter((q) => q.chapterId === prev.chapterId);
    const prevStudyDone =
      prevQs.length > 0 && prevQs.every((q) => isStudyAnswered(q));
    const prevVideoQs = (
      overrides
        ? getEffectiveVideoQuestions(prev.videoId, prev.id, overrides)
        : VIDEO_QUESTIONS.filter((q) => q.videoId === prev.videoId)
    ).filter((q) => !isOptionalQuestion(q));
    const prevVideoWatched = completedVideoIds.includes(prev.videoId);
    const prevVideoQDone = videoAnswers || videoIdSet
      ? prevVideoQs.filter((q) => isVideoAnswered(q)).length
      : prevVideoWatched
        ? prevVideoQs.length
        : 0;
    const prevVideoDone =
      prevVideoWatched && (prevVideoQs.length === 0 || prevVideoQDone === prevVideoQs.length);
    unlocked = prevStudyDone && prevVideoDone;
  }

  const questions = overrides
    ? getEffectiveStudyQuestions(lesson.chapterId, lesson.id, overrides)
    : STUDY_QUESTIONS.filter((q) => q.chapterId === lesson.chapterId);
  const studyTotal = questions.length;
  const firstUnanswered = questions.find((q) => !isStudyAnswered(q));
  const studyDone = questions.filter((q) => isStudyAnswered(q)).length;
  const videoQs = (
    overrides
      ? getEffectiveVideoQuestions(lesson.videoId, lesson.id, overrides)
      : VIDEO_QUESTIONS.filter((q) => q.videoId === lesson.videoId)
  ).filter((q) => !isOptionalQuestion(q));
  const videoQTotal = videoQs.length;
  const videoWatched = completedVideoIds.includes(lesson.videoId);
  const videoQDone = videoAnswers || videoIdSet
    ? videoQs.filter((q) => isVideoAnswered(q)).length
    : videoWatched
      ? videoQTotal
      : 0;
  const videoDone = videoWatched && (videoQTotal === 0 || videoQDone === videoQTotal);

  const effectiveUnlockDate = overrides?.[lesson.id]?.unlockDate ?? curriculumEntry?.unlockDate;
  const dateUnlocked = effectiveUnlockDate ? isLessonDateUnlocked(effectiveUnlockDate) : true;
  if (!dateUnlocked) {
    unlocked = false;
  }

  if (bypassLock) {
    unlocked = true;
  }

  const videoUnlocked = bypassLock || (unlocked && studyTotal > 0 && studyDone === studyTotal);
  const completed = studyTotal > 0 && studyDone === studyTotal && videoDone;

  const label = !dateUnlocked && !bypassLock && effectiveUnlockDate
    ? formatUnlockCountdown(
        effectiveUnlockDate,
        curriculumEntry?.unlockDateDisplay ?? effectiveUnlockDate,
      )
    : !unlocked
      ? `Hoàn thành Bài ${lesson.index - 1} để mở khóa`
      : completed
        ? 'Đã xong cả bài'
        : !videoUnlocked
          ? `Còn ${studyTotal - studyDone} thẻ để mở Video`
          : videoWatched && videoQTotal > 0 && videoQDone < videoQTotal
            ? `Đã xem video · còn ${videoQTotal - videoQDone} thẻ hỏi`
            : 'Đã mở Video · xem và hoàn thành thẻ hỏi';

  return {
    completed,
    unlocked,
    videoUnlocked,
    studyDone,
    studyTotal,
    videoDone,
    videoWatched,
    videoQDone,
    videoQTotal,
    firstUnansweredQuestionId: firstUnanswered?.id ?? null,
    label,
  };
}

export function countCompletedLessons(
  answers: Record<string, StudyAnswer>,
  completedVideoIds: string[],
  overrides?: Record<string, LessonDraftOverride>,
  videoAnswers?: Record<string, StudyAnswer>,
  allLessons: LessonTemplate[] = CURRICULUM_LESSONS,
  submittedStudyChapterIds?: string[],
  submittedVideoIds?: string[],
): number {
  return allLessons.filter(
    (l) =>
      getCurriculumLessonProgress(
        l,
        answers,
        completedVideoIds,
        undefined,
        undefined,
        overrides,
        allLessons,
        videoAnswers,
        undefined,
        submittedStudyChapterIds,
        submittedVideoIds,
      ).completed,
  ).length;
}

export function getUnlockedVideos(
  answers: Record<string, StudyAnswer>,
  completedVideoIds: string[],
  viewer?: LessonViewerContext,
  overrides?: Record<string, LessonDraftOverride>,
  videoAnswers?: Record<string, StudyAnswer>,
): RoadmapLesson[] {
  return ROADMAP_LESSONS.filter(
    (l) =>
      getLessonProgress(l, answers, completedVideoIds, viewer, overrides, videoAnswers)
        .videoUnlocked,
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
  videoWatched: boolean;
  videoQDone: number;
  videoQTotal: number;
  label: string;
}

export function buildSubmissionSnapshot(params: {
  kind: 'study' | 'video';
  targetId: string;
  lessonId?: string;
  questions: BaseQuestion[];
  answers: Record<string, StudyAnswer>;
}): SubmissionSnapshot {
  const clonedQuestions = params.questions.map((q) => ({
    ...q,
    ...(q.options ? { options: q.options.map((o) => ({ ...o })) } : {}),
    ...(q.clozeBlanks ? { clozeBlanks: [...q.clozeBlanks] } : {}),
    ...(q.clozeBank ? { clozeBank: [...q.clozeBank] } : {}),
  }));
  const clonedAnswers: Record<string, StudyAnswer> = {};
  let gradedCount = 0;
  let correctCount = 0;
  let reflectionCount = 0;

  for (const q of clonedQuestions) {
    const rawAns = params.answers[q.id];
    if (rawAns) {
      clonedAnswers[q.id] = {
        ...rawAns,
        citations: (rawAns.citations ?? []).map((c) => ({ ...c })),
        ...(rawAns.selectedOptionIds ? { selectedOptionIds: [...rawAns.selectedOptionIds] } : {}),
        ...(rawAns.clozeFilled ? { clozeFilled: [...rawAns.clozeFilled] } : {}),
      };
    }
    const ev = evaluateQuestion(q, rawAns);
    if (ev.status === 'correct' || ev.status === 'review') {
      gradedCount += 1;
      if (ev.status === 'correct') correctCount += 1;
    } else if (ev.status === 'reflection') {
      reflectionCount += 1;
    }
  }

  const score = scoreSubmission({
    kind: params.kind,
    questions: clonedQuestions,
    answers: clonedAnswers,
  });

  return {
    kind: params.kind,
    targetId: params.targetId,
    ...(params.lessonId ? { lessonId: params.lessonId } : {}),
    submittedAt: Date.now(),
    questions: clonedQuestions,
    answers: clonedAnswers,
    summary: { gradedCount, correctCount, reflectionCount, ...score },
    review: { status: 'pending' },
  };
}

export function getCurriculumLessonProgress(
  lesson: LessonTemplate,
  answers: Record<string, StudyAnswer>,
  completedVideoIds: string[],
  now: Date = new Date(),
  viewer?: LessonViewerContext,
  overrides?: Record<string, LessonDraftOverride>,
  allLessons: LessonTemplate[] = CURRICULUM_LESSONS,
  videoAnswers?: Record<string, StudyAnswer>,
  stageIntroOverrides?: Record<number, { startDate?: string; endDate?: string }>,
  submittedStudyChapterIds?: string[],
  submittedVideoIds?: string[],
  answeredIds?: { study?: string[]; video?: string[] },
): CurriculumLessonProgress {
  const studyIdSet = answeredIds?.study ? new Set(answeredIds.study) : null;
  const videoIdSet = answeredIds?.video ? new Set(answeredIds.video) : null;
  const isStudyAnswered = (q: Parameters<typeof isQuestionAnswered>[0]) =>
    isQuestionAnswered(q, answers[q.id]) || Boolean(studyIdSet?.has(q.id));
  const isVideoAnswered = (q: Parameters<typeof isQuestionAnswered>[0]) =>
    (videoAnswers ? isQuestionAnswered(q, videoAnswers[q.id]) : false) ||
    Boolean(videoIdSet?.has(q.id));

  const dateUnlocked = isLessonDateUnlocked(lesson.unlockDate, now);
  const isDraft = lesson.status === 'draft';
  const bypassLock = canBypassLessonLock(lesson, viewer);

  const questions = lesson.chapterId
    ? overrides
      ? getEffectiveStudyQuestions(lesson.chapterId, lesson.id, overrides)
      : STUDY_QUESTIONS.filter((q) => q.chapterId === lesson.chapterId)
    : [];
  const studyTotal = questions.length > 0 ? questions.length : lesson.studyQuestionSlots.length;
  const studySubmitted = Boolean(
    lesson.chapterId && submittedStudyChapterIds?.includes(lesson.chapterId),
  );
  const rawStudyDone = questions.filter((q) => isStudyAnswered(q)).length;
  const studyDone = studySubmitted ? Math.max(rawStudyDone, studyTotal) : rawStudyDone;
  const videoQs = (
    overrides
      ? getEffectiveVideoQuestions(lesson.videoId, lesson.id, overrides)
      : VIDEO_QUESTIONS.filter((q) => q.videoId === lesson.videoId)
  ).filter((q) => !isOptionalQuestion(q));
  const videoQTotal = videoQs.length;
  const videoSubmitted = Boolean(submittedVideoIds?.includes(lesson.videoId));
  const videoWatched = completedVideoIds.includes(lesson.videoId) || videoSubmitted;
  const rawVideoQDone = videoAnswers || videoIdSet
    ? videoQs.filter((q) => isVideoAnswered(q)).length
    : videoWatched
      ? videoQTotal
      : 0;
  const videoQDone = videoSubmitted ? Math.max(rawVideoQDone, videoQTotal) : rawVideoQDone;
  const videoDone = videoSubmitted || (videoWatched && (videoQTotal === 0 || videoQDone === videoQTotal));
  const completed =
    !isDraft &&
    (studySubmitted || (questions.length > 0 && rawStudyDone === questions.length)) &&
    videoDone;

  let prevDone = true;
  if (lesson.index > 1) {
    const prev =
      allLessons.find((l) => l.index === lesson.index - 1) ?? CURRICULUM_LESSONS[lesson.index - 2];
    if (prev && prev.status === 'ready' && prev.chapterId) {
      const prevQs = overrides
        ? getEffectiveStudyQuestions(prev.chapterId, prev.id, overrides)
        : STUDY_QUESTIONS.filter((q) => q.chapterId === prev.chapterId);
      const prevStudySubmitted = Boolean(submittedStudyChapterIds?.includes(prev.chapterId));
      const prevStudyDone =
        prevStudySubmitted ||
        (prevQs.length > 0 && prevQs.every((q) => isStudyAnswered(q)));
      const prevVideoQs = overrides
        ? getEffectiveVideoQuestions(prev.videoId, prev.id, overrides)
        : VIDEO_QUESTIONS.filter((q) => q.videoId === prev.videoId);
      const prevVideoSubmitted = Boolean(submittedVideoIds?.includes(prev.videoId));
      const prevVideoWatched = completedVideoIds.includes(prev.videoId) || prevVideoSubmitted;
      const prevVideoQDone = videoAnswers || videoIdSet
        ? prevVideoQs.filter((q) => isVideoAnswered(q)).length
        : prevVideoWatched
          ? prevVideoQs.length
          : 0;
      const prevVideoDone =
        prevVideoSubmitted ||
        (prevVideoWatched && (prevVideoQs.length === 0 || prevVideoQDone === prevVideoQs.length));
      prevDone = prevStudyDone && prevVideoDone;
    } else {
      prevDone = false;
    }
  }

  const stageWindow = stageIntroOverrides
    ? getStageWindow(lesson.stage, stageIntroOverrides, allLessons, now)
    : null;
  const stageUpcoming = Boolean(stageWindow?.isUpcoming);

  const unlocked = bypassLock || (dateUnlocked && !stageUpcoming && prevDone && !isDraft);

  const label = completed
    ? 'Đã xong cả bài'
    : stageUpcoming && !bypassLock && stageWindow?.startDate
      ? `Chặng ${lesson.stage} sẽ mở vào ${formatUnlockCountdown(stageWindow.startDate, stageWindow.startDate, now)}`
      : !dateUnlocked && !bypassLock
        ? formatUnlockCountdown(lesson.unlockDate, lesson.unlockDateDisplay, now)
        : isDraft
          ? `Đang biên soạn · ${lesson.owner}`
          : !prevDone && !bypassLock
            ? `Hoàn thành Bài ${lesson.index - 1} trước`
            : `${studyDone}/${studyTotal} câu · ${
                videoDone
                  ? 'Xong video'
                  : videoWatched && videoQTotal > 0
                    ? `Video ${videoQDone}/${videoQTotal} thẻ`
                    : videoWatched
                      ? 'Đã xem video'
                      : 'Sẵn sàng học'
              }`;

  return {
    completed,
    unlocked,
    dateUnlocked,
    isDraft,
    studyDone,
    studyTotal,
    videoDone,
    videoWatched,
    videoQDone,
    videoQTotal,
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
