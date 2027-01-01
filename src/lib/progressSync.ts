import { awsApi, isAwsApiConfigured } from './apiClient';
import { getSavedCognitoSession, isAwsConfigured } from './awsAuth';
import { registerProgressFlushHook, useAppStore } from '../store/useAppStore';
import type { StudyAnswer, SubmissionSnapshot } from '../types';

// Lean STUDY_STATE index: full answer text lives in per-lesson DRAFT#<lessonId> items,
// and immutable submitted snapshots live in SUBMISSION#study|video:<id> items.
const SYNC_KEYS = [
  'activeLessonId',
  'highlights',
  'completedVideoIds',
  'submittedStudyChapterIds',
  'submittedVideoIds',
  'answeredStudyQIds',
  'answeredVideoQIds',
  'completedRewindStages',
  'rewindAnchorsByStage',
  'rewindAnchor',
  'studyStateUpdatedAt',
] as const;

type SyncKey = (typeof SYNC_KEYS)[number];

interface DraftBucket {
  answers: Record<string, StudyAnswer>;
  videoAnswers: Record<string, StudyAnswer>;
}

const VALID_ID_RE = /^[A-Za-z0-9_-]{1,100}$/;

let activeUnsub: (() => void) | null = null;
let debounceTimer: number | null = null;
let isHydrating = false;
let pendingPatch: Record<string, unknown> = {};
let pendingDrafts = new Map<string, DraftBucket>();
let draftBuckets = new Map<string, DraftBucket>();
let loadedLessonKeys = new Set<string>();
let inFlightLessons = new Map<string, Promise<void>>();
let reflectionsLoaded = false;
let inFlightReflections: Promise<void> | null = null;
let owningEmail: string | null = null;
let pagehideHandler: (() => void) | null = null;
let visibilityChangeHandler: (() => void) | null = null;
let syncGeneration = 0;

function snapshotKey(state: ReturnType<typeof useAppStore.getState>, key: SyncKey): string {
  return JSON.stringify(state[key] ?? null);
}

function hasAnswerContent(ans: StudyAnswer | undefined): boolean {
  if (!ans || typeof ans !== 'object') return false;
  if (typeof ans.text === 'string' && ans.text.trim().length > 0) return true;
  if (Array.isArray(ans.selectedOptionIds) && ans.selectedOptionIds.length > 0) return true;
  if (Array.isArray(ans.clozeFilled) && ans.clozeFilled.some((v) => typeof v === 'string' && v.trim().length > 0)) {
    return true;
  }
  return false;
}

function mergeAnswerMaps(
  localMap: Record<string, StudyAnswer>,
  remoteMap: Record<string, StudyAnswer>,
  localUpdatedAt: number,
  remoteUpdatedAt: number,
): Record<string, StudyAnswer> {
  const localNewer = localUpdatedAt > 0 && localUpdatedAt > remoteUpdatedAt;
  const remoteStrictlyNewer = localUpdatedAt > 0 && remoteUpdatedAt > localUpdatedAt;
  const merged: Record<string, StudyAnswer> = {};

  for (const [qId, localAns] of Object.entries(localMap)) {
    if (remoteStrictlyNewer && (localAns?.updatedAt ?? 0) <= remoteUpdatedAt) {
      continue;
    }
    merged[qId] = localAns;
  }

  for (const [qId, remoteAns] of Object.entries(remoteMap)) {
    if (!remoteAns || typeof remoteAns !== 'object') continue;
    const remoteEntryTs = typeof remoteAns.updatedAt === 'number' ? remoteAns.updatedAt : 0;
    const localAns = merged[qId];
    const localEntryTs = typeof localAns?.updatedAt === 'number' ? localAns.updatedAt : 0;

    if (localNewer) {
      if (remoteEntryTs > Math.max(localEntryTs, localUpdatedAt)) {
        merged[qId] = remoteAns;
      }
    } else if (!localAns || remoteEntryTs >= localEntryTs) {
      merged[qId] = remoteAns;
    }
  }

  return merged;
}

