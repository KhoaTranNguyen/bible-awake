import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Film,
  HelpCircle,
  LayoutList,
  Link2,
  Loader2,
  PanelLeft,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { GoogleAuthButton } from '../components/GoogleAuthButton';
import { handleCognitoCallback, isAwsConfigured } from '../lib/awsAuth';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import { QuestionBuilder } from '../components/QuestionBuilder';
import { TeamPermissionsPanel } from '../components/TeamPermissionsPanel';
import {
  getEffectivePermissions,
  useTeamStore,
} from '../store/useTeamStore';
import {
  NT_BOOKS_CATALOG,
  fetchBibleChapterVi,
  getBookMeta,
  type FetchedVerse,
} from '../lib/bibleCatalog';
import {
  REWIND_CHECKPOINTS,
  isLessonDateUnlocked,
  type CurriculumOwner,
} from '../data/curriculumTemplate';
import {
  getAllMergedLessons,
  useAdminStore,
  type LessonDraftOverride,
  type MergedAdminLesson,
} from '../store/useAdminStore';

type EditorTab = 'info' | 'video' | 'questions';
type AdminViewMode = 'editor' | 'stages' | 'team';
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

function extractChapterNumber(passageRef: string | null | undefined, book: string): number {
  if (!passageRef) return 0;
  const raw = passageRef.replace(book, '').trim();
  const num = Number.parseInt(raw, 10);
  return Number.isInteger(num) && num > 0 ? num : 0;
}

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
    ownerGroupEmails,
    customStages,
    customLessons,
    updateLesson,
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
  const [editingRewindStage, setEditingRewindStage] = useState<number | null>(null);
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

  const isAdmin =
    isAwsConfigured && remoteMe ? remoteMe.role === 'admin' : currentUser.role === 'admin';
  const perms =
    isAwsConfigured && remoteMe?.permissions
      ? remoteMe.permissions
      : getEffectivePermissions(currentUser);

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
  const lessons = useMemo(
    () =>
      isAdmin
        ? allMergedLessons
        : allMergedLessons.filter((l) =>
            l.ownerEmail
              ? l.ownerEmail.toLowerCase() === effectiveViewerEmail
              : l.owner === effectiveViewerName,
          ),
    [allMergedLessons, isAdmin, effectiveViewerEmail, effectiveViewerName],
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
  const initialView: AdminViewMode =
    searchParams.get('view') === 'editor'
      ? 'editor'
      : searchParams.get('view') === 'team' && isAdmin
        ? 'team'
        : 'stages';
  const initialTabParam = searchParams.get('tab');
  const initialTab: EditorTab =
    initialTabParam === 'video' || initialTabParam === 'questions' ? initialTabParam : 'info';
  const initialLessonId = searchParams.get('lesson') ?? lessons[0]?.id ?? '';

  // Persist active viewMode, selectedId, and editor tab in URL so reload keeps the exact place
  const [viewMode, setViewMode] = useState<AdminViewMode>(initialView);
  const [openStages, setOpenStages] = useState<Record<number, boolean>>({ 1: true, 2: true });
  const [selectedId, setSelectedId] = useState<string>(initialLessonId);
  const [tab, setTab] = useState<EditorTab>(initialTab);
  const leftListRef = useRef<HTMLElement | null>(null);
  const lessonRowRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    next.set('view', viewMode);
    next.set('tab', tab);
    if (selectedId) next.set('lesson', selectedId);
    if (next.toString() !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [viewMode, tab, selectedId, searchParams, setSearchParams]);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<number>(0); // 0 = all
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [videoUrlDraft, setVideoUrlDraft] = useState('');
  const [resolving, setResolving] = useState(false);
  const [resolveErr, setResolveErr] = useState<string | null>(null);
  const [resolveMsg, setResolveMsg] = useState<string | null>(null);
  const [pendingPatch, setPendingPatch] = useState<Partial<LessonDraftOverride>>({});
  const [savedFlash, setSavedFlash] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [biblePreview, setBiblePreview] = useState<FetchedVerse[] | null>(null);
  const [bibleLoading, setBibleLoading] = useState(false);
  const [bibleError, setBibleError] = useState<string | null>(null);

  const selectedLesson = useMemo(
    () => lessons.find((l) => l.id === selectedId) ?? lessons[0],
    [lessons, selectedId],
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
    setSavedFlash(false);
    setPendingPatch((prev) => ({ ...prev, ...patch }));
  };

  const handleSavePending = () => {
    if (!isDirty) return;
    updateLesson(selectedLesson.id, pendingPatch);
    if (isAwsConfigured && isAwsApiConfigured && authState === 'authorized') {
      const mergedPayload = { ...selectedLesson, ...pendingPatch };
      awsApi
        .saveLesson(selectedLesson.id, mergedPayload as unknown as Record<string, unknown>)
        .catch(() => {});
    }
    setPendingPatch({});
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1800);
  };

  const handleDiscardPending = () => {
    setPendingPatch({});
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
    if (editingRewindStage === null && !confirmResetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingRewindStage(null);
        setConfirmResetOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingRewindStage, confirmResetOpen]);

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

  const handleSelectLesson = (lesson: MergedAdminLesson, switchToEditor = false) => {
    if (
      lesson.id !== selectedLesson.id &&
      isDirty &&
      !window.confirm('Bạn có thay đổi chưa lưu ở bài hiện tại. Bỏ thay đổi và chuyển bài?')
    ) {
      return;
    }
    setPendingPatch({});
    setSavedFlash(false);
    setSelectedId(lesson.id);
    setVideoUrlDraft(lesson.youtubeUrl ?? '');
    setResolveErr(null);
    setResolveMsg(null);
    if (switchToEditor) setViewMode('editor');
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
    setBibleError(null);
  }, [selectedLesson.id, selectedLesson.youtubeUrl]);

  const handlePreviewBible = async () => {
    const ch = extractChapterNumber(displayLesson.passageRef, displayLesson.book);
    if (!displayLesson.book || ch < 1) {
      setBibleError('Hãy chọn cả Sách và Đoạn trước khi xem trước.');
      return;
    }
    setBibleLoading(true);
    setBibleError(null);
    try {
      const verses = await fetchBibleChapterVi(displayLesson.book, ch);
      setBiblePreview(verses);
    } catch (err) {
      setBiblePreview(null);
      setBibleError(err instanceof Error ? err.message : 'Không tải được văn bản Kinh Thánh.');
    } finally {
      setBibleLoading(false);
    }
  };

  const handleAddStage = () => {
    const created = addStage();
    setSearch('');
    setStageFilter(0);
    setOwnerFilter('all');
    setStatusFilter('all');
    setOpenStages((prev) => ({ ...prev, [created.stage]: true }));
  };

  const handleAddLesson = (stage: number) => {
    const created = addLessonToStage(stage);
    setOpenStages((prev) => ({ ...prev, [stage]: true }));
    setSelectedId(created.id);
    setVideoUrlDraft('');
    setTab('info');
  };

  const handleResolveVideo = async () => {
    const target = videoUrlDraft.trim();
    if (!target) return;
    setResolving(true);
    setResolveErr(null);
    setResolveMsg(null);

    try {
      const res = await fetch('/api/videos/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ youtubeUrl: target, downloadSubtitles: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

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
      setResolveErr(
        err instanceof Error
          ? err.message
          : 'Không gọi được /api/videos/resolve. Hãy chạy lại `npm run dev`.',
      );
    } finally {
      setResolving(false);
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

      <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 py-6 pb-20">
        {/* Generalized Evergreen Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="space-y-3">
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

            {/* 2-mode layout switcher */}
            <div
              className="inline-flex items-center p-1 rounded-full border gap-1"
              style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
              role="tablist"
              aria-label="Chế độ hiển thị trang quản trị"
            >
              {[
                { id: 'stages' as const, label: 'Danh sách chặng', icon: LayoutList },
                { id: 'editor' as const, label: 'Trình soạn 2 cột', icon: PanelLeft },
                ...(isAdmin
                  ? [{ id: 'team' as const, label: 'Phân quyền', icon: ShieldCheck }]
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

        {viewMode === 'stages' && (
          <section className="space-y-4">
            {/* Stage Management Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {isAdmin ? (
                  (['all', 'Quân', 'Khoa', 'Giao'] as const).map((o) => {
                    const active = ownerFilter === o;
                    return (
                      <button
                        key={o}
                        type="button"
                        onClick={() => setOwnerFilter(o)}
                        className="text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'var(--bg-card)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          color: active ? '#FAF9F6' : 'var(--text-muted)',
                        }}
                      >
                        {o === 'all' ? `Tất cả (${stats.total})` : o}
                      </button>
                    );
                  })
                ) : (
                  <span
                    className="text-[12px] font-medium px-3 py-1.5 rounded-full border"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    Bài được giao cho {effectiveViewerName} ({stats.total})
                  </span>
                )}
              </div>

              {perms.canAddLessons && (
                <button
                  type="button"
                  onClick={handleAddStage}
                  className="tactile-btn inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-4 py-2 rounded-full cursor-pointer"
                >
                  <Plus size={14} strokeWidth={2.2} />
                  Thêm chặng mới
                </button>
              )}
            </div>

            {/* Stage Accordions (with + Thêm bài inside each stage; click lesson -> opens 2-column editor popup) */}
            <div className="space-y-3">
              {filteredStages.length === 0 ? (
                <div
                  className="rounded-2xl border p-8 text-center space-y-3"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                >
                  <p className="text-[13.5px]" style={{ color: 'var(--text-muted)' }}>
                    Không có chặng nào khớp bộ lọc hiện tại.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setStageFilter(0);
                      setOwnerFilter('all');
                      setStatusFilter('all');
                    }}
                    className="tactile-pill text-[12.5px] font-medium px-4 py-1.5 rounded-full cursor-pointer"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Đặt lại bộ lọc
                  </button>
                </div>
              ) : filteredStages.map(({ checkpoint, stageLessons }) => {
                const isOpen =
                  search.trim() !== '' ||
                  ownerFilter !== 'all' ||
                  statusFilter !== 'all' ||
                  Boolean(openStages[checkpoint.stage]);
                const readyCount = stageLessons.filter((l) => getDerivedStatus(l) === 'ready').length;
                const draftCount = stageLessons.filter((l) => getDerivedStatus(l) === 'draft').length;
                return (
                  <div
                    key={checkpoint.id}
                    className="rounded-2xl border overflow-hidden"
                    style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenStages((prev) => ({
                          ...prev,
                          [checkpoint.stage]: !prev[checkpoint.stage],
                        }))
                      }
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="font-mono-ref text-[11px] font-semibold uppercase tracking-[0.14em]"
                            style={{ color: 'var(--accent)' }}
                          >
                            Chặng {checkpoint.stage}
                          </span>
                          <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                            {stageLessons.length} bài
                          </span>
                          {draftCount > 0 && (
                            <span
                              className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                            >
                              {draftCount} bản nháp
                            </span>
                          )}
                          {readyCount > 0 && (
                            <span
                              className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                            >
                              {readyCount} sẵn sàng
                            </span>
                          )}
                        </div>
                        <p className="text-[13px] mt-1 truncate" style={{ color: 'var(--text-muted)' }}>
                          {stageLessons.length > 0
                            ? stageLessons.map((l) => l.topic).join(' · ')
                            : 'Chặng mới — bấm mở để thêm bài học'}
                        </p>
                      </div>

                      {isOpen ? (
                        <ChevronUp size={16} style={{ color: 'var(--text-subtle)' }} />
                      ) : (
                        <ChevronDown size={16} style={{ color: 'var(--text-subtle)' }} />
                      )}
                    </button>

                    {isOpen && (
                      <div
                        className="px-4 pb-4 pt-2 border-t space-y-2"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        {stageLessons.map((lesson) => {
                          const derived = getDerivedStatus(lesson);
                          const statusMeta = STATUS_META[derived];
                          return (
                            <button
                              key={lesson.id}
                              type="button"
                              onClick={() => handleSelectLesson(lesson, true)}
                              className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-colors hover:opacity-90"
                              style={{
                                backgroundColor:
                                  derived === 'untouched' ? 'var(--bg-panel)' : 'var(--bg-canvas)',
                                borderColor:
                                  derived === 'ready'
                                    ? 'var(--sage)'
                                    : derived === 'draft'
                                      ? 'var(--accent)'
                                      : 'var(--border-subtle)',
                              }}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className="w-7 h-7 rounded-full font-mono-ref text-[11.5px] font-semibold flex items-center justify-center shrink-0"
                                  style={{
                                    backgroundColor:
                                      derived === 'ready'
                                        ? 'var(--sage)'
                                        : derived === 'draft'
                                          ? 'var(--accent)'
                                          : 'var(--bg-card)',
                                    color: derived === 'untouched' ? 'var(--text-subtle)' : '#FAF9F6',
                                    border:
                                      derived === 'untouched'
                                        ? '1px solid var(--border-subtle)'
                                        : 'none',
                                  }}
                                >
                                  {lesson.index}
                                </span>
                                <div className="min-w-0">
                                  <p
                                    className="text-[13.5px] font-semibold truncate"
                                    style={{ color: 'var(--text-primary)' }}
                                  >
                                    {lesson.topic}
                                  </p>
                                  <p
                                    className="text-[11.5px] truncate"
                                    style={{ color: 'var(--text-muted)' }}
                                  >
                                    {lesson.book}: {lesson.principleCode}
                                    {lesson.youtubeId ? ' · Có Video' : ' · Chưa có Video'}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap"
                                    style={{ backgroundColor: statusMeta.bg, color: statusMeta.color }}
                                  >
                                    {statusMeta.label}
                                  </span>
                                  <span
                                    className="inline-flex items-center gap-1 text-[10.5px] font-medium px-2 py-0.5 rounded-full"
                                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}
                                  >
                                    <User size={10} />
                                    {resolveOwnerLabel(lesson)}
                                  </span>
                                </div>
                                <span
                                  className="font-mono-ref text-[10px]"
                                  style={{ color: 'var(--text-subtle)' }}
                                >
                                  {lesson.unlockDateDisplay}
                                </span>
                              </div>
                            </button>
                          );
                        })}

                        {/* Rewind Milestone Editor + Add Lesson + Delete Custom Stage */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-dashed" style={{ borderColor: 'var(--border-subtle)' }}>
                          <button
                            type="button"
                            onClick={() => setEditingRewindStage(checkpoint.stage)}
                            className="inline-flex items-center gap-2 text-[12px] font-medium px-2.5 py-1 rounded-full cursor-pointer transition-opacity hover:opacity-80"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent)',
                            }}
                          >
                            <Sparkles size={13} />
                            Soạn {rewindOverrides[checkpoint.stage]?.title || checkpoint.title}
                          </button>

                          <div className="flex items-center gap-1.5">
                            {isAdmin && customStageNumbers.has(checkpoint.stage) && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Xóa Chặng ${checkpoint.stage} và các bài bên trong?`)) {
                                    if (selectedLesson.stage === checkpoint.stage) {
                                      const fallbackId =
                                        lessons.find((l) => l.stage !== checkpoint.stage)?.id ?? '';
                                      setSelectedId(fallbackId);
                                    }
                                    deleteCustomStage(checkpoint.stage);
                                  }
                                }}
                                className="inline-flex items-center gap-1 text-[11.5px] font-medium px-2.5 py-1.5 rounded-full border cursor-pointer hover:opacity-80"
                                style={{
                                  backgroundColor: 'var(--bg-panel)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-muted)',
                                }}
                              >
                                <Trash2 size={12} />
                                Xóa chặng
                              </button>
                            )}
                            {perms.canAddLessons && (
                              <button
                                type="button"
                                onClick={() => handleAddLesson(checkpoint.stage)}
                                className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-85"
                                style={{
                                  backgroundColor: 'var(--bg-canvas)',
                                  borderColor: 'var(--accent)',
                                  color: 'var(--accent)',
                                }}
                              >
                                <Plus size={13} />
                                Thêm bài vào Chặng {checkpoint.stage}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {viewMode === 'editor' && (
        <>
        {/* Filter Bar */}
        <div
          className="rounded-2xl border p-3 mb-5 flex flex-wrap items-center gap-2.5"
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
        </div>

        {/* 2-Pane Editorial Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Scrollable Stage & Lesson Selector */}
          <aside
            ref={leftListRef}
            className="lg:col-span-5 rounded-2xl border overflow-hidden lg:max-h-[calc(100vh-230px)] lg:overflow-y-auto"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            {filteredStages.length === 0 ? (
              <p className="p-6 text-center text-[13px]" style={{ color: 'var(--text-muted)' }}>
                Không tìm thấy bài phù hợp.
              </p>
            ) : (
              filteredStages.map(({ checkpoint, stageLessons }) => (
                <div
                  key={checkpoint.id}
                  className="border-b last:border-b-0"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div
                    className="px-3.5 py-2 flex items-center justify-between text-[11px] font-mono-ref sticky top-0 z-10"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      color: 'var(--text-subtle)',
                    }}
                  >
                    <span className="font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--accent)' }}>
                      Chặng {checkpoint.stage}
                    </span>
                    <span>
                      Nhìn lại ·{' '}
                      {rewindOverrides[checkpoint.stage]?.unlockDate
                        ? formatIsoToDmy(rewindOverrides[checkpoint.stage]!.unlockDate!)
                        : checkpoint.unlockDateDisplay}
                    </span>
                  </div>

                  <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {stageLessons.map((lesson) => {
                      const active = lesson.id === selectedLesson.id;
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
                            scrollMarginTop: '42px',
                            scrollMarginBottom: '16px',
                            backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                            borderLeft: active ? '3px solid var(--accent)' : '3px solid transparent',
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
                                  {lesson.book}: {lesson.principleCode}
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
                                backgroundColor: STATUS_META[getDerivedStatus(lesson)].bg,
                                color: STATUS_META[getDerivedStatus(lesson)].color,
                              }}
                            >
                              {lesson.youtubeId && <Film size={10} />}
                              {STATUS_META[getDerivedStatus(lesson)].label}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </aside>

          {/* RIGHT: Sticky Lesson Editor */}
          <section
            className="lg:col-span-7 rounded-2xl border p-5 sm:p-6 lg:sticky lg:top-16 space-y-5"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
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

              <div className="flex items-center gap-2">
                {customLessonIds.has(selectedLesson.id) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Xóa "${selectedLesson.topic}"?`)) {
                        const fallbackId = lessons.find((l) => l.id !== selectedLesson.id)?.id ?? '';
                        deleteCustomLesson(selectedLesson.id);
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
                  disabled={!isDirty}
                  onClick={handleSavePending}
                  className="tactile-btn inline-flex items-center gap-1 text-[11.5px] font-semibold px-3.5 py-1.5 rounded-full cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Check size={12} strokeWidth={2.4} />
                  {savedFlash ? 'Đã lưu' : isDirty ? 'Lưu thay đổi' : 'Đã lưu'}
                </button>
              </div>
            </div>

            {isDirty && (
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
              className="flex gap-1.5 border-b pb-3"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {[
                { id: 'info' as const, label: 'Thông tin & Lịch', icon: BookOpen },
                { id: 'video' as const, label: 'Video & Phụ đề CC', icon: Film },
                { id: 'questions' as const, label: `Câu hỏi (${displayLesson.studyQuestions.length + displayLesson.videoQuestions.length})`, icon: HelpCircle },
              ].map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium px-3.5 py-1.5 rounded-full border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-panel)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: active ? '#FAF9F6' : 'var(--text-muted)',
                    }}
                  >
                    <Icon size={13} />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: Info, Owner, Unlock Date, Status */}
            {tab === 'info' && (
              <div className="space-y-4">
                {!perms.canEditInfoAndSchedule && (
                  <p
                    className="text-[12px] px-3 py-2 rounded-xl border"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    Chế độ chỉ xem — Admin chưa cấp quyền sửa <strong>Thông tin &amp; Lịch</strong> cho tài khoản của bạn.
                  </p>
                )}
                <fieldset
                  disabled={!perms.canEditInfoAndSchedule}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 disabled:opacity-70"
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

                  <label className="space-y-1 block">
                    <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Sách
                    </span>
                    <select
                      value={getBookMeta(displayLesson.book) ? displayLesson.book : ''}
                      onChange={(e) => {
                        const nextBook = e.target.value;
                        const nextMeta = getBookMeta(nextBook);
                        const prevCh = extractChapterNumber(
                          displayLesson.passageRef,
                          displayLesson.book,
                        );
                        const nextCh =
                          nextMeta && prevCh >= 1 && prevCh <= nextMeta.chapters
                            ? prevCh
                            : nextMeta
                              ? 1
                              : 0;
                        setBiblePreview(null);
                        setBibleError(null);
                        stagePatch({
                          book: nextBook,
                          chapterId:
                            nextMeta && nextCh > 0
                              ? `${nextMeta.apiCode.toLowerCase()}-${nextCh}`
                              : null,
                          passageRef: nextBook && nextCh > 0 ? `${nextBook} ${nextCh}` : null,
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border text-[13px] outline-none cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="">Chọn sách...</option>
                      {NT_BOOKS_CATALOG.map((b) => (
                        <option key={b.apiCode} value={b.name}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-[11.5px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Đoạn
                    </span>
                    <select
                      disabled={!getBookMeta(displayLesson.book)}
                      value={extractChapterNumber(displayLesson.passageRef, displayLesson.book) || ''}
                      onChange={(e) => {
                        const nextCh = Number(e.target.value);
                        const meta = getBookMeta(displayLesson.book);
                        setBiblePreview(null);
                        setBibleError(null);
                        stagePatch({
                          chapterId:
                            meta && nextCh > 0
                              ? `${meta.apiCode.toLowerCase()}-${nextCh}`
                              : null,
                          passageRef:
                            displayLesson.book && nextCh > 0
                              ? `${displayLesson.book} ${nextCh}`
                              : null,
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border text-[13px] font-mono-ref outline-none cursor-pointer disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="">Chọn đoạn...</option>
                      {Array.from(
                        { length: getBookMeta(displayLesson.book)?.chapters ?? 0 },
                        (_, i) => i + 1,
                      ).map((num) => (
                        <option key={num} value={num}>
                          {num}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Live Bible Preview Trigger + Panel */}
                  <div className="sm:col-span-2 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                        Nguồn: <span className="font-mono-ref">vie_1934 · bible.helloao.org</span>
                      </span>
                      <button
                        type="button"
                        disabled={
                          bibleLoading ||
                          !getBookMeta(displayLesson.book) ||
                          extractChapterNumber(displayLesson.passageRef, displayLesson.book) < 1
                        }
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
                        className="rounded-xl border p-4 max-h-60 overflow-y-auto space-y-2"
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
                          className="font-serif-bible text-[13.5px] leading-relaxed space-y-1.5"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {biblePreview.map((v) => (
                            <p key={v.verse}>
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
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => stagePatch({ ownerEmail: null })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-[12.5px] font-medium cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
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
                          disabled={!isAdmin}
                          onClick={() => stagePatch({ ownerEmail: member.email })}
                          title={member.email}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-[12.5px] font-semibold cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'var(--bg-panel)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            color: active ? '#FAF9F6' : 'var(--text-primary)',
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
                  </div>
                  {displayLesson.ownerEmail && (
                    <p className="font-mono-ref text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                      Đã gán cho: {displayLesson.ownerEmail}
                    </p>
                  )}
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
            {tab === 'video' && (
              <div className="space-y-4">
                {!perms.canEditVideo && (
                  <p
                    className="text-[12px] px-3 py-2 rounded-xl border"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    Chế độ chỉ xem — Admin chưa cấp quyền thêm/sửa <strong>Video &amp; Phụ đề</strong> cho tài khoản của bạn.
                  </p>
                )}
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Link2
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: 'var(--text-subtle)' }}
                    />
                    <input
                      type="text"
                      disabled={!perms.canEditVideo}
                      value={videoUrlDraft}
                      onChange={(e) => setVideoUrlDraft(e.target.value)}
                      placeholder="https://youtu.be/..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl border text-[13px] outline-none disabled:opacity-60"
                      style={{
                        backgroundColor: 'var(--bg-panel)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={resolving || !perms.canEditVideo}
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

            {/* TAB 3: Google-Forms-style flexible Question Builder */}
            {tab === 'questions' && (
              perms.canEditQuestions ? (
                <QuestionBuilder
                  lessonId={displayLesson.id}
                  studyQuestions={displayLesson.studyQuestions}
                  videoQuestions={displayLesson.videoQuestions}
                  onChange={(bucket, next) => stagePatch({ [bucket]: next })}
                />
              ) : (
                <p
                  className="text-[12.5px] px-4 py-3 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)',
                  }}
                >
                  Admin đã tạm khóa quyền sửa câu hỏi cho tài khoản của bạn.
                </p>
              )
            )}
          </section>
        </div>
        </>
        )}

        {/* Rewind Checkpoint Manual Editor Modal */}
        {editingRewindStage !== null && (() => {
          const cp = allCheckpoints.find((c) => c.stage === editingRewindStage);
          if (!cp) return null;
          const rw = rewindOverrides[editingRewindStage] ?? {};
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
              onClick={(e) => {
                if (e.target === e.currentTarget) setEditingRewindStage(null);
              }}
            >
              <div
                className="w-full max-w-[560px] max-h-[90vh] overflow-y-auto rounded-3xl border p-6 space-y-4"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  boxShadow: 'var(--shadow-popover)',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p
                      className="font-mono-ref text-[10.5px] uppercase tracking-[0.16em]"
                      style={{ color: 'var(--accent)' }}
                    >
                      Biên soạn mốc Nhìn lại
                    </p>
                    <h2
                      className="font-serif-bible text-xl font-semibold mt-0.5"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Chặng {editingRewindStage}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingRewindStage(null)}
                    aria-label="Đóng trình soạn Nhìn lại"
                    className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer hover:opacity-75"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <X size={15} strokeWidth={2.2} />
                  </button>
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
                        onChange={(e) => updateRewind(editingRewindStage, { title: e.target.value })}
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
                          updateRewind(editingRewindStage, { unlockDate: e.target.value })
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
                      onChange={(e) => updateRewind(editingRewindStage, { subtitle: e.target.value })}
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
                        updateRewind(editingRewindStage, { threadInsight1: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border text-[12.5px] outline-none resize-none"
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
                        updateRewind(editingRewindStage, { threadInsight2: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border text-[12.5px] outline-none resize-none"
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
                          updateRewind(editingRewindStage, { fallbackAnchorRef: e.target.value })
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
                          updateRewind(editingRewindStage, { fallbackAnchorText: e.target.value })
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

                <div className="pt-2 flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full"
                    style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                  >
                    <Check size={11} />
                    Tự lưu nháp
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingRewindStage(null)}
                    className="tactile-btn text-[12.5px] font-semibold px-5 py-2 rounded-full cursor-pointer"
                  >
                    Xong
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
        {/* Reset Single Lesson Confirmation Modal */}
        {confirmResetOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setConfirmResetOpen(false);
            }}
          >
            <div
              className="w-full max-w-[420px] rounded-3xl border p-6 space-y-4"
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
                    resetLesson(selectedLesson.id);
                    setPendingPatch({});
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
