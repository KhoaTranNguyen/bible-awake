import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Film,
  HelpCircle,
  Link2,
  Loader2,
  Lock,
  PanelLeft,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { StageIntroInlineEditor } from '../components/StageIntroInlineEditor';
import { LandingEditorPanel } from '../components/LandingEditorPanel';
import { LearnersPanel } from '../components/LearnersPanel';
import { GoogleAuthButton } from '../components/GoogleAuthButton';
import { handleCognitoCallback, isAwsConfigured } from '../lib/awsAuth';
import { ApiError, awsApi, isAwsApiConfigured } from '../lib/apiClient';
import { QuestionBuilder } from '../components/QuestionBuilder';
import { TeamPermissionsPanel } from '../components/TeamPermissionsPanel';
import {
  getEffectivePermissions,
  useTeamStore,
} from '../store/useTeamStore';
import {
  NT_ONLY_CATALOG,
  OT_BOOKS_CATALOG,
  fetchPassageSegments,
  formatPassagesList,
  getBookMeta,
  normalizePassages,
  type FetchedVerse,
  type PassageSegment,
} from '../lib/bibleCatalog';
import type { PassageRange } from '../types';
import {
  CURRICULUM_LESSONS,
  REWIND_CHECKPOINTS,
  isLessonDateUnlocked,
  type CurriculumOwner,
  type LessonTemplate,
} from '../data/curriculumTemplate';
import {
  buildDefaultQuestions,
  getAllMergedLessons,
  useAdminStore,
  type LessonDraftOverride,
  type MergedAdminLesson,
} from '../store/useAdminStore';

type EditorTab = 'info' | 'video' | 'questions';
type AdminViewMode = 'editor' | 'team' | 'landing' | 'learners';
type StudioSelection =
  | { kind: 'intro'; stage: number }
  | { kind: 'lesson'; stage: number; lessonId: string }
  | { kind: 'rewind'; stage: number };
type OwnerFilter = 'all' | CurriculumOwner;
type DerivedStatus = 'untouched' | 'draft' | 'ready';
type StatusFilter = 'all' | DerivedStatus;

const STATUS_META: Record<DerivedStatus, { label: string; bg: string; color: string }> = {
  untouched: { label: 'Chưa edit', bg: 'var(--bg-panel)', color: 'var(--text-subtle)' },
  draft: { label: 'Bản nháp', bg: 'var(--accent-soft)', color: 'var(--accent)' },
  ready: { label: 'Sẵn sàng học', bg: 'var(--sage-soft)', color: 'var(--sage)' },
};