function getOrCreateDraftBucket(lessonId: string): DraftBucket {
  let b = draftBuckets.get(lessonId);
  if (!b) {
    b = { answers: {}, videoAnswers: {} };
    draftBuckets.set(lessonId, b);
  }
  return b;
}

function flushPendingPatch(): void {
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
    debounceTimer = null;
  }

  const activeEmail = getSavedCognitoSession()?.email?.trim().toLowerCase() || null;
  if (owningEmail && activeEmail && activeEmail !== owningEmail) {
    pendingPatch = {};
    pendingDrafts.clear();
    return;
  }

  const myGen = syncGeneration;

  // 1. Flush lean STUDY_STATE patch
  if (Object.keys(pendingPatch).length > 0) {
    const sentEntries = { ...pendingPatch };
    pendingPatch = {};
    const localTs = useAppStore.getState().studyStateUpdatedAt ?? 0;
    const payload = {
      itemKey: 'STUDY_STATE',
      ...sentEntries,
      studyStateUpdatedAt: Math.max(localTs, Date.now()),
    };

    awsApi.saveProgress(payload).catch(() => {
      if (myGen !== syncGeneration || !activeUnsub) return;
      const currentEmail = getSavedCognitoSession()?.email?.trim().toLowerCase() || null;
      if (owningEmail && currentEmail && currentEmail !== owningEmail) return;
      for (const [k, v] of Object.entries(sentEntries)) {
        if (!(k in pendingPatch)) {
          pendingPatch[k] = v;
        }
      }
      if (!debounceTimer && (Object.keys(pendingPatch).length > 0 || pendingDrafts.size > 0)) {
        debounceTimer = window.setTimeout(() => {
          debounceTimer = null;
          flushPendingPatch();
        }, 3000);
      }
    });
  }

  // 2. Flush dirty per-lesson DRAFT#<lessonId> items
  if (pendingDrafts.size > 0) {
    const draftsToSend = Array.from(pendingDrafts.entries());
    pendingDrafts.clear();
    for (const [lessonId, bucket] of draftsToSend) {
      if (!VALID_ID_RE.test(lessonId)) continue;
      awsApi
        .saveProgress({
          itemKey: `DRAFT#${lessonId}`,
          lessonId,
          answers: bucket.answers,
          videoAnswers: bucket.videoAnswers,
          draftUpdatedAt: Date.now(),
        })
        .catch(() => {
          if (myGen !== syncGeneration || !activeUnsub) return;
          const currentEmail = getSavedCognitoSession()?.email?.trim().toLowerCase() || null;
          if (owningEmail && currentEmail && currentEmail !== owningEmail) return;
          if (!pendingDrafts.has(lessonId)) {
            pendingDrafts.set(lessonId, bucket);
          }
          if (!debounceTimer && pendingDrafts.size > 0) {
            debounceTimer = window.setTimeout(() => {
              debounceTimer = null;
              flushPendingPatch();
            }, 3000);
          }
        });
    }
  }
}

/**
 * Immediately flush any pending progress & draft changes to DynamoDB.
 */
export function flushProgressSyncNow(): void {
  flushPendingPatch();
}

/**
 * Stop active progress sync, clear timers, remove lifecycle listeners, and discard pending state.
 */
export function stopProgressSync(): void {
  syncGeneration += 1;
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (activeUnsub) {
    activeUnsub();
    activeUnsub = null;
  }
  if (pagehideHandler) {
    window.removeEventListener('pagehide', pagehideHandler);
    pagehideHandler = null;
  }
  if (visibilityChangeHandler) {
    document.removeEventListener('visibilitychange', visibilityChangeHandler);
    visibilityChangeHandler = null;
  }
  pendingPatch = {};
  pendingDrafts.clear();
  draftBuckets.clear();
  loadedLessonKeys.clear();
  inFlightLessons.clear();
  reflectionsLoaded = false;
  inFlightReflections = null;
  owningEmail = null;
  registerProgressFlushHook(null);
}

/**
 * Hydrate learner progress from DynamoDB items:
 * - `STUDY_STATE` (lean index + backward-compatible legacy fields)
 * - `DRAFT#<lessonId>` (per-lesson draft answers)
 * - `SUBMISSION#study|video:<id>` (immutable submitted snapshots)
 */
export function hydrateStudyStateFromItems(items: Record<string, unknown>[]): void {
  const remote = items.find((it) => it.itemKey === 'STUDY_STATE');
  const draftItems = items.filter(
    (it) => typeof it.itemKey === 'string' && it.itemKey.startsWith('DRAFT#'),
  );
  const submissionItems = items.filter(
    (it) => typeof it.itemKey === 'string' && it.itemKey.startsWith('SUBMISSION#'),
  );
  if (!remote && draftItems.length === 0 && submissionItems.length === 0) return;

  isHydrating = true;
  try {
    const local = useAppStore.getState();
    const patch: Record<string, unknown> = {};
    const remoteUpdatedAt =
      typeof remote?.studyStateUpdatedAt === 'number' ? remote.studyStateUpdatedAt : 0;
    const localUpdatedAt =
      typeof local.studyStateUpdatedAt === 'number' ? local.studyStateUpdatedAt : 0;
    const localNewer = localUpdatedAt > 0 && localUpdatedAt > remoteUpdatedAt;
    const remoteStrictlyNewer = localUpdatedAt > 0 && remoteUpdatedAt > localUpdatedAt;

    // 1. Hydrate per-lesson SUBMISSION#* items (fallback to legacy STUDY_STATE.submissionSnapshots)
    if (
      submissionItems.length > 0 ||
      (remote?.submissionSnapshots &&
        typeof remote.submissionSnapshots === 'object' &&
        !Array.isArray(remote.submissionSnapshots))
    ) {
      const mergedSnaps: Record<string, SubmissionSnapshot> = remoteStrictlyNewer
        ? {}
        : { ...local.submissionSnapshots };
      if (
        remote?.submissionSnapshots &&
        typeof remote.submissionSnapshots === 'object' &&
        !Array.isArray(remote.submissionSnapshots)
      ) {
        for (const [k, snap] of Object.entries(
          remote.submissionSnapshots as Record<string, SubmissionSnapshot>,
        )) {
          if (!snap || typeof snap !== 'object') continue;
          const prev = mergedSnaps[k];
          if (!prev || (snap.submittedAt ?? 0) >= (prev.submittedAt ?? 0)) {
            mergedSnaps[k] = snap;
          }
        }
      }
      for (const it of submissionItems) {
        const rawKey = String(it.itemKey).slice('SUBMISSION#'.length);
        if (!rawKey) continue;
        const snap: SubmissionSnapshot = {
          kind: it.kind === 'video' ? 'video' : 'study',
          targetId:
            typeof it.targetId === 'string'
              ? it.targetId
              : rawKey.split(':').slice(1).join(':'),
          ...(typeof it.lessonId === 'string' ? { lessonId: it.lessonId } : {}),
          submittedAt: typeof it.submittedAt === 'number' ? it.submittedAt : 0,
          questions: Array.isArray(it.questions)
            ? (it.questions as SubmissionSnapshot['questions'])
            : [],
          answers:
            it.answers && typeof it.answers === 'object' && !Array.isArray(it.answers)
              ? (it.answers as SubmissionSnapshot['answers'])
              : {},
          summary:
            it.summary && typeof it.summary === 'object' && !Array.isArray(it.summary)
              ? (it.summary as SubmissionSnapshot['summary'])
              : { gradedCount: 0, correctCount: 0, reflectionCount: 0 },
          ...(it.review && typeof it.review === 'object'
            ? { review: it.review as SubmissionSnapshot['review'] }
            : {}),
        };
        const prev = mergedSnaps[rawKey];
        if (!prev || snap.submittedAt >= (prev.submittedAt ?? 0)) {
          mergedSnaps[rawKey] = snap;
        }
      }
      if (!localNewer || submissionItems.length > 0) {
        patch.submissionSnapshots = mergedSnaps;
      }
    }

    // 2. Hydrate answers / videoAnswers from legacy STUDY_STATE + per-lesson DRAFT#* items
    let nextAnswers = local.answers;
    let nextVideoAnswers = local.videoAnswers;
    let answersChanged = false;
    let videoAnswersChanged = false;

    if (remote?.answers && typeof remote.answers === 'object') {
      nextAnswers = mergeAnswerMaps(
        nextAnswers,
        remote.answers as Record<string, StudyAnswer>,
        localUpdatedAt,
        remoteUpdatedAt,
      );
      answersChanged = true;
    }
    if (remote?.videoAnswers && typeof remote.videoAnswers === 'object') {
      nextVideoAnswers = mergeAnswerMaps(
        nextVideoAnswers,
        remote.videoAnswers as Record<string, StudyAnswer>,
        localUpdatedAt,
        remoteUpdatedAt,
      );
      videoAnswersChanged = true;
    }

    for (const d of draftItems) {
      const lessonId =
        typeof d.lessonId === 'string' && d.lessonId.trim()
          ? d.lessonId.trim()
          : String(d.itemKey).slice('DRAFT#'.length);
      const bucket = getOrCreateDraftBucket(lessonId);
      const draftTs = typeof d.draftUpdatedAt === 'number' ? d.draftUpdatedAt : 0;
      if (d.answers && typeof d.answers === 'object' && !Array.isArray(d.answers)) {
        const remoteAns = d.answers as Record<string, StudyAnswer>;
        bucket.answers = { ...remoteAns };
        nextAnswers = mergeAnswerMaps(nextAnswers, remoteAns, 0, draftTs);
        answersChanged = true;
      }
      if (d.videoAnswers && typeof d.videoAnswers === 'object' && !Array.isArray(d.videoAnswers)) {
        const remoteVidAns = d.videoAnswers as Record<string, StudyAnswer>;
        bucket.videoAnswers = { ...remoteVidAns };
        nextVideoAnswers = mergeAnswerMaps(nextVideoAnswers, remoteVidAns, 0, draftTs);
        videoAnswersChanged = true;
      }
    }

    if (answersChanged) patch.answers = nextAnswers;
    if (videoAnswersChanged) patch.videoAnswers = nextVideoAnswers;

    // 3. Hydrate lean STUDY_STATE index fields
    if (remote && !localNewer) {
      if (remote.highlights && typeof remote.highlights === 'object') {
        patch.highlights = remoteStrictlyNewer
          ? { ...(remote.highlights as Record<string, boolean>) }
          : {
              ...local.highlights,
              ...(remote.highlights as Record<string, boolean>),
            };
      }
      if (Array.isArray(remote.completedVideoIds)) {
        patch.completedVideoIds = remoteStrictlyNewer
          ? Array.from(new Set(remote.completedVideoIds as string[]))
          : Array.from(
              new Set([...local.completedVideoIds, ...(remote.completedVideoIds as string[])]),
            );
      }
      if (Array.isArray(remote.submittedStudyChapterIds)) {
        patch.submittedStudyChapterIds = remoteStrictlyNewer
          ? Array.from(new Set(remote.submittedStudyChapterIds as string[]))
          : Array.from(
              new Set([
                ...local.submittedStudyChapterIds,
                ...(remote.submittedStudyChapterIds as string[]),
              ]),
            );
      }
      if (Array.isArray(remote.submittedVideoIds)) {
        patch.submittedVideoIds = remoteStrictlyNewer
          ? Array.from(new Set(remote.submittedVideoIds as string[]))
          : Array.from(
              new Set([...local.submittedVideoIds, ...(remote.submittedVideoIds as string[])]),
            );
      }
      if (Array.isArray(remote.answeredStudyQIds)) {
        patch.answeredStudyQIds = remoteStrictlyNewer
          ? Array.from(new Set(remote.answeredStudyQIds as string[]))
          : Array.from(
              new Set([...local.answeredStudyQIds, ...(remote.answeredStudyQIds as string[])]),
            );
      }
      if (Array.isArray(remote.answeredVideoQIds)) {
        patch.answeredVideoQIds = remoteStrictlyNewer
          ? Array.from(new Set(remote.answeredVideoQIds as string[]))
          : Array.from(
              new Set([...local.answeredVideoQIds, ...(remote.answeredVideoQIds as string[])]),
            );
      }
      if (Array.isArray(remote.completedRewindStages)) {
        patch.completedRewindStages = remoteStrictlyNewer
          ? Array.from(new Set(remote.completedRewindStages as number[]))
          : Array.from(
              new Set([
                ...local.completedRewindStages,
                ...(remote.completedRewindStages as number[]),
              ]),
            );
      }
      if (remote.rewindAnchorsByStage && typeof remote.rewindAnchorsByStage === 'object') {
        patch.rewindAnchorsByStage = remoteStrictlyNewer
          ? { ...(remote.rewindAnchorsByStage as typeof local.rewindAnchorsByStage) }
          : {
              ...local.rewindAnchorsByStage,
              ...(remote.rewindAnchorsByStage as typeof local.rewindAnchorsByStage),
            };
      }
      if (remote.rewindAnchor && typeof remote.rewindAnchor === 'object' && !local.rewindAnchor) {
        patch.rewindAnchor = remote.rewindAnchor;
      }
      if (typeof remote.activeLessonId === 'string' && remote.activeLessonId.trim()) {
        patch.activeLessonId = remote.activeLessonId;
      }
      if (remoteUpdatedAt > localUpdatedAt) {
        patch.studyStateUpdatedAt = remoteUpdatedAt;
      }
    }

    if (Object.keys(patch).length > 0) {
      useAppStore.setState(patch);
    }
  } finally {
    isHydrating = false;
  }
}