function formatIsoToDmy(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function getDerivedStatus(lesson: MergedAdminLesson): DerivedStatus {
  const hasRealContent =
    Boolean(lesson.passageRef?.trim()) &&
    Boolean(lesson.youtubeId) &&
    (lesson.status === 'ready' ||
      lesson.studyQuestions.some((q) => q.prompt.trim().length > 0));
  if (hasRealContent && isLessonDateUnlocked(lesson.unlockDate)) {
    return 'ready';
  }
  if (lesson.hasOverride || hasRealContent) {
    return 'draft';
  }
  return 'untouched';
}

const OWNERS: CurriculumOwner[] = ['Quân', 'Khoa', 'Giao'];

function formatDuration(sec?: number): string {
  if (!sec || sec <= 0) return '—';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function AdminPage() {
  const {
    overrides,
    rewindOverrides,
    stageIntroOverrides,
    ownerGroupEmails,
    customStages,
    customLessons,
    updateLesson,
    hydrateOverrides,
    hydrateCustomLessons,
    updateRewind,
    addStage,
    deleteCustomStage,
    addLessonToStage,
    deleteCustomLesson,
    resetLesson,
  } = useAdminStore();
  const customLessonIds = useMemo(
    () => new Set(customLessons.map((l) => l.id)),
    [customLessons],
  );
  const customStageNumbers = useMemo(
    () => new Set(customStages.map((s) => s.stage)),
    [customStages],
  );
  const [introDirty, setIntroDirty] = useState(false);
  const introSaveRef = useRef<(() => Promise<void>) | null>(null);
  const introDiscardRef = useRef<(() => void) | null>(null);
  const listScrollYRef = useRef(0);
  const { members, currentMemberId } = useTeamStore();
  const currentUser = members.find((m) => m.id === currentMemberId) ?? members[0];
  const [authState, setAuthState] = useState<'loading' | 'signed-out' | 'authorized' | 'forbidden'>(
    () => (isAwsConfigured ? 'loading' : 'authorized'),
  );
  const [remoteMe, setRemoteMe] = useState<{
    email: string;
    role: 'admin' | 'mod' | 'learner';
    name?: string;
    permissions: ReturnType<typeof getEffectivePermissions> | null;
  } | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAwsConfigured) return;
    let cancelled = false;
    setAuthState('loading');
    setAuthError(null);
    handleCognitoCallback()
      .then((session) => {
        if (cancelled) return null;
        if (!session) {
          setAuthState('signed-out');
          setRemoteMe(null);
          return null;
        }
        if (!isAwsApiConfigured) {
          setAuthState('forbidden');
          setAuthError('Thiếu cấu hình VITE_API_URL.');
          return null;
        }
        return awsApi.getMe();
      })
      .then((me) => {
        if (cancelled || !me) return;
        const normalized = {
          email: me.email,
          role: me.role,
          name: me.name,
          permissions: me.permissions
            ? (me.permissions as unknown as ReturnType<typeof getEffectivePermissions>)
            : null,
        };
        setRemoteMe(normalized);
        setAuthState(me.role === 'admin' || me.role === 'mod' ? 'authorized' : 'forbidden');
      })
      .catch((err) => {
        if (cancelled) return;
        setAuthError(err instanceof Error ? err.message : 'Không xác thực được quyền truy cập.');
        setAuthState('forbidden');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const isAdmin = isAwsConfigured ? remoteMe?.role === 'admin' : currentUser.role === 'admin';
  const basePerms: ReturnType<typeof getEffectivePermissions> = isAwsConfigured
    ? !remoteMe
      ? {
          canAddLessons: false,
          canEditInfoAndSchedule: false,
          canEditVideo: false,
          canEditQuestions: false,
          canViewLearners: false,
        }
      : remoteMe.role === 'admin'
        ? {
            canAddLessons: true,
            canEditInfoAndSchedule: true,
            canEditVideo: true,
            canEditQuestions: true,
            canViewLearners: true,
          }
        : (remoteMe.permissions ?? {
            canAddLessons: false,
            canEditInfoAndSchedule: false,
            canEditVideo: false,
            canEditQuestions: true,
            canViewLearners: false,
          })
    : getEffectivePermissions(currentUser);
  const [modScope, setModScope] = useState<'mine' | 'all'>('mine');

  const [teamOptions, setTeamOptions] = useState<{ email: string; name: string; role: 'admin' | 'mod' }[]>([]);
  useEffect(() => {
    if (isAwsConfigured && isAwsApiConfigured) {
      if (!isAdmin) return;
      awsApi
        .listTeam()
        .then((res) => {
          const list = ((res.members ?? []) as Record<string, unknown>[]).map((raw) => {
            const email = String(raw.email ?? '').toLowerCase();
            const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : email.split('@')[0];
            return {
              email,
              name,
              role: (raw.role === 'admin' ? 'admin' : 'mod') as 'admin' | 'mod',
            };
          });
          setTeamOptions(list);
        })
        .catch(() => {});
      return;
    }
    setTeamOptions(
      members.map((m) => ({
        email: m.email.toLowerCase(),
        name: m.name,
        role: m.role,
      })),
    );
  }, [isAdmin, members]);

  const resolveOwnerLabel = (lesson: MergedAdminLesson): string => {
    if (lesson.ownerEmail) {
      const hit = teamOptions.find((m) => m.email === lesson.ownerEmail?.toLowerCase());
      return hit ? hit.name : lesson.ownerEmail.split('@')[0];
    }
    return 'Chưa gán';
  };

  const allMergedLessons = useMemo(
    () => getAllMergedLessons(overrides, customLessons, ownerGroupEmails),
    [overrides, customLessons, ownerGroupEmails],
  );
  // Mods strictly see only their own assigned lessons (matching ownerEmail first, then name)
  const effectiveViewerEmail = (isAwsConfigured && remoteMe?.email ? remoteMe.email : currentUser.email).toLowerCase();
  const effectiveViewerName = isAwsConfigured && remoteMe?.name ? remoteMe.name : currentUser.name;
  const isLessonOwnedByMe = (l: MergedAdminLesson | undefined): boolean => {
    if (!l) return false;
    if (isAdmin) return true;
    return l.ownerEmail
      ? l.ownerEmail.toLowerCase() === effectiveViewerEmail
      : l.owner === effectiveViewerName;
  };
  const myLessonsCount = useMemo(
    () =>
      isAdmin
        ? allMergedLessons.length
        : allMergedLessons.filter((l) =>
            l.ownerEmail
              ? l.ownerEmail.toLowerCase() === effectiveViewerEmail
              : l.owner === effectiveViewerName,
          ).length,
    [allMergedLessons, isAdmin, effectiveViewerEmail, effectiveViewerName],
  );
  const lessons = useMemo(
    () =>
      isAdmin || modScope === 'all'
        ? allMergedLessons
        : allMergedLessons.filter((l) =>
            l.ownerEmail
              ? l.ownerEmail.toLowerCase() === effectiveViewerEmail
              : l.owner === effectiveViewerName,
          ),
    [allMergedLessons, isAdmin, modScope, effectiveViewerEmail, effectiveViewerName],
  );
  const allCheckpoints = useMemo(
    () => [
      ...REWIND_CHECKPOINTS,
      ...customStages.map((s) => ({
        ...s,
        afterLessonIndex: 0,
        lessonIds: [] as string[],
        topics: [] as string[],
        status: 'draft' as const,
      })),
    ],
    [customStages],
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const canViewLearnersTab = isAdmin || Boolean(basePerms.canViewLearners);
  const initialView: AdminViewMode =
    searchParams.get('view') === 'learners'
      ? 'learners'
      : searchParams.get('view') === 'team' && isAdmin
        ? 'team'
        : searchParams.get('view') === 'landing' && isAdmin
          ? 'landing'
          : 'editor';
  const initialTabParam = searchParams.get('tab');
  const initialTab: EditorTab =
    initialTabParam === 'video' || initialTabParam === 'questions' ? initialTabParam : 'info';
  const initialLessonId = searchParams.get('lesson') ?? lessons[0]?.id ?? '';
  const initialHasDeepLink = Boolean(
    searchParams.get('lesson') || searchParams.get('editIntro') || searchParams.get('editRewind'),
  );

  const ADMIN_STUDIO_STORAGE_KEY = 'bible-awake-admin-studio-state-v1';
  const loadSavedStudioState = () => {
    try {
      const raw = localStorage.getItem(ADMIN_STUDIO_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as {
        openStages?: Record<number, boolean>;
        selectedId?: string;
        selection?: StudioSelection;
      };
    } catch {
      return null;
    }
  };
  const savedStudio = useMemo(() => loadSavedStudioState(), []);

  // Persist active viewMode, selectedId, and editor tab in URL so reload keeps the exact place
  const [viewMode, setViewMode] = useState<AdminViewMode>(initialView);
  const [openStages, setOpenStages] = useState<Record<number, boolean>>(() => {
    if (savedStudio?.openStages && Object.keys(savedStudio.openStages).length > 0) {
      return savedStudio.openStages;
    }
    return { 1: true, 2: true };
  });
  const [selectedId, setSelectedId] = useState<string>(() => {
    const urlLesson = searchParams.get('lesson');
    if (urlLesson) return urlLesson;
    if (savedStudio?.selectedId && lessons.some((l) => l.id === savedStudio.selectedId)) {
      return savedStudio.selectedId;
    }
    return initialLessonId;
  });
  const [selection, setSelection] = useState<StudioSelection>(() => {
    const urlLesson = searchParams.get('lesson');
    if (urlLesson) {
      return {
        kind: 'lesson',
        stage: lessons.find((l) => l.id === urlLesson)?.stage ?? lessons[0]?.stage ?? 1,
        lessonId: urlLesson,
      };
    }
    if (savedStudio?.selection) return savedStudio.selection;
    return {
      kind: 'lesson',
      stage: lessons.find((l) => l.id === initialLessonId)?.stage ?? lessons[0]?.stage ?? 1,
      lessonId: initialLessonId,
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        ADMIN_STUDIO_STORAGE_KEY,
        JSON.stringify({ openStages, selectedId, selection }),
      );
    } catch {
      // ignore storage errors
    }
  }, [openStages, selectedId, selection]);
  const [mobileScreen, setMobileScreen] = useState<'list' | 'editor'>(() =>
    initialHasDeepLink ? 'editor' : 'list',
  );
  const [tab, setTab] = useState<EditorTab>(initialTab);
  const didInitTabRef = useRef(false);
  const hadTabParamOnMountRef = useRef(Boolean(searchParams.get('tab')));
  const leftListRef = useRef<HTMLElement | null>(null);
  const lessonRowRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const selectedIdRef = useRef(selectedId);
  const savedFlashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    return () => {
      if (savedFlashTimerRef.current !== null) window.clearTimeout(savedFlashTimerRef.current);
    };
  }, []);

  // Consolidated URL sync + one-shot deep-link handling (editIntro / editRewind) from Roadmap
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    let nextView: AdminViewMode = viewMode;

    const editIntroParam = searchParams.get('editIntro');
    const editRewindParam = searchParams.get('editRewind');
    if ((editIntroParam || editRewindParam) && isAdmin) {
      const stageNum = Number(editIntroParam || editRewindParam);
      if (Number.isFinite(stageNum) && stageNum > 0) {
        nextView = 'editor';
        setViewMode('editor');
        setOpenStages((prev) => ({ ...prev, [stageNum]: true }));
        if (editIntroParam) {
          setSelection({ kind: 'intro', stage: stageNum });
          setMobileScreen('editor');
        }
        if (editRewindParam) {
          setSelection({ kind: 'rewind', stage: stageNum });
          setMobileScreen('editor');
        }
      }
      next.delete('editIntro');
      next.delete('editRewind');
    }

    next.set('view', nextView);
    next.set('tab', tab);
    if (selectedId) next.set('lesson', selectedId);
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [viewMode, tab, selectedId, searchParams, isAdmin, setSearchParams]);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<number>(0); // 0 = all
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [videoUrlDraft, setVideoUrlDraft] = useState('');
  const [resolving, setResolving] = useState(false);
  const [resolveErr, setResolveErr] = useState<string | null>(null);
  const [resolveMsg, setResolveMsg] = useState<string | null>(null);
  const [pendingPatch, setPendingPatch] = useState<Partial<LessonDraftOverride>>({});
  const pendingPatchRef = useRef<Partial<LessonDraftOverride>>(pendingPatch);
  pendingPatchRef.current = pendingPatch;
  const [savingLesson, setSavingLesson] = useState(false);
  const [conflictState, setConflictState] = useState<{
    message: string;
    serverLesson?: LessonDraftOverride;
  } | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [biblePreview, setBiblePreview] = useState<FetchedVerse[] | null>(null);
  const [passageSegmentsPreview, setPassageSegmentsPreview] = useState<PassageSegment[] | null>(null);
  const [bibleLoading, setBibleLoading] = useState(false);
  const [bibleError, setBibleError] = useState<string | null>(null);

  // Keep viewMode aligned after async remoteMe resolves (prevents ?view=learners from resetting on reload)
  useEffect(() => {
    if (authState !== 'authorized') return;
    if (viewMode === 'learners' && !canViewLearnersTab) {
      setViewMode('editor');
    } else if ((viewMode === 'team' || viewMode === 'landing') && !isAdmin) {
      setViewMode('editor');
    }
  }, [authState, viewMode, canViewLearnersTab, isAdmin]);

  // First-load smart default tab ONLY (sticky afterward — never switches on lesson row click)
  useEffect(() => {
    if (authState !== 'authorized' || didInitTabRef.current) return;
    didInitTabRef.current = true;
    if (!hadTabParamOnMountRef.current) {
      const preferredTab: EditorTab = basePerms.canEditInfoAndSchedule
        ? 'info'
        : basePerms.canEditVideo
          ? 'video'
          : basePerms.canEditQuestions
            ? 'questions'
            : 'info';
      setTab(preferredTab);
    }
  }, [authState, basePerms.canEditInfoAndSchedule, basePerms.canEditVideo, basePerms.canEditQuestions]);

  const selectedLesson = useMemo(
    () => lessons.find((l) => l.id === selectedId) ?? lessons[0] ?? allMergedLessons[0],
    [lessons, selectedId, allMergedLessons],
  );
  const isDirty = Object.keys(pendingPatch).length > 0;

  // Displayed editor state merges saved lesson with unsaved local buffer
  const displayLesson: MergedAdminLesson = useMemo(() => {
    if (!isDirty) return selectedLesson;
    return {
      ...selectedLesson,
      ...pendingPatch,
      unlockDateDisplay: pendingPatch.unlockDate
        ? formatIsoToDmy(pendingPatch.unlockDate)
        : selectedLesson.unlockDateDisplay,
    };
  }, [selectedLesson, pendingPatch, isDirty]);

  const stagePatch = (patch: Partial<LessonDraftOverride>) => {
    if (isReadOnlyLesson) return;
    setSavedFlash(false);
    setPendingPatch((prev) => ({ ...prev, ...patch }));
  };

  // Hydrate latest lesson & question overrides from DynamoDB (on mount + tab visibility focus when clean)
  const didSeedLessonsRef = useRef(false);
  useEffect(() => {
    if (!isAwsConfigured || !isAwsApiConfigured || authState !== 'authorized') return;
    let cancelled = false;
    const syncRemoteLessons = () => {
      awsApi
        .listAdminLessons()
        .then((res) => {
          if (cancelled) return;
          const map: Record<string, LessonDraftOverride> = {};
          const remoteIds = new Set<string>();
          const remoteCustom: LessonTemplate[] = [];
          const baseIds = new Set(CURRICULUM_LESSONS.map((l) => l.id));
          for (const raw of (res.lessons ?? []) as Array<Record<string, unknown>>) {
            const id = typeof raw.id === 'string' ? raw.id : null;
            if (!id) continue;
            remoteIds.add(id);
            const updatedAt =
              typeof raw.updatedAt === 'string'
                ? Date.parse(raw.updatedAt) || Date.now()
                : typeof raw.updatedAt === 'number'
                  ? raw.updatedAt
                  : 0;
            map[id] = { ...(raw as LessonDraftOverride), updatedAt };
            if (
              !baseIds.has(id) &&
              typeof raw.stage === 'number' &&
              typeof raw.topic === 'string'
            ) {
              remoteCustom.push({
                id,
                index: typeof raw.index === 'number' ? raw.index : CURRICULUM_LESSONS.length + remoteCustom.length + 1,
                stage: raw.stage,
                stageLessonOrder: 1,
                topic: raw.topic,
                book: typeof raw.book === 'string' ? raw.book : 'Chưa chọn sách',
                principleCode: typeof raw.principleCode === 'string' ? raw.principleCode : '',
                owner: (typeof raw.owner === 'string' ? raw.owner : 'Quân') as LessonTemplate['owner'],
                ownerEmail: typeof raw.ownerEmail === 'string' ? raw.ownerEmail : null,
                unlockDate: typeof raw.unlockDate === 'string' ? raw.unlockDate : '',
                unlockDateDisplay: typeof raw.unlockDate === 'string' ? raw.unlockDate : '',
                chapterId: typeof raw.chapterId === 'string' ? raw.chapterId : null,
                videoId: typeof raw.videoId === 'string' ? raw.videoId : `vid-${id}`,
                passageRef: typeof raw.passageRef === 'string' ? raw.passageRef : null,
                youtubeId: typeof raw.youtubeId === 'string' ? raw.youtubeId : null,
                youtubeUrl: typeof raw.youtubeUrl === 'string' ? raw.youtubeUrl : null,
                vttPath: typeof raw.vttPath === 'string' ? raw.vttPath : null,
                status: raw.status === 'ready' ? 'ready' : 'draft',
                studyQuestionSlots: [],
                videoQuestionSlots: [],
              });
            }
          }
          if (Object.keys(map).length > 0) hydrateOverrides(map);
          if (remoteCustom.length > 0) hydrateCustomLessons(remoteCustom);

          // One-time automatic seed so all 78 base lessons exist as real rows in DynamoDB
          if (isAdmin && !didSeedLessonsRef.current) {
            const missing = CURRICULUM_LESSONS.filter((l) => !remoteIds.has(l.id));
            if (missing.length > 0) {
              didSeedLessonsRef.current = true;
              const payload = missing.map((l) => ({
                id: l.id,
                stage: l.stage,
                index: l.index,
                topic: l.topic,
                book: l.book,
                principleCode: l.principleCode,
                owner: l.owner,
                ownerEmail: l.ownerEmail ?? null,
                unlockDate: l.unlockDate,
                status: l.status,
                chapterId: l.chapterId,
                videoId: l.videoId,
                passageRef: l.passageRef,
                youtubeId: l.youtubeId,
              }));
              awsApi
                .seedLessons(payload)
                .then(() => {
                  if (!cancelled) syncRemoteLessons();
                })
                .catch(() => {
                  didSeedLessonsRef.current = false;
                });
            }
          }
        })
        .catch(() => {
          // Keep local cache if offline
        });
    };
    syncRemoteLessons();
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Object.keys(pendingPatchRef.current).length === 0) {
        syncRemoteLessons();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState, isAdmin, hydrateOverrides, hydrateCustomLessons]);

  const isReadOnlyLesson = !isAdmin && !isLessonOwnedByMe(selectedLesson);
  const perms = isReadOnlyLesson
    ? {
        canAddLessons: basePerms.canAddLessons,
        canEditInfoAndSchedule: false,
        canEditVideo: false,
        canEditQuestions: false,
        canViewLearners: basePerms.canViewLearners,
      }
    : basePerms;

  const handleSavePending = async (forceOverwrite = false) => {
    if (!isDirty || isReadOnlyLesson || !selectedLesson || savingLesson) return;
    const targetLessonId = selectedLesson.id;
    const snapshot: Partial<LessonDraftOverride> = { ...pendingPatch };
    setConflictState(null);
    if (isAwsConfigured && isAwsApiConfigured && authState === 'authorized') {
      setSavingLesson(true);
      try {
        // Send ONLY changed fields (field-level UpdateCommand) + OCC expectedVersion
        const patchPayload: Record<string, unknown> = { ...snapshot };
        if (!forceOverwrite && typeof selectedLesson.version === 'number') {
          patchPayload.expectedVersion = selectedLesson.version;
        }
        const saved = (await awsApi.saveLesson(
          targetLessonId,
          patchPayload,
        )) as LessonDraftOverride;
        updateLesson(targetLessonId, {
          ...snapshot,
          ...(typeof saved?.version === 'number' ? { version: saved.version } : {}),
        });
      } catch (err) {
        if (selectedIdRef.current !== targetLessonId) return;
        if (err instanceof ApiError && err.status === 409) {
          setConflictState({
            message: err.message,
            serverLesson: err.current as LessonDraftOverride | undefined,
          });
          return;
        }
        window.alert(
          `Chưa lưu được lên AWS: ${err instanceof Error ? err.message : 'Lỗi mạng'}. Thay đổi nháp vẫn được giữ lại.`,
        );
        return;
      } finally {
        setSavingLesson(false);
      }
    } else {
      updateLesson(targetLessonId, snapshot);
    }
    if (selectedIdRef.current !== targetLessonId) return;
    setPendingPatch((prev) => {
      const next: Partial<LessonDraftOverride> = {};
      for (const [k, v] of Object.entries(prev)) {
        const key = k as keyof LessonDraftOverride;
        if (!(key in snapshot) || !Object.is(v, snapshot[key])) {
          (next as Record<string, unknown>)[k] = v;
        }
      }
      return next;
    });
    setSavedFlash(true);
    if (savedFlashTimerRef.current !== null) window.clearTimeout(savedFlashTimerRef.current);
    savedFlashTimerRef.current = window.setTimeout(() => setSavedFlash(false), 1800);
  };

  const handleDiscardPending = () => {
    setPendingPatch({});
    setConflictState(null);
    setVideoUrlDraft(selectedLesson.youtubeUrl ?? '');
  };

  const stats = useMemo(() => {
    const untouched = lessons.filter((l) => getDerivedStatus(l) === 'untouched').length;
    const draft = lessons.filter((l) => getDerivedStatus(l) === 'draft').length;
    const ready = lessons.filter((l) => getDerivedStatus(l) === 'ready').length;
    return {
      total: lessons.length,
      stages: allCheckpoints.length,
      untouched,
      draft,
      ready,
    };
  }, [lessons, allCheckpoints]);

  useEffect(() => {
    if (!confirmResetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmResetOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmResetOpen]);

  const filteredStages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCheckpoints
      .filter((cp) => stageFilter === 0 || cp.stage === stageFilter)
      .map((cp) => {
        const stageLessons = lessons.filter((l) => {
          if (l.stage !== cp.stage) return false;
          if (ownerFilter !== 'all' && l.owner !== ownerFilter) return false;
          if (statusFilter !== 'all' && getDerivedStatus(l) !== statusFilter) return false;
          if (q) {
            const hay =
              `${l.index} ${l.topic} ${l.book} ${l.principleCode} ${l.owner} ${l.passageRef ?? ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
        return { checkpoint: cp, stageLessons };
      })
      .filter(
        (s) =>
          s.stageLessons.length > 0 ||
          (isAdmin && !q && ownerFilter === 'all' && statusFilter === 'all'),
      );
  }, [allCheckpoints, lessons, search, stageFilter, ownerFilter, statusFilter, isAdmin]);

  const anyDirty =
    (selection.kind === 'lesson' && isDirty) ||
    (selection.kind === 'intro' && introDirty);

  const confirmLeaveUnsaved = () => {
    if (!anyDirty) return true;
    return window.confirm('Bạn có thay đổi chưa lưu ở mục hiện tại. Bỏ thay đổi và chuyển mục khác?');
  };

  const enterMobileEditorIfNeeded = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024 && mobileScreen === 'list') {
      listScrollYRef.current = window.scrollY;
      setMobileScreen('editor');
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleSelectIntro = (stageNum: number) => {
    if (selection.kind === 'intro' && selection.stage === stageNum) {
      enterMobileEditorIfNeeded();
      return;
    }
    if (!confirmLeaveUnsaved()) return;
    setPendingPatch({});
    setSavedFlash(false);
    setIntroDirty(false);
    setSelection({ kind: 'intro', stage: stageNum });
    setOpenStages((prev) => ({ ...prev, [stageNum]: true }));
    enterMobileEditorIfNeeded();
  };

  const handleSelectRewind = (stageNum: number) => {
    if (selection.kind === 'rewind' && selection.stage === stageNum) {
      enterMobileEditorIfNeeded();
      return;
    }
    if (!confirmLeaveUnsaved()) return;
    setPendingPatch({});
    setSavedFlash(false);
    setIntroDirty(false);
    setSelection({ kind: 'rewind', stage: stageNum });
    setOpenStages((prev) => ({ ...prev, [stageNum]: true }));
    enterMobileEditorIfNeeded();
  };

  const handleSelectLesson = (lesson: MergedAdminLesson) => {
    if (selection.kind === 'lesson' && lesson.id === selectedLesson.id) {
      enterMobileEditorIfNeeded();
      return;
    }
    if (!confirmLeaveUnsaved()) return;
    setPendingPatch({});
    setSavedFlash(false);
    setIntroDirty(false);
    setSelectedId(lesson.id);
    setSelection({ kind: 'lesson', stage: lesson.stage, lessonId: lesson.id });
    setOpenStages((prev) => ({ ...prev, [lesson.stage]: true }));
    setVideoUrlDraft(lesson.youtubeUrl ?? '');
    setResolveErr(null);
    setResolveMsg(null);
    enterMobileEditorIfNeeded();
  };

  const handleMobileBack = () => {
    if (!confirmLeaveUnsaved()) return;
    setPendingPatch({});
    setIntroDirty(false);
    setMobileScreen('list');
    requestAnimationFrame(() => {
      window.scrollTo({ top: listScrollYRef.current, behavior: 'auto' });
    });
  };

  const flatStudioItems = useMemo(() => {
    const items: Array<
      | { kind: 'intro'; stage: number; label: string }
      | { kind: 'lesson'; stage: number; lessonId: string; lesson: MergedAdminLesson; label: string }
      | { kind: 'rewind'; stage: number; label: string }
    > = [];
    for (const { checkpoint, stageLessons } of filteredStages) {
      if (isAdmin) {
        items.push({ kind: 'intro', stage: checkpoint.stage, label: `Chặng ${checkpoint.stage} · Card mở đầu` });
      }
      for (const lesson of stageLessons) {
        items.push({
          kind: 'lesson',
          stage: checkpoint.stage,
          lessonId: lesson.id,
          lesson,
          label: `Chặng ${checkpoint.stage} · Bài ${lesson.index}`,
        });
      }
      if (isAdmin) {
        items.push({ kind: 'rewind', stage: checkpoint.stage, label: `Chặng ${checkpoint.stage} · Nhìn lại` });
      }
    }
    return items;
  }, [filteredStages, isAdmin]);

  const currentStudioIdx = useMemo(
    () =>
      flatStudioItems.findIndex((it) => {
        if (it.kind !== selection.kind || it.stage !== selection.stage) return false;
        return (
          it.kind !== 'lesson' ||
          (selection.kind === 'lesson' && it.lessonId === selection.lessonId)
        );
      }),
    [flatStudioItems, selection],
  );

  const handleStepStudioItem = (delta: -1 | 1) => {
    const next = flatStudioItems[currentStudioIdx + delta];
    if (!next) return;
    if (next.kind === 'intro') handleSelectIntro(next.stage);
    else if (next.kind === 'rewind') handleSelectRewind(next.stage);
    else handleSelectLesson(next.lesson);
  };

  // Auto-scroll left lesson list in 2-column editor to keep the active lesson centered without jerking the page window
  useEffect(() => {
    if (viewMode !== 'editor' || !selectedLesson?.id) return;
    const raf = requestAnimationFrame(() => {
      const container = leftListRef.current;
      const el = lessonRowRefs.current[selectedLesson.id];
      if (!container || !el) return;
      const isScrollable = container.scrollHeight > container.clientHeight + 4;
      if (!isScrollable) return;
      const cRect = container.getBoundingClientRect();
      const eRect = el.getBoundingClientRect();
      const stickyOffset = 34;
      const visibleTop = cRect.top + stickyOffset;
      const visibleHeight = cRect.height - stickyOffset;
      const alreadyVisible =
        eRect.top >= visibleTop + 8 && eRect.bottom <= cRect.bottom - 8;
      if (alreadyVisible) return;
      const targetTop =
        container.scrollTop +
        (eRect.top - visibleTop) -
        Math.max(0, (visibleHeight - eRect.height) / 2);
      container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(raf);
  }, [viewMode, selectedLesson.id]);

  useEffect(() => {
    setVideoUrlDraft(selectedLesson.youtubeUrl ?? '');
    setResolveErr(null);
    setResolveMsg(null);
    setBiblePreview(null);
    setPassageSegmentsPreview(null);
    setBibleError(null);
  }, [selectedLesson.id, selectedLesson.youtubeUrl]);

  const handlePreviewBible = async () => {
    const targetLessonId = selectedLesson.id;
    const currentPassages = normalizePassages(displayLesson);
    if (currentPassages.length === 0) {
      setBibleError('Hãy chọn ít nhất 1 phân đoạn Kinh Thánh trước khi xem trước.');
      return;
    }
    setBibleLoading(true);
    setBibleError(null);
    try {
      const segments = await fetchPassageSegments(currentPassages);
      if (selectedIdRef.current !== targetLessonId) return;
      setPassageSegmentsPreview(segments);
      setBiblePreview(segments.flatMap((s) => s.verses));
    } catch (err) {
      if (selectedIdRef.current !== targetLessonId) return;
      setBiblePreview(null);
      setPassageSegmentsPreview(null);
      setBibleError(err instanceof Error ? err.message : 'Không tải được văn bản Kinh Thánh.');
    } finally {
      if (selectedIdRef.current === targetLessonId) setBibleLoading(false);
    }
  };

  const handleAddStage = () => {
    if (!confirmLeaveUnsaved()) return;
    setPendingPatch({});
    setIntroDirty(false);
    const created = addStage();
    setSearch('');
    setStageFilter(0);
    setOwnerFilter('all');
    setStatusFilter('all');
    setOpenStages((prev) => ({ ...prev, [created.stage]: true }));
    setSelection({ kind: 'intro', stage: created.stage });
    enterMobileEditorIfNeeded();
  };

  const handleAddLesson = (stage: number) => {
    if (!confirmLeaveUnsaved()) return;
    setPendingPatch({});
    setIntroDirty(false);
    const created = addLessonToStage(stage);
    if (isAwsConfigured && isAwsApiConfigured && authState === 'authorized') {
      awsApi
        .saveLesson(created.id, {
          stage: created.stage,
          index: created.index,
          topic: created.topic,
          book: created.book,
          principleCode: created.principleCode,
          unlockDate: created.unlockDate,
          chapterId: created.chapterId,
          passageRef: created.passageRef,
        })
        .catch(() => {});
    }
    setOpenStages((prev) => ({ ...prev, [stage]: true }));
    setSelectedId(created.id);
    setSelection({ kind: 'lesson', stage, lessonId: created.id });
    setVideoUrlDraft('');
    setTab('info');
    enterMobileEditorIfNeeded();
  };

  const handleResolveVideo = async () => {
    const target = videoUrlDraft.trim();
    if (!target) return;
    const targetLessonId = selectedLesson.id;
    setResolving(true);
    setResolveErr(null);
    setResolveMsg(null);

    try {
      const res = await fetch('/api/videos/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ youtubeUrl: target, downloadSubtitles: true }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        throw new Error(
          'Tính năng tự động lấy phụ đề YouTube chỉ hoạt động khi chạy dev server cục bộ (`npm run dev`).',
        );
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      if (selectedIdRef.current !== targetLessonId) return;

      stagePatch({
        youtubeId: data.youtubeId,
        youtubeUrl: data.youtubeUrl,
        vttPath: data.vttUrl,
        subtitleSource: data.subtitleSource,
        videoTitle: data.title,
        videoDurationSec: data.durationSec,
      });
      setVideoUrlDraft(data.youtubeUrl);
      setResolveMsg(
        `Đã lấy metadata (${formatDuration(data.durationSec)}) · phụ đề: ${
          data.subtitleSource === 'manual'
            ? 'tay (vi)'
            : data.subtitleSource === 'auto'
              ? 'tự động (vi)'
              : 'chưa có'
        }`,
      );
    } catch (err) {
      if (selectedIdRef.current !== targetLessonId) return;
      setResolveErr(
        err instanceof Error
          ? err.message
          : 'Không gọi được /api/videos/resolve. Hãy chạy lại `npm run dev`.',
      );
    } finally {
      if (selectedIdRef.current === targetLessonId) setResolving(false);
    }
  };

  if (isAwsConfigured && authState !== 'authorized') {
    return (
      <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
        <TopNav />
        <main className="flex-1 flex items-center justify-center px-4 py-12">
          <div
            className="w-full max-w-md rounded-2xl border p-6 sm:p-8 text-center space-y-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div
              className="mx-auto w-11 h-11 rounded-full flex items-center justify-center"
              style={{
                backgroundColor: authState === 'forbidden' ? 'var(--bg-panel)' : 'var(--accent-soft)',
                color: authState === 'forbidden' ? 'var(--text-muted)' : 'var(--accent)',
              }}
            >
              {authState === 'loading' ? (
                <Loader2 size={20} className="animate-spin" />
              ) : (
                <ShieldCheck size={20} />
              )}
            </div>

            {authState === 'loading' && (
              <>
                <h1 className="font-serif-bible text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Đang kiểm tra quyền biên soạn...
                </h1>
                <p className="text-[13px]" style={{ color: 'var(--text-subtle)' }}>
                  Xác thực tài khoản Google với hệ thống.
                </p>
              </>
            )}

            {authState === 'signed-out' && (
              <>
                <h1 className="font-serif-bible text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Trang quản trị yêu cầu đăng nhập
                </h1>
                <p className="text-[13px]" style={{ color: 'var(--text-subtle)' }}>
                  Đăng nhập bằng tài khoản Gmail Admin hoặc Mod để truy cập trình biên soạn lộ trình.
                </p>
                <div className="pt-2 flex justify-center">
                  <GoogleAuthButton />
                </div>
              </>
            )}

            {authState === 'forbidden' && (
              <>
                <h1 className="font-serif-bible text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Chưa có quyền biên soạn
                </h1>
                <p className="text-[13px]" style={{ color: 'var(--text-subtle)' }}>
                  {authError
                    ? authError
                    : `Tài khoản ${remoteMe?.email ?? ''} chưa được Admin cấp quyền truy cập trang quản trị.`}
                </p>
                <div className="pt-2 flex justify-center">
                  <GoogleAuthButton />
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav />

      <main className={`flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 py-6 ${viewMode === 'editor' && mobileScreen === 'editor' ? 'pb-36 lg:pb-20 pt-3 lg:pt-6' : 'pb-24 lg:pb-20'}`}>
        {/* Generalized Evergreen Header (hidden in Mobile drill-down editor for max screen height) */}
        <header
          className={`${viewMode === 'editor' && mobileScreen === 'editor' ? 'hidden lg:flex' : 'flex'} flex-col md:flex-row md:items-center justify-between gap-4 mb-5 pb-4 border-b`}
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="space-y-3 min-w-0 max-w-full">
            <div>
              <h1
                className="font-serif-bible text-2xl sm:text-3xl font-semibold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                Quản lý lộ trình
              </h1>
              <p className="text-[12.5px] font-mono-ref mt-0.5" style={{ color: 'var(--text-subtle)' }}>
                {stats.stages} chặng · {stats.total} bài
              </p>
            </div>

            {/* Merged 4-tab switcher */}
            <div className="overflow-x-auto max-w-full pb-0.5">
              <div
                className="inline-flex items-center p-1 rounded-full border gap-1 whitespace-nowrap"
                style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
                role="tablist"
                aria-label="Chế độ hiển thị trang quản trị"
              >
                {[
                  { id: 'editor' as const, label: 'Lộ trình & Bài học', icon: PanelLeft },
                  ...(canViewLearnersTab
                    ? [{ id: 'learners' as const, label: 'Học viên', icon: Users }]
                    : []),
                  ...(isAdmin
                    ? [
                        { id: 'landing' as const, label: 'Trang chủ', icon: Sparkles },
                        { id: 'team' as const, label: 'Phân quyền', icon: ShieldCheck },
                      ]
                    : []),
                ].map((m) => {
                  const Icon = m.icon;
                  const active = viewMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setViewMode(m.id)}
                      className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-full cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                        color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                        boxShadow: active ? 'var(--shadow-card)' : 'none',
                      }}
                    >
                      <Icon size={13} />
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Compact interactive status summary pills (click to filter) */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'untouched', count: stats.untouched },
                { id: 'draft', count: stats.draft },
                { id: 'ready', count: stats.ready },
              ] as const
            ).map((item) => {
              const meta = STATUS_META[item.id];
              const active = statusFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(active ? 'all' : item.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12px] cursor-pointer transition-all"
                  style={{
                    backgroundColor: active ? meta.color : meta.bg,
                    borderColor: active ? meta.color : 'var(--border-subtle)',
                    color: active ? '#FAF9F6' : meta.color,
                  }}
                >
                  <span className="font-medium">{meta.label}</span>
                  <span className="font-mono-ref font-semibold">{item.count}</span>
                </button>
              );
            })}
          </div>
        </header>

        {viewMode === 'team' && <TeamPermissionsPanel />}
        {viewMode === 'landing' && isAdmin && <LandingEditorPanel />}
        {viewMode === 'learners' && canViewLearnersTab && (
          <LearnersPanel
            isAdmin={isAdmin}
            currentEmail={isAwsConfigured ? (remoteMe?.email ?? '') : currentUser.email}
          />
        )}

        {viewMode === 'editor' && (
        <>
        {/* Unified Toolbar (hidden in Mobile drill-down editor for max screen height) */}
        <div
          className={`${mobileScreen === 'editor' ? 'hidden lg:flex' : 'flex'} rounded-2xl border p-3 mb-5 flex-wrap items-center gap-2.5`}
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="relative flex-1 min-w-[180px]">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-subtle)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm chủ đề, sách, NT#..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border text-[12.5px] outline-none"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          {!isAdmin && (
            <div
              className="inline-flex items-center p-1 rounded-full border gap-1"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setModScope('mine')}
                className="text-[11.5px] font-medium px-2.5 py-1 rounded-full cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: modScope === 'mine' ? 'var(--bg-card)' : 'transparent',
                  color: modScope === 'mine' ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: modScope === 'mine' ? 'var(--shadow-card)' : 'none',
                }}
              >
                Bài của {effectiveViewerName} ({myLessonsCount})
              </button>
              <button
                type="button"
                onClick={() => setModScope('all')}
                className="text-[11.5px] font-medium px-2.5 py-1 rounded-full cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: modScope === 'all' ? 'var(--bg-card)' : 'transparent',
                  color: modScope === 'all' ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: modScope === 'all' ? 'var(--shadow-card)' : 'none',
                }}
              >
                Tất cả ({allMergedLessons.length})
              </button>
            </div>
          )}

          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(Number(e.target.value))}
            aria-label="Lọc theo chặng"
            className="px-2.5 py-1.5 rounded-lg border text-[12px] outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <option value={0}>Tất cả chặng ({allCheckpoints.length})</option>
            {allCheckpoints.map((cp) => (
              <option key={cp.stage} value={cp.stage}>
                Chặng {cp.stage}
              </option>
            ))}
          </select>

          {isAdmin && (
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value as OwnerFilter)}
              aria-label="Lọc theo người phụ trách"
              className="px-2.5 py-1.5 rounded-lg border text-[12px] outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="all">Mọi người soạn</option>
              {OWNERS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Lọc theo trạng thái"
            className="px-2.5 py-1.5 rounded-lg border text-[12px] outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="all">Mọi trạng thái</option>
            <option value="untouched">Chưa edit</option>
            <option value="draft">Bản nháp</option>
            <option value="ready">Sẵn sàng học</option>
          </select>

          {perms.canAddLessons && (
            <button
              type="button"
              onClick={handleAddStage}
              className="tactile-btn inline-flex items-center gap-1.5 text-[12px] font-semibold px-3.5 py-1.5 rounded-full cursor-pointer whitespace-nowrap ml-auto"
            >
              <Plus size={13} strokeWidth={2.3} />
              Thêm chặng mới
            </button>
          )}
        </div>

        {/* Unified 2-Pane Workspace (Desktop) / MD3 Drill-Down (Mobile <lg) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Collapsible Stage Tree (exact Roadmap order) */}
          <aside
            ref={leftListRef}
            className={`${mobileScreen === 'editor' ? 'hidden lg:block' : 'block'} lg:col-span-5 rounded-2xl border overflow-hidden lg:max-h-[calc(100vh-230px)] lg:overflow-y-auto`}
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            {filteredStages.length === 0 ? (
              <div className="p-6 text-center space-y-2.5">
                <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
                  Không tìm thấy chặng hoặc bài phù hợp.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setStageFilter(0);
                    setOwnerFilter('all');
                    setStatusFilter('all');
                  }}
                  className="tactile-pill text-[12px] font-medium px-3.5 py-1.5 rounded-full cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Đặt lại bộ lọc
                </button>
              </div>
            ) : (
              filteredStages.map(({ checkpoint, stageLessons }) => {
                const isOpen =
                  search.trim() !== '' ||
                  ownerFilter !== 'all' ||
                  statusFilter !== 'all' ||
                  Boolean(openStages[checkpoint.stage]);
                const introActive =
                  selection.kind === 'intro' && selection.stage === checkpoint.stage;
                const rewindActive =
                  selection.kind === 'rewind' && selection.stage === checkpoint.stage;
                const introPreview =
                  stageIntroOverrides[checkpoint.stage]?.title?.trim() ||
                  stageLessons[0]?.topic ||
                  `Chặng ${checkpoint.stage}`;
                const rewindTitle =
                  rewindOverrides[checkpoint.stage]?.title || checkpoint.title;
                const rewindDate = rewindOverrides[checkpoint.stage]?.unlockDate
                  ? formatIsoToDmy(rewindOverrides[checkpoint.stage]!.unlockDate!)
                  : checkpoint.unlockDateDisplay;
                const hasFooter =
                  perms.canAddLessons ||
                  (isAdmin && customStageNumbers.has(checkpoint.stage));

                return (
                  <div
                    key={checkpoint.id}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenStages((prev) => ({
                          ...prev,
                          [checkpoint.stage]: !prev[checkpoint.stage],
                        }))
                      }
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer lg:sticky lg:top-0 lg:z-10"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        color: 'var(--text-subtle)',
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="font-mono-ref text-[11px] font-semibold uppercase tracking-[0.12em]"
                          style={{ color: 'var(--accent)' }}
                        >
                          Chặng {checkpoint.stage}
                        </span>
                        <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                          {stageLessons.length} bài
                        </span>
                      </div>
                      {isOpen ? (
                        <ChevronUp size={15} style={{ color: 'var(--text-subtle)' }} />
                      ) : (
                        <ChevronDown size={15} style={{ color: 'var(--text-subtle)' }} />
                      )}
                    </button>

                    {isOpen && (
                      <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                        {/* 1. Card mở đầu chặng (Admin) — no redundant "Đầu chặng" pill */}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleSelectIntro(checkpoint.stage)}
                            className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
                            style={{
                              backgroundColor: introActive
                                ? 'var(--sage-soft)'
                                : 'color-mix(in srgb, var(--bg-canvas) 65%, var(--bg-card))',
                              borderLeft: introActive
                                ? '3px solid var(--sage)'
                                : '3px solid transparent',
                            }}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: 'var(--sage-soft)',
                                  color: 'var(--sage)',
                                }}
                              >
                                <BookOpen size={12} strokeWidth={2.2} />
                              </span>
                              <div className="min-w-0">
                                <div
                                  className="text-[13px] font-semibold truncate"
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  Card mở đầu chặng
                                </div>
                                <div
                                  className="text-[11px] truncate"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  {introPreview}
                                </div>
                              </div>
                            </div>
                            <ChevronRight
                              size={15}
                              className="lg:hidden shrink-0"
                              style={{ color: 'var(--text-subtle)' }}
                            />
                          </button>
                        )}

                        {/* 2. Lessons */}
                        {stageLessons.map((lesson) => {
                          const active =
                            selection.kind === 'lesson' && lesson.id === selectedLesson.id;
                          const derived = getDerivedStatus(lesson);
                          const statusMeta = STATUS_META[derived];
                          return (
                            <button
                              key={lesson.id}
                              ref={(el) => {
                                lessonRowRefs.current[lesson.id] = el;
                              }}
                              type="button"
                              onClick={() => handleSelectLesson(lesson)}
                              className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
                              style={{
                                scrollMarginTop: '44px',
                                scrollMarginBottom: '16px',
                                backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                                borderLeft: active
                                  ? '3px solid var(--accent)'
                                  : '3px solid transparent',
                              }}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="w-6 h-6 rounded-full font-mono-ref text-[11px] font-semibold flex items-center justify-center shrink-0"
                                  style={{
                                    backgroundColor: statusMeta.bg,
                                    color: statusMeta.color,
                                  }}
                                >
                                  {lesson.index}
                                </span>
                                <div className="min-w-0">
                                  <div
                                    className="text-[13px] font-semibold truncate"
                                    style={{ color: 'var(--text-primary)' }}
                                  >
                                    {lesson.topic}
                                  </div>
                                  <div
                                    className="text-[11px] truncate flex items-center gap-1.5"
                                    style={{ color: 'var(--text-muted)' }}
                                  >
                                    <span>
                                      {lesson.passageRef
                                        ? lesson.principleCode?.trim()
                                          ? `${lesson.passageRef} · ${lesson.principleCode.trim()}`
                                          : lesson.passageRef
                                        : lesson.principleCode?.trim()
                                          ? `${lesson.book} · ${lesson.principleCode.trim()}`
                                          : lesson.book}
                                    </span>
                                    <span>·</span>
                                    <span>{lesson.unlockDateDisplay}</span>
                                    {lesson.hasOverride && (
                                      <span style={{ color: 'var(--accent)' }}>• Đã sửa</span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <span
                                  className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full"
                                  style={{
                                    backgroundColor: 'var(--bg-panel)',
                                    color: 'var(--text-muted)',
                                  }}
                                >
                                  <User size={9} />
                                  {resolveOwnerLabel(lesson)}
                                </span>
                                <span
                                  className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full"
                                  style={{
                                    backgroundColor: statusMeta.bg,
                                    color: statusMeta.color,
                                  }}
                                >
                                  {lesson.youtubeId && <Film size={10} />}
                                  {statusMeta.label}
                                </span>
                              </div>
                            </button>
                          );
                        })}

                        {/* 3. Nhìn lại Chặng N (Admin) — no redundant "Cuối chặng" pill */}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleSelectRewind(checkpoint.stage)}
                            className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2.5 cursor-pointer transition-colors"
                            style={{
                              backgroundColor: rewindActive
                                ? 'var(--accent-soft)'
                                : 'color-mix(in srgb, var(--bg-canvas) 65%, var(--bg-card))',
                              borderLeft: rewindActive
                                ? '3px solid var(--accent)'
                                : '3px solid transparent',
                            }}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-5 h-5 rounded-md rotate-45 flex items-center justify-center shrink-0 mx-0.5"
                                style={{
                                  backgroundColor: 'var(--accent-soft)',
                                  color: 'var(--accent)',
                                }}
                              >
                                <Sparkles size={11} className="-rotate-45" />
                              </span>
                              <div className="min-w-0">
                                <div
                                  className="text-[13px] font-semibold truncate"
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  {rewindTitle}
                                </div>
                                <div
                                  className="text-[11px] truncate"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  Mở ngày {rewindDate}
                                </div>
                              </div>
                            </div>
                            <ChevronRight
                              size={15}
                              className="lg:hidden shrink-0"
                              style={{ color: 'var(--text-subtle)' }}
                            />
                          </button>
                        )}

                        {/* 4. Stage Footer: + Thêm bài & Xóa chặng */}
                        {hasFooter && (
                          <div
                            className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2"
                            style={{ backgroundColor: 'color-mix(in srgb, var(--bg-panel) 55%, var(--bg-card))' }}
                          >
                            {perms.canAddLessons ? (
                              <button
                                type="button"
                                onClick={() => handleAddLesson(checkpoint.stage)}
                                className="inline-flex items-center gap-1 text-[11.5px] font-semibold px-2.5 py-1 rounded-full border border-dashed cursor-pointer hover:opacity-85"
                                style={{
                                  backgroundColor: 'var(--bg-card)',
                                  borderColor: 'var(--accent)',
                                  color: 'var(--accent)',
                                }}
                              >
                                <Plus size={12} />
                                Thêm bài vào Chặng {checkpoint.stage}
                              </button>
                            ) : <span />}

                            {isAdmin && customStageNumbers.has(checkpoint.stage) && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Xóa Chặng ${checkpoint.stage} và các bài bên trong?`)) {
                                    if (selectedLesson.stage === checkpoint.stage) {
                                      const fallback = lessons.find((l) => l.stage !== checkpoint.stage);
                                      if (fallback) {
                                        setSelectedId(fallback.id);
                                        setSelection({ kind: 'lesson', stage: fallback.stage, lessonId: fallback.id });
                                      }
                                    }
                                    deleteCustomStage(checkpoint.stage);
                                  }
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-full cursor-pointer hover:opacity-80"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                <Trash2 size={11} />
                                Xóa chặng
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </aside>

          {/* RIGHT: Sticky Contextual Editor (Intro | Lesson | Rewind) */}
          <section
            className={`${mobileScreen === 'list' ? 'hidden lg:block' : 'block'} lg:col-span-7 rounded-2xl border overflow-x-clip lg:overflow-visible lg:sticky lg:top-16`}
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {/* Mobile Sticky Drill-Down Sub-Header */}
            <div
              className="lg:hidden sticky top-12 z-20 px-3 py-2.5 border-b flex items-center justify-between gap-2 backdrop-blur-md"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-card) 96%, transparent)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={handleMobileBack}
                className="inline-flex items-center gap-1 text-[12px] font-semibold px-2.5 py-1.5 rounded-xl border cursor-pointer shrink-0"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <ChevronLeft size={14} strokeWidth={2.4} />
                Danh sách
              </button>

              <span
                className="font-mono-ref text-[11px] font-medium truncate"
                style={{ color: 'var(--text-muted)' }}
              >
                {flatStudioItems[currentStudioIdx]?.label ?? `Chặng ${selection.stage}`}
              </span>

              <div className="inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={currentStudioIdx <= 0}
                  onClick={() => handleStepStudioItem(-1)}
                  aria-label="Mục trước"
                  className="w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ChevronLeft size={15} strokeWidth={2.3} />
                </button>
                <button
                  type="button"
                  disabled={currentStudioIdx < 0 || currentStudioIdx >= flatStudioItems.length - 1}
                  onClick={() => handleStepStudioItem(1)}
                  aria-label="Mục tiếp theo"
                  className="w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ChevronRight size={15} strokeWidth={2.3} />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-5">
              {/* CONTEXT 1: Inline Stage Intro Editor */}
              {selection.kind === 'intro' && (() => {
                const stageLessons = allMergedLessons.filter((l) => l.stage === selection.stage);
                const defaultTitle = stageLessons[0]?.topic ?? `Chặng ${selection.stage}`;
                const books = Array.from(new Set(stageLessons.map((l) => l.book))).join(', ');
                const defaultSummary = books
                  ? `Khám phá chủ đề “${defaultTitle}” qua ${stageLessons.length} bài học từ sách ${books}.`
                  : `Cùng suy ngẫm chủ đề “${defaultTitle}” qua ${stageLessons.length} bài học ngắn.`;
                return (
                  <StageIntroInlineEditor
                    key={selection.stage}
                    stage={selection.stage}
                    defaultTitle={defaultTitle}
                    defaultSummary={defaultSummary}
                    onDirtyChange={setIntroDirty}
                    registerSaveRef={introSaveRef}
                    registerDiscardRef={introDiscardRef}
                  />
                );
              })()}

              {/* CONTEXT 2: Inline Rewind Checkpoint Editor */}
              {selection.kind === 'rewind' && (() => {
                const cp = allCheckpoints.find((c) => c.stage === selection.stage);
                if (!cp) return null;
                const rw = rewindOverrides[selection.stage] ?? {};
                return (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p
                          className="font-mono-ref text-[10.5px] uppercase tracking-[0.16em]"
                          style={{ color: 'var(--accent)' }}
                        >
                          Chặng {selection.stage} · Cột mốc Nhìn lại
                        </p>
                        <h2
                          className="font-serif-bible text-2xl font-semibold mt-0.5"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {rw.title ?? cp.title}
                        </h2>
                      </div>
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full"
                        style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                      >
                        <Check size={11} />
                        Tự lưu nháp
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block space-y-1">
                          <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                            Tiêu đề mốc
                          </span>
                          <input
                            type="text"
                            value={rw.title ?? cp.title}
                            onChange={(e) => updateRewind(selection.stage, { title: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none"
                            style={{
                              backgroundColor: 'var(--bg-panel)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          />
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                            Ngày mở khóa
                          </span>
                          <input
                            type="date"
                            value={rw.unlockDate ?? cp.unlockDate}
                            onChange={(e) =>
                              updateRewind(selection.stage, { unlockDate: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl border text-[13px] font-mono-ref outline-none"
                            style={{
                              backgroundColor: 'var(--bg-panel)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          />
                        </label>
                      </div>

                      <label className="block space-y-1">
                        <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                          Thông điệp chủ đề chặng
                        </span>
                        <input
                          type="text"
                          value={rw.subtitle ?? ''}
                          placeholder="vd: Ba bước đi, một sợi chỉ"
                          onChange={(e) => updateRewind(selection.stage, { subtitle: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none"
                          style={{
                            backgroundColor: 'var(--bg-panel)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                          Sợi chỉ đỏ 1 (Bài 1 → Bài 2)
                        </span>
                        <textarea
                          rows={2}
                          value={rw.threadInsight1 ?? ''}
                          placeholder="Ý liên kết giữa bài đầu và bài giữa trong chặng..."
                          onChange={(e) =>
                            updateRewind(selection.stage, { threadInsight1: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border text-[12.5px] outline-none resize-y"
                          style={{
                            backgroundColor: 'var(--bg-panel)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                          Sợi chỉ đỏ 2 (Bài 2 → Bài 3)
                        </span>
                        <textarea
                          rows={2}
                          value={rw.threadInsight2 ?? ''}
                          placeholder="Ý liên kết giữa bài giữa và bài cuối trong chặng..."
                          onChange={(e) =>
                            updateRewind(selection.stage, { threadInsight2: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border text-[12.5px] outline-none resize-y"
                          style={{
                            backgroundColor: 'var(--bg-panel)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <label className="block space-y-1">
                          <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                            Tham chiếu câu neo
                          </span>
                          <input
                            type="text"
                            value={rw.fallbackAnchorRef ?? ''}
                            placeholder="vd: Rô-ma 10:9"
                            onChange={(e) =>
                              updateRewind(selection.stage, { fallbackAnchorRef: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl border text-[12.5px] font-mono-ref outline-none"
                            style={{
                              backgroundColor: 'var(--bg-panel)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          />
                        </label>

                        <label className="block space-y-1 sm:col-span-2">
                          <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                            Câu Kinh Thánh neo mặc định
                          </span>
                          <input
                            type="text"
                            value={rw.fallbackAnchorText ?? ''}
                            placeholder="Nội dung câu Kinh Thánh gợi ý..."
                            onChange={(e) =>
                              updateRewind(selection.stage, { fallbackAnchorText: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-xl border text-[12.5px] outline-none"
                            style={{
                              backgroundColor: 'var(--bg-panel)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* CONTEXT 3: Lesson Editor */}
              {selection.kind === 'lesson' && (
              <>
            {/* Selected lesson heading */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p
                  className="font-mono-ref text-[10.5px] uppercase tracking-[0.16em]"
                  style={{ color: 'var(--accent)' }}
                >
                  Bài {selectedLesson.index} · Chặng {selectedLesson.stage}
                </p>
                <h2
                  className="font-serif-bible text-2xl font-semibold mt-0.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {selectedLesson.topic}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isReadOnlyLesson ? (
                  <span
                    className="inline-flex items-center gap-1.5 text-[11.5px] font-medium px-3 py-1.5 rounded-full border"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <Lock size={11} className="opacity-75 shrink-0" />
                    Chỉ xem · Phụ trách: {resolveOwnerLabel(selectedLesson)}
                  </span>
                ) : (
                  <>
                    {customLessonIds.has(selectedLesson.id) &&
                      (isAdmin || perms.canAddLessons) && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Xóa "${selectedLesson.topic}"?`)) {
                            const fallbackId = lessons.find((l) => l.id !== selectedLesson.id)?.id ?? '';
                            const targetId = selectedLesson.id;
                            deleteCustomLesson(targetId);
                            if (isAwsConfigured && isAwsApiConfigured && authState === 'authorized' && isAdmin) {
                              awsApi.deleteLesson(targetId).catch(() => {});
                            }
                            setSelectedId(fallbackId);
                          }
                        }}
                        title="Xóa bài mới tạo"
                        className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <Trash2 size={11} />
                        Xóa bài
                      </button>
                    )}
                    {selectedLesson.hasOverride && (
                      <button
                        type="button"
                        onClick={() => setConfirmResetOpen(true)}
                        title="Đặt lại riêng bài này về dữ liệu gốc"
                        className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <RotateCcw size={11} />
                        Đặt lại
                      </button>
                    )}
                    {isDirty && (
                      <button
                        type="button"
                        onClick={handleDiscardPending}
                        className="text-[11px] px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-80"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        Hủy nháp
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!isDirty || savingLesson}
                      onClick={() => void handleSavePending()}
                      className="tactile-btn inline-flex items-center gap-1 text-[11.5px] font-semibold px-3.5 py-1.5 rounded-full cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {savingLesson ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <Check size={12} strokeWidth={2.4} />
                      )}
                      {savingLesson ? 'Đang lưu...' : savedFlash ? 'Đã lưu' : isDirty ? 'Lưu thay đổi' : 'Đã lưu'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {conflictState && !isReadOnlyLesson && (
              <div
                className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2.5 text-[12px]"
                style={{
                  backgroundColor: '#FEF3C7',
                  borderColor: '#D97706',
                  color: '#92400E',
                }}
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{conflictState.message}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (conflictState.serverLesson) {
                        hydrateOverrides({ [selectedLesson.id]: conflictState.serverLesson });
                      }
                      setPendingPatch({});
                      setConflictState(null);
                    }}
                    className="font-semibold px-2.5 py-1 rounded-full border cursor-pointer"
                    style={{ backgroundColor: '#FFFBEB', borderColor: '#D97706', color: '#92400E' }}
                  >
                    Tải bản mới
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSavePending(true)}
                    className="font-semibold px-2.5 py-1 rounded-full cursor-pointer"
                    style={{ backgroundColor: '#D97706', color: '#FFFBEB' }}
                  >
                    Ghi đè bản của tôi
                  </button>
                </div>
              </div>
            )}

            {isDirty && !isReadOnlyLesson && !conflictState && (
              <p
                className="text-[11.5px] px-3 py-1.5 rounded-xl border"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent)',
                  color: 'var(--accent)',
                }}
              >
                Bạn đang có thay đổi nháp trên bộ nhớ tạm — bấm <strong>Lưu thay đổi</strong> để ghi lại.
              </p>
            )}

            {/* Editor Tabs */}
            <div
              className="flex gap-1.5 border-b pb-3 overflow-x-auto max-w-full"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {[
                { id: 'info' as const, label: 'Thông tin & Lịch', icon: BookOpen, locked: !perms.canEditInfoAndSchedule },
                { id: 'video' as const, label: 'Video & Phụ đề CC', icon: Film, locked: !perms.canEditVideo },
                { id: 'questions' as const, label: `Câu hỏi (${displayLesson.studyQuestions.length + displayLesson.videoQuestions.length})`, icon: HelpCircle, locked: !perms.canEditQuestions },
              ].map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium px-3.5 py-1.5 rounded-full border cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-panel)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: active ? 'var(--accent-ink)' : 'var(--text-muted)',
                    }}
                  >
                    <Icon size={13} />
                    {t.locked && <Lock size={11} className="opacity-75 shrink-0" />}
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: Info, Owner, Unlock Date, Status */}
            {tab === 'info' && !perms.canEditInfoAndSchedule && (
              <div className="space-y-4">
                <div
                  className="rounded-xl border p-4 space-y-4"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    <Lock size={11} className="opacity-75 shrink-0" />
                    Thông tin bài học (chỉ xem)
                  </div>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                    <div className="sm:col-span-2 space-y-0.5">
                      <dt className="text-[11px] font-medium" style={{ color: 'var(--text-subtle)' }}>
                        Chủ đề bài học
                      </dt>
                      <dd className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {displayLesson.topic || '—'}
                      </dd>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-[11px] font-medium" style={{ color: 'var(--text-subtle)' }}>
                        Đoạn Kinh Thánh / Sách
                      </dt>
                      <dd className="text-[13.5px] font-medium flex flex-wrap items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                        <span>{displayLesson.passageRef || displayLesson.book || '—'}</span>
                        {displayLesson.principleCode && (
                          <span
                            className="font-mono-ref text-[10.5px] px-1.5 py-0.5 rounded border"
                            style={{
                              backgroundColor: 'var(--bg-card)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            {displayLesson.principleCode}
                          </span>
                        )}
                      </dd>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-[11px] font-medium inline-flex items-center gap-1" style={{ color: 'var(--text-subtle)' }}>
                        <Calendar size={11} />
                        Ngày mở khóa
                      </dt>
                      <dd className="font-mono-ref text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>
                        {displayLesson.unlockDateDisplay || displayLesson.unlockDate || '—'}
                      </dd>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-[11px] font-medium" style={{ color: 'var(--text-subtle)' }}>
                        Phụ trách
                      </dt>
                      <dd className="text-[13px] font-medium inline-flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                        <User size={12} style={{ color: 'var(--text-muted)' }} />
                        {resolveOwnerLabel(displayLesson)}
                      </dd>
                    </div>

                    <div className="space-y-0.5">
                      <dt className="text-[11px] font-medium" style={{ color: 'var(--text-subtle)' }}>
                        Trạng thái
                      </dt>
                      <dd>
                        {(() => {
                          const meta = STATUS_META[getDerivedStatus(selectedLesson)];
                          return (
                            <span
                              className="inline-block text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap"
                              style={{ backgroundColor: meta.bg, color: meta.color }}
                            >
                              {meta.label}
                            </span>
                          );
                        })()}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Live Bible Preview Trigger + Panel (always enabled for Mods authoring questions) */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                      Nguồn: <span className="font-mono-ref">Việt 1934 &amp; Anh NET (cache S3)</span>
                    </span>
                    <button
                      type="button"
                      disabled={bibleLoading || normalizePassages(displayLesson).length === 0}
                      onClick={handlePreviewBible}
                      className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-full border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent)',
                      }}
                    >
                      {bibleLoading ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <BookOpen size={12} />
                      )}
                      Xem trước Kinh Thánh
                    </button>
                  </div>

                  {bibleError && (
                    <p
                      className="text-[12px] px-3 py-2 rounded-xl border"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--accent)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {bibleError}
                    </p>
                  )}

                  {biblePreview && (
                    <div
                      className="rounded-xl border p-4 max-h-60 overflow-y-auto space-y-2.5"
                      style={{
                        backgroundColor: 'var(--bg-quote)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <p
                        className="font-mono-ref text-[10.5px] uppercase tracking-[0.14em]"
                        style={{ color: 'var(--accent)' }}
                      >
                        {displayLesson.passageRef} · {biblePreview.length} câu
                      </p>
                      <div
                        className="font-serif-bible text-[13.5px] leading-relaxed space-y-2"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {(passageSegmentsPreview ?? []).map((seg) => (
                          <div key={seg.id} className="space-y-1">
                            {(passageSegmentsPreview?.length ?? 0) > 1 && (
                              <p className="font-mono-ref text-[10.5px] font-semibold uppercase" style={{ color: 'var(--accent)' }}>
                                {seg.label}
                              </p>
                            )}
                            {seg.verses.map((v) => (
                              <p key={`${seg.id}-${v.verse}`}>
                                <sup
                                  className="font-mono-ref text-[10px] mr-1"
                                  style={{ color: 'var(--accent)' }}
                                >
                                  {v.verse}
                                </sup>
                                {v.vi}
                              </p>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'info' && perms.canEditInfoAndSchedule && (
              <div className="space-y-4">
                <fieldset
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
                >
                  <label className="space-y-1 block sm:col-span-2">
                    <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Chủ đề bài học
                    </span>
                    <input
                      type="text"
                      value={displayLesson.topic}
                      onChange={(e) => stagePatch({ topic: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border text-[13.5px] outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  {/* Multi-passage Kinh Thánh builder (66 books OT+NT, chapter/verse ranges) */}
                  <div className="sm:col-span-2 space-y-2.5">
                    {(() => {
                      const currentPassages = normalizePassages(displayLesson);
                      const applyPassages = (nextList: PassageRange[]) => {
                        setBiblePreview(null);
                        setPassageSegmentsPreview(null);
                        setBibleError(null);
                        const first = nextList[0];
                        const firstMeta = first ? getBookMeta(first.book) : undefined;
                        const summaryRef = formatPassagesList(nextList);
                        stagePatch({
                          passages: nextList,
                          book: first?.book || '',
                          chapterId:
                            firstMeta && first.startChapter >= 1
                              ? `${firstMeta.apiCode.toLowerCase()}-${first.startChapter}`
                              : null,
                          passageRef: summaryRef || null,
                        });
                      };
                      const updateRow = (idx: number, patch: Partial<PassageRange>) => {
                        const base = currentPassages.length > 0
                          ? currentPassages
                          : [{ id: 'p-1', book: 'Rô-ma', startChapter: 1 }];
                        const next = base.map((row, i) => (i === idx ? { ...row, ...patch } : row));
                        applyPassages(next);
                      };
                      const addRow = () => {
                        if (currentPassages.length >= 6) return;
                        const nextId = `p-${Date.now().toString(36)}`;
                        const lastBook = currentPassages[currentPassages.length - 1]?.book || 'Rô-ma';
                        applyPassages([
                          ...currentPassages,
                          { id: nextId, book: lastBook, startChapter: 1 },
                        ]);
                      };
                      const removeRow = (idx: number) => {
                        const next = currentPassages.filter((_, i) => i !== idx);
                        applyPassages(next);
                      };

                      return (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                              Phân đoạn Kinh Thánh (đủ 66 sách · hỗ trợ nhiều đoạn &amp; cắt câu)
                            </span>
                            <button
                              type="button"
                              disabled={currentPassages.length >= 6}
                              onClick={addRow}
                              className="inline-flex items-center gap-1 text-[11.5px] font-semibold px-2.5 py-1 rounded-full border cursor-pointer disabled:opacity-45 hover:opacity-85"
                              style={{
                                backgroundColor: 'var(--accent-soft)',
                                borderColor: 'var(--accent)',
                                color: 'var(--accent)',
                              }}
                            >
                              <Plus size={12} />
                              Thêm phân đoạn
                            </button>
                          </div>

                          {currentPassages.length === 0 ? (
                            <p className="text-[12px] italic px-3 py-2 rounded-xl border border-dashed" style={{ color: 'var(--text-subtle)', borderColor: 'var(--border-subtle)' }}>
                              Chưa chọn phân đoạn nào. Bấm &ldquo;+ Thêm phân đoạn&rdquo; để thêm sách, đoạn và câu.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {currentPassages.map((row, idx) => {
                                const meta = getBookMeta(row.book);
                                const maxCh = meta?.chapters ?? 150;
                                return (
                                  <div
                                    key={row.id || idx}
                                    className="rounded-xl border p-2.5 space-y-2"
                                    style={{
                                      backgroundColor: 'var(--bg-panel)',
                                      borderColor: 'var(--border-subtle)',
                                    }}
                                  >
                                    <div className="flex items-center gap-2">
                                      <select
                                        value={meta ? row.book : ''}
                                        onChange={(e) => {
                                          const nextBook = e.target.value;
                                          const nextMeta = getBookMeta(nextBook);
                                          const nextCh =
                                            nextMeta && row.startChapter >= 1 && row.startChapter <= nextMeta.chapters
                                              ? row.startChapter
                                              : 1;
                                          updateRow(idx, {
                                            book: nextBook,
                                            startChapter: nextCh,
                                            endChapter: undefined,
                                            startVerse: undefined,
                                            endVerse: undefined,
                                          });
                                        }}
                                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border text-[12.5px] outline-none cursor-pointer"
                                        style={{
                                          backgroundColor: 'var(--bg-card)',
                                          borderColor: 'var(--border-subtle)',
                                          color: 'var(--text-primary)',
                                        }}
                                      >
                                        <option value="">Chọn sách...</option>
                                        <optgroup label="Cựu Ước (39 sách)">
                                          {OT_BOOKS_CATALOG.map((b) => (
                                            <option key={b.apiCode} value={b.name}>
                                              {b.name}
                                            </option>
                                          ))}
                                        </optgroup>
                                        <optgroup label="Tân Ước (27 sách)">
                                          {NT_ONLY_CATALOG.map((b) => (
                                            <option key={b.apiCode} value={b.name}>
                                              {b.name}
                                            </option>
                                          ))}
                                        </optgroup>
                                      </select>
                                      {currentPassages.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() => removeRow(idx)}
                                          title="Xóa phân đoạn này"
                                          className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                                          style={{
                                            backgroundColor: 'var(--bg-card)',
                                            borderColor: 'var(--border-subtle)',
                                            color: '#A65A3A',
                                          }}
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      )}
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px]">
                                      <label className="space-y-0.5 block">
                                        <span style={{ color: 'var(--text-subtle)' }}>Từ đoạn</span>
                                        <input
                                          type="number"
                                          min={1}
                                          max={maxCh}
                                          value={row.startChapter || ''}
                                          onChange={(e) => {
                                            const v = Math.max(1, Math.min(maxCh, Number(e.target.value) || 1));
                                            updateRow(idx, {
                                              startChapter: v,
                                              endChapter:
                                                row.endChapter && row.endChapter < v ? v : row.endChapter,
                                            });
                                          }}
                                          className="w-full px-2 py-1 rounded-lg border font-mono-ref outline-none"
                                          style={{
                                            backgroundColor: 'var(--bg-card)',
                                            borderColor: 'var(--border-subtle)',
                                            color: 'var(--text-primary)',
                                          }}
                                        />
                                      </label>
                                      <label className="space-y-0.5 block">
                                        <span style={{ color: 'var(--text-subtle)' }}>Từ câu (tùy chọn)</span>
                                        <input
                                          type="number"
                                          min={1}
                                          placeholder="1"
                                          value={row.startVerse ?? ''}
                                          onChange={(e) => {
                                            const raw = e.target.value.trim();
                                            updateRow(idx, {
                                              startVerse: raw ? Math.max(1, Number(raw) || 1) : undefined,
                                            });
                                          }}
                                          className="w-full px-2 py-1 rounded-lg border font-mono-ref outline-none"
                                          style={{
                                            backgroundColor: 'var(--bg-card)',
                                            borderColor: 'var(--border-subtle)',
                                            color: 'var(--text-primary)',
                                          }}
                                        />
                                      </label>
                                      <label className="space-y-0.5 block">
                                        <span style={{ color: 'var(--text-subtle)' }}>Đến đoạn (tùy chọn)</span>
                                        <input
                                          type="number"
                                          min={row.startChapter || 1}
                                          max={Math.min(maxCh, (row.startChapter || 1) + 4)}
                                          placeholder={String(row.startChapter || 1)}
                                          value={row.endChapter ?? ''}
                                          onChange={(e) => {
                                            const raw = e.target.value.trim();
                                            if (!raw) {
                                              updateRow(idx, { endChapter: undefined });
                                              return;
                                            }
                                            const ec = Math.max(
                                              row.startChapter || 1,
                                              Math.min(maxCh, (row.startChapter || 1) + 4, Number(raw) || row.startChapter || 1),
                                            );
                                            updateRow(idx, { endChapter: ec });
                                          }}
                                          className="w-full px-2 py-1 rounded-lg border font-mono-ref outline-none"
                                          style={{
                                            backgroundColor: 'var(--bg-card)',
                                            borderColor: 'var(--border-subtle)',
                                            color: 'var(--text-primary)',
                                          }}
                                        />
                                      </label>
                                      <label className="space-y-0.5 block">
                                        <span style={{ color: 'var(--text-subtle)' }}>Đến câu (tùy chọn)</span>
                                        <input
                                          type="number"
                                          min={1}
                                          placeholder="Hết"
                                          value={row.endVerse ?? ''}
                                          onChange={(e) => {
                                            const raw = e.target.value.trim();
                                            updateRow(idx, {
                                              endVerse: raw ? Math.max(1, Number(raw) || 1) : undefined,
                                            });
                                          }}
                                          className="w-full px-2 py-1 rounded-lg border font-mono-ref outline-none"
                                          style={{
                                            backgroundColor: 'var(--bg-card)',
                                            borderColor: 'var(--border-subtle)',
                                            color: 'var(--text-primary)',
                                          }}
                                        />
                                      </label>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Live Bible Preview Trigger + Panel */}
                  <div className="sm:col-span-2 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                        Nguồn: <span className="font-mono-ref">Việt 1934 &amp; Anh NET (cache S3)</span>
                      </span>
                      <button
                        type="button"
                        disabled={bibleLoading || normalizePassages(displayLesson).length === 0}
                        onClick={handlePreviewBible}
                        className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-full border cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed hover:opacity-85"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--accent)',
                          color: 'var(--accent)',
                        }}
                      >
                        {bibleLoading ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <BookOpen size={12} />
                        )}
                        Xem trước Kinh Thánh
                      </button>
                    </div>

                    {bibleError && (
                      <p
                        className="text-[12px] px-3 py-2 rounded-xl border"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--accent)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {bibleError}
                      </p>
                    )}

                    {biblePreview && (
                      <div
                        className="rounded-xl border p-4 max-h-60 overflow-y-auto space-y-2.5"
                        style={{
                          backgroundColor: 'var(--bg-quote)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <p
                          className="font-mono-ref text-[10.5px] uppercase tracking-[0.14em]"
                          style={{ color: 'var(--accent)' }}
                        >
                          {displayLesson.passageRef} · {biblePreview.length} câu
                        </p>
                        <div
                          className="font-serif-bible text-[13.5px] leading-relaxed space-y-2"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {(passageSegmentsPreview ?? []).map((seg) => (
                            <div key={seg.id} className="space-y-1">
                              {(passageSegmentsPreview?.length ?? 0) > 1 && (
                                <p className="font-mono-ref text-[10.5px] font-semibold uppercase" style={{ color: 'var(--accent)' }}>
                                  {seg.label}
                                </p>
                              )}
                              {seg.verses.map((v) => (
                                <p key={`${seg.id}-${v.verse}`}>
                                  <sup
                                    className="font-mono-ref text-[10px] mr-1"
                                    style={{ color: 'var(--accent)' }}
                                  >
                                    {v.verse}
                                  </sup>
                                  {v.vi}
                                </p>
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <label className="space-y-1 block sm:col-span-2">
                    <span className="text-[11.5px] font-semibold inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                      <Calendar size={12} />
                      Ngày mở khóa
                    </span>
                    <input
                      type="date"
                      value={displayLesson.unlockDate}
                      onChange={(e) => {
                        if (!e.target.value) return;
                        stagePatch({ unlockDate: e.target.value });
                      }}
                      className="w-full px-3 py-2 rounded-xl border text-[13px] font-mono-ref outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>
                </fieldset>

                {/* Assign Owner (Admin only — loads live members from DynamoDB TeamMembersTable) */}
                <div className="space-y-1.5">
                  <span className="text-[11.5px] font-semibold block" style={{ color: 'var(--text-muted)' }}>
                    Phân công người soạn
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {isAdmin ? (
                      <>
                        <button
                          type="button"
                          onClick={() => stagePatch({ ownerEmail: null })}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-[12.5px] font-medium cursor-pointer transition-colors"
                          style={{
                            backgroundColor: !displayLesson.ownerEmail ? 'var(--bg-card)' : 'var(--bg-panel)',
                            borderColor: !displayLesson.ownerEmail ? 'var(--border-strong, var(--accent))' : 'var(--border-subtle)',
                            color: !displayLesson.ownerEmail ? 'var(--text-primary)' : 'var(--text-muted)',
                          }}
                        >
                          Chưa phân công
                        </button>
                        {teamOptions.map((member) => {
                          const active =
                            Boolean(displayLesson.ownerEmail) &&
                            displayLesson.ownerEmail?.toLowerCase() === member.email;
                          return (
                            <button
                              key={member.email}
                              type="button"
                              onClick={() => stagePatch({ ownerEmail: member.email })}
                              title={member.email}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-[12.5px] font-semibold cursor-pointer transition-colors"
                              style={{
                                backgroundColor: active ? 'var(--accent)' : 'var(--bg-panel)',
                                borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                                color: active ? 'var(--accent-ink)' : 'var(--text-primary)',
                              }}
                            >
                              <User size={12} />
                              {member.name}
                              <span className="font-mono-ref text-[10px] opacity-75">
                                ({member.role === 'admin' ? 'Admin' : 'Mod'})
                              </span>
                            </button>
                          );
                        })}
                      </>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-[12.5px] font-semibold"
                        style={{
                          backgroundColor: displayLesson.ownerEmail ? 'var(--accent-soft)' : 'var(--bg-panel)',
                          borderColor: displayLesson.ownerEmail ? 'var(--accent)' : 'var(--border-subtle)',
                          color: displayLesson.ownerEmail ? 'var(--accent)' : 'var(--text-muted)',
                        }}
                      >
                        <User size={12} />
                        {resolveOwnerLabel(displayLesson)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Auto-derived Status (no manual toggle needed) */}
                <div
                  className="rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="space-y-0.5">
                    <span className="text-[11.5px] font-semibold block" style={{ color: 'var(--text-muted)' }}>
                      Trạng thái (tự động)
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                      {getDerivedStatus(selectedLesson) === 'ready'
                        ? 'Đã đến ngày mở khóa và có đủ nội dung.'
                        : getDerivedStatus(selectedLesson) === 'draft'
                          ? `Đang biên soạn · tự mở ngày ${selectedLesson.unlockDateDisplay}.`
                          : `Chưa ai chỉnh sửa · lịch mở ngày ${selectedLesson.unlockDateDisplay}.`}
                    </span>
                  </div>
                  {(() => {
                    const meta = STATUS_META[getDerivedStatus(selectedLesson)];
                    return (
                      <span
                        className="text-[11.5px] font-semibold px-3 py-1 rounded-full whitespace-nowrap"
                        style={{ backgroundColor: meta.bg, color: meta.color }}
                      >
                        {meta.label}
                      </span>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* TAB 2: Video & Subtitle Resolver */}
            {tab === 'video' && !perms.canEditVideo && (
              <div className="space-y-4">
                {displayLesson.youtubeId ? (
                  <div
                    className="rounded-xl border p-4 space-y-3.5"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-1.5 text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      <Lock size={11} className="opacity-75 shrink-0" />
                      Video &amp; Phụ đề CC (chỉ xem)
                    </div>

                    <div className="space-y-1">
                      <p className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {displayLesson.topic}
                      </p>
                      {(() => {
                        let safeHref: string | null = null;
                        if (displayLesson.youtubeUrl) {
                          try {
                            const parsed = new URL(displayLesson.youtubeUrl);
                            if (parsed.protocol === 'https:') {
                              safeHref = parsed.toString();
                            }
                          } catch {
                            // Ignore invalid URL and fall back below
                          }
                        }
                        if (!safeHref && displayLesson.youtubeId) {
                          const trimmedId = displayLesson.youtubeId.trim();
                          if (/^[a-zA-Z0-9_-]{6,20}$/.test(trimmedId)) {
                            safeHref = `https://www.youtube.com/watch?v=${encodeURIComponent(trimmedId)}`;
                          }
                        }
                        const label =
                          displayLesson.youtubeUrl ||
                          safeHref ||
                          displayLesson.youtubeId ||
                          '';
                        if (!label) return null;
                        return safeHref ? (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[12.5px] font-mono-ref hover:underline break-all"
                            style={{ color: 'var(--accent)' }}
                          >
                            <Link2 size={12} className="shrink-0" />
                            {label}
                          </a>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1.5 text-[12.5px] font-mono-ref break-all"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Link2 size={12} className="shrink-0" />
                            {label}
                          </span>
                        );
                      })()}
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div className="space-y-0.5 pt-2">
                        <dt className="text-[11px] font-medium" style={{ color: 'var(--text-subtle)' }}>
                          Thời lượng
                        </dt>
                        <dd className="font-mono-ref text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>
                          {formatDuration(displayLesson.videoDurationSec)}
                        </dd>
                      </div>
                      <div className="space-y-0.5 pt-2">
                        <dt className="text-[11px] font-medium" style={{ color: 'var(--text-subtle)' }}>
                          Phụ đề CC
                        </dt>
                        <dd className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>
                          <span>
                            {displayLesson.subtitleSource === 'manual'
                              ? 'Thủ công (vi)'
                              : displayLesson.subtitleSource === 'auto'
                                ? 'Tự động (vi)'
                                : displayLesson.vttPath
                                  ? 'Đã có file VTT'
                                  : 'Chưa có'}
                          </span>
                          {displayLesson.vttPath && (
                            <span
                              className="block font-mono-ref text-[11px] truncate"
                              style={{ color: 'var(--text-subtle)' }}
                              title={displayLesson.vttPath}
                            >
                              {displayLesson.vttPath}
                            </span>
                          )}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ) : (
                  <div
                    className="rounded-xl border border-dashed px-4 py-8 text-center space-y-1.5"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <Film size={18} className="mx-auto opacity-60" style={{ color: 'var(--text-muted)' }} />
                    <p className="text-[13.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                      Chưa gắn video cho bài này
                    </p>
                    <p className="text-[12px] inline-flex items-center gap-1" style={{ color: 'var(--text-subtle)' }}>
                      <Lock size={11} className="opacity-75 shrink-0" />
                      Phần này hiện ở chế độ chỉ xem.
                    </p>
                  </div>
                )}
              </div>
            )}

            {tab === 'video' && perms.canEditVideo && (
              <div className="space-y-4">
                <label className="space-y-1 block">
                  <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Nhãn / Mã tham chiếu (tùy chọn)
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={40}
                      value={displayLesson.principleCode ?? ''}
                      onChange={(e) => stagePatch({ principleCode: e.target.value })}
                      placeholder="VD: NT10, OT05, Tập 1 — để trống nếu không dùng"
                      className="flex-1 px-3 py-2 rounded-xl border text-[13px] font-mono-ref outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    {displayLesson.principleCode && (
                      <button
                        type="button"
                        onClick={() => stagePatch({ principleCode: '' })}
                        className="px-2.5 py-2 rounded-xl border text-[12px] font-medium cursor-pointer hover:opacity-80"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        Xóa nhãn
                      </button>
                    )}
                  </div>
                </label>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Link2
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: 'var(--text-subtle)' }}
                    />
                    <input
                      type="text"
                      value={videoUrlDraft}
                      onChange={(e) => setVideoUrlDraft(e.target.value)}
                      placeholder="https://youtu.be/..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl border text-[13px] outline-none"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={resolving}
                    onClick={handleResolveVideo}
                    className="tactile-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {resolving ? <Loader2 size={13} className="animate-spin" /> : <Film size={13} />}
                    Lấy info &amp; tải phụ đề
                  </button>
                </div>

                {resolveErr && (
                  <div
                    className="flex items-start gap-2 rounded-xl border px-3 py-2 text-[12px]"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--accent)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <AlertCircle size={14} className="shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                    <span>{resolveErr}</span>
                  </div>
                )}

                {resolveMsg && (
                  <div
                    className="flex items-center gap-2 rounded-xl border px-3 py-2 text-[12px]"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      borderColor: 'var(--sage)',
                      color: 'var(--sage)',
                    }}
                  >
                    <CheckCircle2 size={14} />
                    <span>{resolveMsg}</span>
                  </div>
                )}

                {displayLesson.youtubeId && (
                  <div className="space-y-3">
                    <div className="aspect-video w-full rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border-subtle)' }}>
                      <iframe
                        src={`https://www.youtube.com/embed/${displayLesson.youtubeId}`}
                        title={displayLesson.topic}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                    <div
                      className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11.5px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <div className="px-3 py-2 rounded-lg border" style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}>
                        <div className="text-[10px]" style={{ color: 'var(--text-subtle)' }}>YouTube ID</div>
                        <div className="font-mono-ref font-medium" style={{ color: 'var(--text-primary)' }}>
                          {displayLesson.youtubeId}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-lg border" style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}>
                        <div className="text-[10px]" style={{ color: 'var(--text-subtle)' }}>Thời lượng</div>
                        <div className="font-mono-ref font-medium" style={{ color: 'var(--text-primary)' }}>
                          {formatDuration(displayLesson.videoDurationSec)}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-lg border col-span-2 sm:col-span-1" style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}>
                        <div className="text-[10px]" style={{ color: 'var(--text-subtle)' }}>File phụ đề</div>
                        <div className="font-mono-ref truncate" style={{ color: 'var(--text-primary)' }}>
                          {displayLesson.vttPath ?? '—'}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Google-Forms-style flexible Question Builder (always readable; editing disabled in read-only mode) */}
            {tab === 'questions' && (
              <QuestionBuilder
                lessonId={displayLesson.id}
                studyQuestions={displayLesson.studyQuestions}
                videoQuestions={displayLesson.videoQuestions}
                endingCards={displayLesson.endingCards}
                readOnly={!perms.canEditQuestions}
                onChange={(bucket, next) => {
                  if (!perms.canEditQuestions) return;
                  stagePatch({ [bucket]: next });
                }}
                onEndingCardsChange={(next) => {
                  if (!perms.canEditQuestions) return;
                  stagePatch({ endingCards: next });
                }}
              />
            )}
              </>
              )}
            </div>
          </section>
        </div>

        {/* Mobile Dynamic Sticky Dirty Save Bar (slides up above MobileBottomNav only when dirty) */}
        {mobileScreen === 'editor' && anyDirty && (
          <div
            role="status"
            aria-live="polite"
            className="lg:hidden fixed left-3 right-3 bottom-[calc(74px+env(safe-area-inset-bottom))] z-[38] rounded-2xl border-[1.5px] px-3 py-2 flex items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--accent)',
              boxShadow: '0 4px 0 color-mix(in srgb, var(--accent) 22%, transparent), 0 12px 28px rgba(31,30,26,0.18)',
            }}
          >
            <span className="text-[11.5px] font-bold truncate" style={{ color: 'var(--accent)' }}>
              ● Chưa lưu thay đổi
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (selection.kind === 'lesson') handleDiscardPending();
                  else if (selection.kind === 'intro') introDiscardRef.current?.();
                }}
                className="text-[11.5px] font-semibold px-3 py-1 rounded-full border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  if (selection.kind === 'lesson') handleSavePending();
                  else if (selection.kind === 'intro') void introSaveRef.current?.();
                }}
                className="tactile-btn text-[11.5px] font-semibold px-3.5 py-1 rounded-full cursor-pointer"
              >
                Lưu
              </button>
            </div>
          </div>
        )}
        </>
        )}
        {/* Reset Single Lesson Confirmation Modal */}
        {confirmResetOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setConfirmResetOpen(false);
            }}
          >
            <div
              className="w-full max-w-[420px] max-h-[90dvh] overflow-y-auto rounded-3xl border p-6 space-y-4"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-popover)',
              }}
            >
              <div className="space-y-1.5">
                <h2
                  className="font-serif-bible text-xl font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Đặt lại bài này?
                </h2>
                <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Chỉ đặt lại riêng <strong>Bài {selectedLesson.index}: {selectedLesson.topic}</strong>{' '}
                  về dữ liệu gốc. Các bài khác và chặng khác không bị ảnh hưởng.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="tactile-pill text-[12.5px] font-medium px-4 py-2 rounded-full cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const baseTemplate = CURRICULUM_LESSONS.find(
                      (l) => l.id === selectedLesson.id,
                    );
                    if (baseTemplate) {
                      const defaults = buildDefaultQuestions(baseTemplate);
                      const nextPatch: Partial<LessonDraftOverride> = {};
                      if (perms.canEditInfoAndSchedule) {
                        nextPatch.topic = baseTemplate.topic;
                        nextPatch.book = baseTemplate.book;
                        nextPatch.principleCode = baseTemplate.principleCode;
                        nextPatch.owner = baseTemplate.owner;
                        nextPatch.unlockDate = baseTemplate.unlockDate;
                        nextPatch.status = baseTemplate.status;
                        nextPatch.passageRef = baseTemplate.passageRef;
                        nextPatch.chapterId = baseTemplate.chapterId;
                        if (isAdmin && baseTemplate.ownerEmail) {
                          nextPatch.ownerEmail = baseTemplate.ownerEmail;
                        }
                      }
                      if (perms.canEditVideo) {
                        nextPatch.youtubeId = baseTemplate.youtubeId;
                        nextPatch.youtubeUrl = baseTemplate.youtubeUrl;
                        nextPatch.vttPath = baseTemplate.vttPath;
                        setVideoUrlDraft(baseTemplate.youtubeUrl ?? '');
                      }
                      if (perms.canEditQuestions) {
                        nextPatch.studyQuestions = defaults.studyQuestions;
                        nextPatch.videoQuestions = defaults.videoQuestions;
                        nextPatch.endingCards = [];
                      }
                      setBiblePreview(null);
                      setBibleError(null);
                      setSavedFlash(false);
                      setConflictState(null);
                      setPendingPatch(nextPatch);
                    } else {
                      resetLesson(selectedLesson.id);
                      setPendingPatch({});
                    }
                    setConfirmResetOpen(false);
                  }}
                  className="tactile-btn text-[12.5px] font-semibold px-4 py-2 rounded-full cursor-pointer"
                >
                  Xác nhận đặt lại
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