/**
 * Lazy-load a single lesson's DRAFT#<lessonId> and SUBMISSION#* items on demand.
 * Cached per session and deduplicated across concurrent mounts.
 */
export async function ensureLessonProgressLoaded(params: {
  lessonId?: string;
  chapterId?: string;
  videoId?: string;
}): Promise<void> {
  if (!(isAwsConfigured && isAwsApiConfigured)) return;
  const sessionEmail = getSavedCognitoSession()?.email?.trim().toLowerCase();
  if (!sessionEmail) return;

  const lessonId = params.lessonId?.trim() || '';
  const chapterId = params.chapterId?.trim() || '';
  const videoId = params.videoId?.trim() || '';
  if (!lessonId && !chapterId && !videoId) return;

  const cacheKey = `${lessonId}|${chapterId}|${videoId}`;
  if (loadedLessonKeys.has(cacheKey)) return;
  const existing = inFlightLessons.get(cacheKey);
  if (existing) return existing;

  const myGen = syncGeneration;
  const promise = awsApi
    .getLessonProgressItems({ lessonId, chapterId, videoId })
    .then((res) => {
      if (myGen !== syncGeneration) return;
      const items = (res.items ?? []) as Record<string, unknown>[];
      hydrateStudyStateFromItems(items);
      loadedLessonKeys.add(cacheKey);
    })
    .catch(() => {
      // Allow retry on next visit
    })
    .finally(() => {
      inFlightLessons.delete(cacheKey);
    });

  inFlightLessons.set(cacheKey, promise);
  return promise;
}

/**
 * Lazy-load all DRAFT#* and SUBMISSION#video:* items when the learner opens
 * "Câu trả lời suy ngẫm" in Profile.
 */
export async function ensureAllReflectionsLoaded(): Promise<void> {
  if (!(isAwsConfigured && isAwsApiConfigured)) return;
  const sessionEmail = getSavedCognitoSession()?.email?.trim().toLowerCase();
  if (!sessionEmail) return;
  if (reflectionsLoaded) return;
  if (inFlightReflections) return inFlightReflections;

  const myGen = syncGeneration;
  inFlightReflections = awsApi
    .getProgress('reflections')
    .then((res) => {
      if (myGen !== syncGeneration) return;
      const items = (res.items ?? []) as Record<string, unknown>[];
      hydrateStudyStateFromItems(items);
      reflectionsLoaded = true;
    })
    .catch(() => {
      // Allow retry
    })
    .finally(() => {
      inFlightReflections = null;
    });

  return inFlightReflections;
}

/**
 * Subscribe to `useAppStore` and automatically persist:
 * - Lean index fields into `STUDY_STATE` (1.2s debounce)
 * - Changed answer text into per-lesson `DRAFT#<lessonId>` (1.2s debounce)
 * - Submitted snapshots into `SUBMISSION#study|video:<id>`
 */
export function startProgressSync(userEmail?: string): () => void {
  stopProgressSync();
  if (!(isAwsConfigured && isAwsApiConfigured)) return () => {};

  owningEmail = (userEmail ?? getSavedCognitoSession()?.email ?? '').trim().toLowerCase() || null;
  registerProgressFlushHook(flushProgressSyncNow);

  const lastSnapshot = new Map<SyncKey, string>();
  const lastSubmissionJson = new Map<string, string>();
  const initial = useAppStore.getState();
  const lastAnswersJson = new Map<string, string>();
  const lastVideoAnswersJson = new Map<string, string>();

  for (const k of SYNC_KEYS) {
    lastSnapshot.set(k, snapshotKey(initial, k));
  }
  for (const [k, snap] of Object.entries(initial.submissionSnapshots ?? {})) {
    lastSubmissionJson.set(k, JSON.stringify(snap));
  }
  for (const [qId, ans] of Object.entries(initial.answers ?? {})) {
    lastAnswersJson.set(qId, JSON.stringify(ans));
  }
  for (const [qId, ans] of Object.entries(initial.videoAnswers ?? {})) {
    lastVideoAnswersJson.set(qId, JSON.stringify(ans));
  }

  activeUnsub = useAppStore.subscribe((state) => {
    if (isHydrating) {
      for (const k of SYNC_KEYS) lastSnapshot.set(k, snapshotKey(state, k));
      lastSubmissionJson.clear();
      for (const [k, snap] of Object.entries(state.submissionSnapshots ?? {})) {
        lastSubmissionJson.set(k, JSON.stringify(snap));
      }
      lastAnswersJson.clear();
      for (const [qId, ans] of Object.entries(state.answers ?? {})) {
        lastAnswersJson.set(qId, JSON.stringify(ans));
      }
      lastVideoAnswersJson.clear();
      for (const [qId, ans] of Object.entries(state.videoAnswers ?? {})) {
        lastVideoAnswersJson.set(qId, JSON.stringify(ans));
      }
      return;
    }

    let changed = false;

    // 1. Check lean STUDY_STATE keys
    for (const k of SYNC_KEYS) {
      const nextJson = snapshotKey(state, k);
      if (nextJson !== lastSnapshot.get(k)) {
        lastSnapshot.set(k, nextJson);
        pendingPatch[k] = state[k];
        changed = true;
      }
    }

    // 2. Check answer changes -> route into per-lesson DRAFT#<lessonId> + update answered*QIds
    const lessonId =
      typeof state.activeLessonId === 'string' && VALID_ID_RE.test(state.activeLessonId.trim())
        ? state.activeLessonId.trim()
        : '';
    const curAnswers = state.answers ?? {};
    const curVideoAnswers = state.videoAnswers ?? {};
    let studyQIdsChanged = false;
    let videoQIdsChanged = false;
    const nextStudyQIds = new Set(state.answeredStudyQIds ?? []);
    const nextVideoQIds = new Set(state.answeredVideoQIds ?? []);

    for (const [qId, ans] of Object.entries(curAnswers)) {
      const nextJson = JSON.stringify(ans);
      if (nextJson !== lastAnswersJson.get(qId)) {
        lastAnswersJson.set(qId, nextJson);
        if (lessonId) {
          const bucket = getOrCreateDraftBucket(lessonId);
          bucket.answers[qId] = ans;
          pendingDrafts.set(lessonId, {
            answers: { ...bucket.answers },
            videoAnswers: { ...bucket.videoAnswers },
          });
          changed = true;
        }
        const filled = hasAnswerContent(ans);
        if (filled && !nextStudyQIds.has(qId)) {
          nextStudyQIds.add(qId);
          studyQIdsChanged = true;
        } else if (!filled && nextStudyQIds.has(qId)) {
          nextStudyQIds.delete(qId);
          studyQIdsChanged = true;
        }
      }
    }
    for (const oldQId of Array.from(lastAnswersJson.keys())) {
      if (!(oldQId in curAnswers)) {
        lastAnswersJson.delete(oldQId);
        if (lessonId) {
          const bucket = getOrCreateDraftBucket(lessonId);
          if (oldQId in bucket.answers) {
            delete bucket.answers[oldQId];
            pendingDrafts.set(lessonId, {
              answers: { ...bucket.answers },
              videoAnswers: { ...bucket.videoAnswers },
            });
            changed = true;
          }
        }
      }
    }

    for (const [qId, ans] of Object.entries(curVideoAnswers)) {
      const nextJson = JSON.stringify(ans);
      if (nextJson !== lastVideoAnswersJson.get(qId)) {
        lastVideoAnswersJson.set(qId, nextJson);
        if (lessonId) {
          const bucket = getOrCreateDraftBucket(lessonId);
          bucket.videoAnswers[qId] = ans;
          pendingDrafts.set(lessonId, {
            answers: { ...bucket.answers },
            videoAnswers: { ...bucket.videoAnswers },
          });
          changed = true;
        }
        const filled = hasAnswerContent(ans);
        if (filled && !nextVideoQIds.has(qId)) {
          nextVideoQIds.add(qId);
          videoQIdsChanged = true;
        } else if (!filled && nextVideoQIds.has(qId)) {
          nextVideoQIds.delete(qId);
          videoQIdsChanged = true;
        }
      }
    }
    for (const oldQId of Array.from(lastVideoAnswersJson.keys())) {
      if (!(oldQId in curVideoAnswers)) {
        lastVideoAnswersJson.delete(oldQId);
        if (lessonId) {
          const bucket = getOrCreateDraftBucket(lessonId);
          if (oldQId in bucket.videoAnswers) {
            delete bucket.videoAnswers[oldQId];
            pendingDrafts.set(lessonId, {
              answers: { ...bucket.answers },
              videoAnswers: { ...bucket.videoAnswers },
            });
            changed = true;
          }
        }
      }
    }

    if (studyQIdsChanged || videoQIdsChanged) {
      const nextPatch: Record<string, unknown> = {};
      if (studyQIdsChanged) nextPatch.answeredStudyQIds = Array.from(nextStudyQIds);
      if (videoQIdsChanged) nextPatch.answeredVideoQIds = Array.from(nextVideoQIds);
      useAppStore.setState(nextPatch);
      changed = true;
    }

    // 3. Sync each submission snapshot as its own DynamoDB item: SUBMISSION#study|video:<id>
    const curSnaps = state.submissionSnapshots ?? {};
    const activeEmail = getSavedCognitoSession()?.email?.trim().toLowerCase() || null;
    const emailOk = !owningEmail || !activeEmail || activeEmail === owningEmail;
    for (const [k, snap] of Object.entries(curSnaps)) {
      const nextJson = JSON.stringify(snap);
      if (nextJson !== lastSubmissionJson.get(k)) {
        lastSubmissionJson.set(k, nextJson);
        if (emailOk && /^(study|video):[A-Za-z0-9_-]{1,100}$/.test(k)) {
          awsApi.saveProgress({ itemKey: `SUBMISSION#${k}`, ...snap }).catch(() => {
            // Keep local snapshot; next edit or submit will retry
          });
        }
      }
    }
    for (const oldKey of Array.from(lastSubmissionJson.keys())) {
      if (!(oldKey in curSnaps)) {
        lastSubmissionJson.delete(oldKey);
        if (emailOk && /^(study|video):[A-Za-z0-9_-]{1,100}$/.test(oldKey)) {
          awsApi.saveProgress({ itemKey: `SUBMISSION#${oldKey}`, deleted: true }).catch(() => {});
        }
      }
    }

    if (changed) {
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(flushPendingPatch, 1200);
    }
  });

  pagehideHandler = () => {
    flushProgressSyncNow();
  };
  visibilityChangeHandler = () => {
    if (document.visibilityState === 'hidden') {
      flushProgressSyncNow();
    }
  };
  window.addEventListener('pagehide', pagehideHandler);
  document.addEventListener('visibilitychange', visibilityChangeHandler);

  return stopProgressSync;
}
