import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Bookmark,
  Check,
  CheckSquare,
  ChevronRight,
  Highlighter,
  LogOut,
  MessageSquare,
  Pencil,
  Play,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { useAuth } from '../context/AuthContext';
import { isAwsConfigured } from '../lib/awsAuth';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import { ensureAllReflectionsLoaded } from '../lib/progressSync';
import { YOUTH_GROUP_KEYS, useYouthGroupStore } from '../lib/youthGroups';
import { OUTFIT_PALETTES, PilgrimAvatar } from '../components/PilgrimAvatar';
import { useAppStore } from '../store/useAppStore';
import { BIBLE_CHAPTERS, ROADMAP_LESSONS } from '../data/seedData';
import {
  CURRICULUM_LESSONS,
  type LessonTemplate,
} from '../data/curriculumTemplate';
import type { OutfitId, YouthGroupId } from '../types';
import { countCompletedLessons, getCurrentActiveStage, getCurriculumLessonProgress } from '../lib/progress';
import {
  getAllMergedLessons,
  useAdminStore,
  type LessonDraftOverride,
} from '../store/useAdminStore';

type ProfileTab = 'activity' | 'saved' | 'profile';
type ActivityFilter = 'all' | 'highlight' | 'anchor';
type SavedDetailKey =
  | 'highlights'
  | 'anchors'
  | 'reflections'
  | 'lessons'
  | 'videos'
  | 'rewinds';

const OUTFIT_ORDER: OutfitId[] = ['sage', 'bronze', 'indigo', 'linen'];

const BADGE_COLORS = [
  '#3B6B8C',
  '#C17B3F',
  '#4B6E52',
  '#A65A3A',
  '#5B6FA3',
];

interface CalendarDay {
  iso: string;
  display: string;
  month: number;
  lessons: LessonTemplate[];
  status: 'rest' | 'upcoming' | 'ready' | 'done';
}

function buildCurriculumWeeks(
  answers: ReturnType<typeof useAppStore.getState>['answers'],
  completedVideoIds: string[],
  overrides?: Record<string, LessonDraftOverride>,
  allLessons: LessonTemplate[] = CURRICULUM_LESSONS,
  videoAnswers?: ReturnType<typeof useAppStore.getState>['videoAnswers'],
  stageIntroOverrides?: Record<number, { startDate?: string; endDate?: string }>,
  submittedStudyChapterIds?: string[],
  submittedVideoIds?: string[],
): { weeks: CalendarDay[][]; monthLabels: { col: number; label: string }[] } {
  const byDate = new Map<string, LessonTemplate[]>();
  for (const lesson of allLessons) {
    if (!lesson.unlockDate) continue;
    const list = byDate.get(lesson.unlockDate);
    if (list) list.push(lesson);
    else byDate.set(lesson.unlockDate, [lesson]);
  }

  // Span Monday 2027-01-04 through Sunday 2027-07-25 (29 weeks)
  const start = new Date(2027, 0, 4);
  const end = new Date(2027, 6, 25);
  const weeks: CalendarDay[][] = [];
  const monthLabels: { col: number; label: string }[] = [];
  let lastMonth = -1;

  const cursor = new Date(start);
  let col = 0;
  while (cursor <= end) {
    const week: CalendarDay[] = [];
    const firstMonth = cursor.getMonth() + 1;
    if (firstMonth !== lastMonth) {
      monthLabels.push({ col, label: `T${firstMonth}` });
      lastMonth = firstMonth;
    }

    for (let d = 0; d < 7; d++) {
      const y = cursor.getFullYear();
      const m = cursor.getMonth() + 1;
      const day = cursor.getDate();
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const display = `${String(day).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
      const dayLessons = byDate.get(iso) ?? [];

      let status: CalendarDay['status'] = 'rest';
      if (dayLessons.length > 0) {
        const progs = dayLessons.map((lesson) =>
          getCurriculumLessonProgress(
            lesson,
            answers,
            completedVideoIds,
            undefined,
            undefined,
            overrides,
            allLessons,
            videoAnswers,
            stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds),
        );
        if (progs.every((p) => p.completed)) {
          status = 'done';
        } else if (progs.some((p) => p.unlocked)) {
          status = 'ready';
        } else {
          status = 'upcoming';
        }
      }

      week.push({ iso, display, month: m, lessons: dayLessons, status });
      cursor.setDate(cursor.getDate() + 1);
    }

    weeks.push(week);
    col += 1;
  }

  return { weeks, monthLabels };
}

function formatHighlightKey(key: string): { ref: string; text: string | null; chapterId: string } {
  const [chapterId, verseStr] = key.split(':');
  const verseNum = Number.parseInt(verseStr ?? '', 10);
  const chapter = BIBLE_CHAPTERS.find((c) => c.id === chapterId);
  if (chapter) {
    const foundVerse = chapter.verses.find((v) => v.verse === verseNum);
    return {
      chapterId,
      ref: Number.isFinite(verseNum)
        ? `${chapter.book} ${chapter.chapter}:${verseNum}`
        : `${chapter.book} ${chapter.chapter}`,
      text: foundVerse?.vi ?? null,
    };
  }
  const readableId = chapterId.replace('-', ' ').toUpperCase();
  return {
    chapterId,
    ref: Number.isFinite(verseNum) ? `${readableId}:${verseNum}` : readableId,
    text: null,
  };
}

export function ProfilePage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const {
    profile,
    answers,
    videoAnswers,
    highlights,
    completedVideoIds,
    submittedStudyChapterIds,
    submittedVideoIds,
    completedRewindStages,
    rewindAnchor,
    rewindAnchorsByStage,
    updateProfile,
    cycleOutfit,
  } = useAppStore();

  const stageIntroOverrides = useAdminStore((s) => s.stageIntroOverrides);
  const overrides = useAdminStore((s) => s.overrides);
  const customLessons = useAdminStore((s) => s.customLessons);
  const ownerGroupEmails = useAdminStore((s) => s.ownerGroupEmails);
  const hydrateOverrides = useAdminStore((s) => s.hydrateOverrides);
  const mergedLessons = useMemo(
    () => getAllMergedLessons(overrides, customLessons, ownerGroupEmails),
    [overrides, customLessons, ownerGroupEmails],
  );
  const completedCount = countCompletedLessons(
    answers,
    completedVideoIds,
    overrides,
    videoAnswers,
    mergedLessons,
    submittedStudyChapterIds,
    submittedVideoIds,
  );
  const groupNames = useYouthGroupStore((s) => s.names);
  const hydrateGroups = useYouthGroupStore((s) => s.hydrateFromRemote);

  useEffect(() => {
    hydrateGroups();
  }, [hydrateGroups]);

  useEffect(() => {
    if (!isAwsApiConfigured) return;
    let cancelled = false;
    const req = auth.isStaff ? awsApi.listAdminLessons() : awsApi.listLessons();
    req
      .then((res) => {
        if (cancelled) return;
        const map: Record<string, LessonDraftOverride> = {};
        for (const raw of (res.lessons ?? []) as Array<Record<string, unknown>>) {
          const id = typeof raw.id === 'string' ? raw.id : null;
          if (!id) continue;
          const updatedAt =
            typeof raw.updatedAt === 'string'
              ? Date.parse(raw.updatedAt) || 0
              : typeof raw.updatedAt === 'number'
                ? raw.updatedAt
                : 0;
          map[id] = { ...(raw as LessonDraftOverride), updatedAt };
        }
        if (Object.keys(map).length > 0) hydrateOverrides(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [auth.isStaff, hydrateOverrides]);

  const [tab, setTab] = useState<ProfileTab>('activity');
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [badgesOpen, setBadgesOpen] = useState(false);
  const [savedDetail, setSavedDetail] = useState<SavedDetailKey | null>(null);
  const [saved, setSaved] = useState(false);
  const [jumping, setJumping] = useState(false);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [bioDraft, setBioDraft] = useState(profile.bio);
  const jumpTimerRef = useRef<number | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setBioDraft(profile.bio);
  }, [profile.bio]);

  useEffect(() => {
    if (savedDetail === 'reflections') {
      void ensureAllReflectionsLoaded();
    }
  }, [savedDetail]);

  useEffect(() => {
    if (!badgesOpen && !savedDetail) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBadgesOpen(false);
        setSavedDetail(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [badgesOpen, savedDetail]);

  useEffect(() => {
    return () => {
      if (jumpTimerRef.current !== null) window.clearTimeout(jumpTimerRef.current);
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  const fullName =
    `${(profile.lastName ?? '').trim()} ${(profile.firstName ?? '').trim()}`.trim() ||
    profile.displayName ||
    'Người học';
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(-1)[0]?.[0]?.toUpperCase() || 'B';

  const groupLabel = profile.youthGroup ? groupNames[profile.youthGroup] : 'Chưa chọn nhóm';
  const currentStage = useMemo(
    () => getCurrentActiveStage(stageIntroOverrides, mergedLessons),
    [stageIntroOverrides, mergedLessons],
  );
  const currentStageTopic = useMemo(() => {
    const stageLessons = mergedLessons.filter((l) => l.stage === currentStage);
    const firstIncomplete = stageLessons.find(
      (l) =>
        !getCurriculumLessonProgress(
          l,
          answers,
          completedVideoIds,
          undefined,
          undefined,
          overrides,
          mergedLessons,
          videoAnswers,
        ).completed,
    );
    return (firstIncomplete ?? stageLessons[0])?.topic ?? ROADMAP_LESSONS[0].title;
  }, [currentStage, mergedLessons, answers, completedVideoIds, overrides, videoAnswers]);

  const persistProfileRemote = (next: Partial<typeof profile>) => {
    if (!(isAwsConfigured && isAwsApiConfigured && auth.isAuthenticated)) return;
    const payload: Record<string, unknown> = { itemKey: 'PROFILE', ...next };
    const nameTouched = 'lastName' in next || 'firstName' in next;
    let nextDisplay: string | undefined;
    if (nameTouched) {
      const merged = { ...profile, ...next };
      nextDisplay =
        `${(merged.lastName ?? '').trim()} ${(merged.firstName ?? '').trim()}`.trim() ||
        (merged.displayName ?? '').trim() ||
        'Người học';
      payload.displayName = nextDisplay;
      payload.characterName = nextDisplay;
    }
    awsApi.saveProgress(payload).catch(() => {});
    if (auth.isStaff && (nextDisplay !== undefined || next.outfit !== undefined)) {
      const staffPatch: { name?: string; outfit?: string } = {};
      if (nextDisplay !== undefined) staffPatch.name = nextDisplay;
      if (next.outfit !== undefined) staffPatch.outfit = next.outfit;
      awsApi.updateMe(staffPatch).catch(() => {});
    }
  };

  const flashSaved = () => {
    setSaved(true);
    if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSaved(false), 1800);
  };

  const triggerJump = () => {
    setJumping(false);
    requestAnimationFrame(() => {
      setJumping(true);
      if (jumpTimerRef.current !== null) window.clearTimeout(jumpTimerRef.current);
      jumpTimerRef.current = window.setTimeout(() => setJumping(false), 560);
    });
  };

  const handleSelectOutfit = (outfit: OutfitId) => {
    updateProfile({ outfit });
    persistProfileRemote({ outfit });
    triggerJump();
    flashSaved();
  };

  const handleCycleOutfit = () => {
    cycleOutfit();
    const nextOutfit = useAppStore.getState().profile.outfit;
    persistProfileRemote({ outfit: nextOutfit });
    triggerJump();
    flashSaved();
  };

  const { weeks, monthLabels } = useMemo(
    () =>
      buildCurriculumWeeks(
        answers,
        completedVideoIds,
        overrides,
        mergedLessons,
        videoAnswers,
        stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds),
    [answers, completedVideoIds, overrides, mergedLessons, videoAnswers, stageIntroOverrides],
  );

  const highlightEntries = useMemo(
    () =>
      Object.entries(highlights)
        .filter(([, active]) => Boolean(active))
        .map(([key]) => ({ id: `hl-${key}`, kind: 'highlight' as const, ...formatHighlightKey(key) })),
    [highlights],
  );

  const anchorEntries = useMemo(() => {
    const items: Array<{ id: string; kind: 'anchor'; stage: number; ref: string; text: string }> = [];
    for (const [stageStr, anchor] of Object.entries(rewindAnchorsByStage ?? {})) {
      if (!anchor?.text?.trim()) continue;
      items.push({
        id: `anchor-${stageStr}`,
        kind: 'anchor',
        stage: Number(stageStr),
        ref: anchor.refLabel,
        text: anchor.text,
      });
    }
    if (items.length === 0 && rewindAnchor?.text?.trim()) {
      items.push({
        id: 'anchor-legacy',
        kind: 'anchor',
        stage: 1,
        ref: rewindAnchor.refLabel,
        text: rewindAnchor.text,
      });
    }
    return items.sort((a, b) => a.stage - b.stage);
  }, [rewindAnchorsByStage, rewindAnchor]);

  const reflectionCount = useMemo(() => {
    const all = [...Object.values(answers), ...Object.values(videoAnswers)];
    return all.filter((a) => Boolean(a?.text?.trim())).length;
  }, [answers, videoAnswers]);

  const completedStagesSet = useMemo(() => new Set(completedRewindStages), [completedRewindStages]);
  const totalLessonsCount = mergedLessons.length;
  const uniqueStages = useMemo(
    () => Array.from(new Set(mergedLessons.map((l) => l.stage))).sort((a, b) => a - b),
    [mergedLessons],
  );
  const totalStagesCount = uniqueStages.length;

  const stageBadges = useMemo(
    () =>
      uniqueStages.map((stageNum, i) => {
        const stageLessons = mergedLessons.filter((l) => l.stage === stageNum);
        const doneLessons = stageLessons.filter(
          (l) =>
            getCurriculumLessonProgress(
              l,
              answers,
              completedVideoIds,
              undefined,
              undefined,
              overrides,
              mergedLessons,
              videoAnswers,
              stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds).completed,
        ).length;
        const totalLessons = stageLessons.length || 3;
        const unlocked =
          completedStagesSet.has(stageNum) || (totalLessons > 0 && doneLessons >= totalLessons);
        const title = stageLessons[0]?.topic ?? `Chặng ${stageNum}`;
        const color = BADGE_COLORS[i % BADGE_COLORS.length];
        return { stageNum, title, doneLessons, totalLessons, unlocked, color };
      }),
    [uniqueStages, answers, completedVideoIds, videoAnswers, overrides, mergedLessons, completedStagesSet, stageIntroOverrides],
  );

  const feedItems = useMemo(() => {
    const all: Array<
      | { id: string; kind: 'highlight'; title: string; ref: string; text: string | null; onOpen: () => void }
      | { id: string; kind: 'anchor'; title: string; ref: string; text: string; onOpen: () => void }
    > = [];
    for (const h of highlightEntries) {
      all.push({
        id: h.id,
        kind: 'highlight',
        title: `Đã highlight ${h.ref}`,
        ref: `${h.ref} · VIE1934`,
        text: h.text,
        onOpen: () => navigate(`/study?chapter=${h.chapterId}`),
      });
    }
    for (const a of anchorEntries) {
      all.push({
        id: a.id,
        kind: 'anchor',
        title: `Câu Neo · Chặng ${a.stage}`,
        ref: `${a.ref} · Nhìn lại`,
        text: a.text,
        onOpen: () => navigate(`/rewind?stage=${a.stage}`),
      });
    }
    if (filter === 'all') return all;
    return all.filter((it) => it.kind === filter);
  }, [highlightEntries, anchorEntries, filter, navigate]);

  const getCellStyle = (status: CalendarDay['status']) => {
    if (status === 'done') return { backgroundColor: 'var(--heat-4)' };
    if (status === 'ready') return { backgroundColor: 'var(--accent)' };
    if (status === 'upcoming') return { backgroundColor: 'var(--heat-2)' };
    return { backgroundColor: 'var(--heat-0)' };
  };

  const roleLabel =
    auth.role === 'admin' ? 'Admin' : auth.role === 'mod' ? 'Mod' : 'Học viên';

  return (
    <div className="min-h-dvh flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          <span
            className="font-mono-ref text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap hidden sm:inline-flex"
            style={{ color: 'var(--sage)', backgroundColor: 'var(--sage-soft)' }}
          >
            {completedCount} / {totalLessonsCount} bài
          </span>
        }
      />

      <main className="flex-1 w-full max-w-[680px] mx-auto px-4 sm:px-6 pt-5 sm:pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-16">
        {/* YouVersion-style Compact Hero Header */}
        <header className="flex items-center justify-between gap-4 pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1
                className="font-serif-bible text-[28px] sm:text-[32px] font-bold leading-[1.12] tracking-tight truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {fullName}
              </h1>
              {saved && (
                <span
                  className="inline-flex items-center shrink-0"
                  style={{ color: 'var(--sage)' }}
                  title="Đã lưu"
                >
                  <Check size={16} strokeWidth={2.5} />
                </span>
              )}
            </div>
            <p
              className="mt-1.5 inline-flex items-center gap-1.5 text-[13px] font-medium"
              style={{ color: 'var(--text-muted)' }}
            >
              <Users size={14} strokeWidth={2} />
              <span className="truncate">{groupLabel} · Tân Phú</span>
            </p>
          </div>

          <div className="relative w-[76px] h-[76px] sm:w-[84px] sm:h-[84px] shrink-0">
            <button
              type="button"
              onClick={handleCycleOutfit}
              title="Chạm để đổi màu áo nhân vật"
              aria-label="Đổi màu áo nhân vật"
              className="w-full h-full rounded-full overflow-hidden flex items-center justify-center cursor-pointer transition-transform hover:scale-[1.03] active:scale-95"
              style={{
                backgroundColor: 'var(--bg-panel)',
                border: '2.5px solid var(--accent)',
              }}
            >
              <PilgrimAvatar
                outfit={profile.outfit}
                size={68}
                compact
                jumping={jumping}
                showShadow={false}
              />
            </button>
            <button
              type="button"
              onClick={handleCycleOutfit}
              aria-label="Đổi màu áo"
              className="absolute bottom-0 -left-1 w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <Pencil size={12} strokeWidth={2.2} />
            </button>
          </div>
        </header>

        {/* Underline Sub-Tabs (Hoạt động | Đã lưu | Hồ sơ) */}
        <div
          className="flex items-center gap-6 border-b mb-4"
          style={{ borderColor: 'var(--border-subtle)' }}
          role="tablist"
          aria-label="Mục trang cá nhân"
        >
          {(
            [
              { id: 'activity', label: 'Hoạt động' },
              { id: 'saved', label: 'Đã lưu' },
              { id: 'profile', label: 'Hồ sơ' },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className="relative py-2.5 text-[14px] font-semibold cursor-pointer transition-colors"
                style={{ color: active ? 'var(--text-primary)' : 'var(--text-subtle)' }}
              >
                {t.label}
                {active && (
                  <span
                    className="absolute left-0 right-0 -bottom-[1px] h-[2.5px] rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: HOẠT ĐỘNG */}
        {tab === 'activity' && (
          <div className="space-y-3.5">
            {/* 2 KPI Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div
                className="rounded-2xl border p-4 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <p className="text-[12px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Chặng hiện tại
                </p>
                <div className="flex items-center gap-1.5">
                  <span
                    className="font-serif-bible text-[32px] font-bold leading-none"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {currentStage}
                  </span>
                  <Zap size={18} strokeWidth={2.2} style={{ color: 'var(--accent)' }} />
                </div>
                <p className="text-[11px] truncate" style={{ color: 'var(--text-subtle)' }}>
                  Đang học: {currentStageTopic}
                </p>
              </div>

              <div
                className="rounded-2xl border p-4 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <p className="text-[12px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Bài đã hoàn thành
                </p>
                <div className="flex items-baseline gap-1">
                  <span
                    className="font-serif-bible text-[32px] font-bold leading-none"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {completedCount}
                  </span>
                  <span className="text-[13px] font-semibold" style={{ color: 'var(--text-subtle)' }}>
                    /{totalLessonsCount}
                  </span>
                </div>
                <p className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                  Lộ trình 2027
                </p>
              </div>
            </div>

            {/* Stage Badges */}
            <div
              className="rounded-2xl border p-4 space-y-3"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Huy hiệu chặng
                </span>
                <button
                  type="button"
                  onClick={() => setBadgesOpen(true)}
                  className="inline-flex items-center gap-0.5 text-[12px] font-semibold cursor-pointer hover:opacity-75"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  {stageBadges.filter((b) => b.unlocked).length}/{totalStagesCount}
                  <ChevronRight size={14} />
                </button>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                {stageBadges.slice(0, 8).map((b) => (
                  <button
                    key={b.stageNum}
                    type="button"
                    onClick={() => setBadgesOpen(true)}
                    title={`Chặng ${b.stageNum}: ${b.title} (${b.doneLessons}/${b.totalLessons} bài)`}
                    className="w-11 h-11 rounded-full border-2 flex items-center justify-center font-mono-ref text-[13px] font-bold shrink-0 cursor-pointer transition-transform hover:scale-105"
                    style={
                      b.unlocked
                        ? {
                            backgroundColor: `color-mix(in srgb, ${b.color} 18%, var(--bg-card))`,
                            borderColor: b.color,
                            color: b.color,
                          }
                        : {
                            backgroundColor: 'var(--bg-panel)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-subtle)',
                            opacity: 0.62,
                          }
                    }
                  >
                    {b.stageNum}
                  </button>
                ))}
              </div>
            </div>

            {/* 2027 Curriculum Heatmap */}
            <div
              className="rounded-2xl border p-4 space-y-2.5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Lịch học 2027
                </span>
                <div
                  className="flex items-center gap-2.5 text-[10.5px]"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-[2px]" style={{ backgroundColor: 'var(--heat-2)' }} />
                    Lịch
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-[2px]" style={{ backgroundColor: 'var(--accent)' }} />
                    Mở
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-[2px]" style={{ backgroundColor: 'var(--heat-4)' }} />
                    Xong
                  </span>
                </div>
              </div>

              <div className="h-4 leading-4 text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                {hoveredDay ?? `${completedCount}/${totalLessonsCount} bài xong`}
              </div>

              <div className="overflow-x-auto pb-1">
                <div className="min-w-max space-y-1">
                  <div className="flex gap-1 text-[9.5px] font-mono-ref" style={{ color: 'var(--text-subtle)' }}>
                    {weeks.map((_, wi) => {
                      const hit = monthLabels.find((m) => m.col === wi);
                      return (
                        <div key={wi} className="w-3 text-left overflow-visible whitespace-nowrap">
                          {hit ? hit.label : ''}
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex gap-1">
                    {weeks.map((week, wi) => (
                      <div key={wi} className="flex flex-col gap-1">
                        {week.map((day) => {
                          const shortDate = day.display.slice(0, 5);
                          const tooltip =
                            day.lessons.length > 0
                              ? `${shortDate} · ${day.lessons.map((l) => l.topic).join(' / ')} · ${
                                  day.status === 'done'
                                    ? 'Xong'
                                    : day.status === 'ready'
                                      ? 'Mở'
                                      : 'Sắp mở'
                                }`
                              : `${shortDate} · Nghỉ`;
                          return (
                            <button
                              key={day.iso}
                              type="button"
                              onMouseEnter={() => setHoveredDay(tooltip)}
                              onMouseLeave={() => setHoveredDay(null)}
                              onFocus={() => setHoveredDay(tooltip)}
                              onBlur={() => setHoveredDay(null)}
                              aria-label={tooltip}
                              title={tooltip}
                              className="w-3 h-3 rounded-[2.5px] transition-transform hover:scale-125 cursor-pointer"
                              style={getCellStyle(day.status)}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-0.5">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'highlight', label: 'Highlight' },
                  { id: 'anchor', label: 'Câu Neo' },
                ] as const
              ).map((pill) => {
                const active = filter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setFilter(pill.id)}
                    className="px-3.5 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer whitespace-nowrap transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--text-primary)',
                            borderColor: 'var(--text-primary)',
                            color: 'var(--bg-canvas)',
                          }
                        : {
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-muted)',
                          }
                    }
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {/* Activity Feed */}
            {feedItems.length === 0 ? (
              <div
                className="rounded-2xl border border-dashed p-6 text-center space-y-2"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <p className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>
                  Chưa có hoạt động nào ở mục này
                </p>
                <p className="text-[12px]" style={{ color: 'var(--text-subtle)' }}>
                  Hãy highlight câu Kinh Thánh hoặc lưu Câu Neo khi học để xuất hiện tại đây.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {feedItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onOpen}
                    className="w-full text-left rounded-2xl border p-4 space-y-2.5 cursor-pointer transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[11.5px] font-bold shrink-0"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          {initials}
                        </span>
                        <span
                          className="text-[12.5px] font-semibold truncate"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {item.title}
                        </span>
                      </span>
                      <ChevronRight size={15} style={{ color: 'var(--text-subtle)' }} />
                    </div>

                    <div
                      className="pl-3 border-l-[2.5px] space-y-1"
                      style={{ borderColor: 'var(--accent)' }}
                    >
                      {item.text && (
                        <p
                          className="font-serif-bible text-[14px] leading-relaxed"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {item.text}
                        </p>
                      )}
                      <p className="font-mono-ref text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        {item.ref}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ĐÃ LƯU */}
        {tab === 'saved' && (
          <div
            className="rounded-2xl border overflow-hidden divide-y"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {[
              {
                key: 'highlights' as const,
                label: 'Câu đã Highlight',
                count: String(highlightEntries.length),
                icon: Highlighter,
              },
              {
                key: 'anchors' as const,
                label: 'Câu Neo đã lưu',
                count: String(anchorEntries.length),
                icon: Bookmark,
              },
              {
                key: 'reflections' as const,
                label: 'Câu trả lời suy ngẫm',
                count: String(reflectionCount),
                icon: MessageSquare,
              },
              {
                key: 'lessons' as const,
                label: 'Bài đã hoàn thành',
                count: `${completedCount}/${totalLessonsCount}`,
                icon: CheckSquare,
              },
              {
                key: 'videos' as const,
                label: 'Video đã xem',
                count: String(
                  mergedLessons.filter((l) => completedVideoIds.includes(l.videoId)).length,
                ),
                icon: Play,
              },
              {
                key: 'rewinds' as const,
                label: 'Chặng Nhìn lại',
                count: `${completedRewindStages.length}/${totalStagesCount}`,
                icon: Sparkles,
              },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => setSavedDetail(row.key)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer transition-colors hover:opacity-85"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--accent)' }}
                    >
                      <Icon size={16} strokeWidth={2} />
                    </span>
                    <span
                      className="text-[14.5px] font-semibold truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {row.label}
                    </span>
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 font-mono-ref text-[12px] font-medium shrink-0"
                    style={{ color: 'var(--text-subtle)' }}
                  >
                    {row.count}
                    <ChevronRight size={16} />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 3: HỒ SƠ (Settings & Personal Info) */}
        {tab === 'profile' && (
          <div className="space-y-3.5">
            {/* Outfit Swatches */}
            <div
              className="rounded-2xl border p-4 space-y-2.5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Màu áo nhân vật
                </span>
                <span className="text-[12px]" style={{ color: 'var(--text-subtle)' }}>
                  {OUTFIT_PALETTES[profile.outfit].name}
                </span>
              </div>
              <div className="flex items-center gap-3">
                {OUTFIT_ORDER.map((id) => {
                  const palette = OUTFIT_PALETTES[id];
                  const active = profile.outfit === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectOutfit(id)}
                      title={palette.name}
                      aria-label={`Chọn áo màu ${palette.name}`}
                      className="w-9 h-9 rounded-full cursor-pointer transition-transform hover:scale-105"
                      style={{
                        backgroundColor: palette.cloak,
                        border: active ? '2.5px solid var(--text-primary)' : '1.5px solid var(--border-subtle)',
                        boxShadow: active ? 'inset 0 0 0 2px var(--bg-card)' : 'none',
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Personal Info Form */}
            <div
              className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Họ
                  </span>
                  <input
                    type="text"
                    value={profile.lastName ?? ''}
                    onChange={(e) => {
                      const nextLast = e.target.value;
                      const nextDisplay =
                        `${nextLast.trim()} ${(profile.firstName ?? '').trim()}`.trim() ||
                        profile.displayName ||
                        'Người học';
                      updateProfile({
                        lastName: nextLast,
                        displayName: nextDisplay,
                        characterName: nextDisplay,
                      });
                    }}
                    onBlur={(e) => {
                      const nextLast = e.target.value.trim();
                      const nextDisplay =
                        `${nextLast} ${(profile.firstName ?? '').trim()}`.trim() ||
                        profile.displayName ||
                        'Người học';
                      persistProfileRemote({
                        lastName: nextLast,
                        displayName: nextDisplay,
                        characterName: nextDisplay,
                      });
                      flashSaved();
                    }}
                    placeholder="Nguyễn"
                    className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Tên
                  </span>
                  <input
                    type="text"
                    value={profile.firstName ?? ''}
                    onChange={(e) => {
                      const nextFirst = e.target.value;
                      const nextDisplay =
                        `${(profile.lastName ?? '').trim()} ${nextFirst.trim()}`.trim() ||
                        profile.displayName ||
                        'Người học';
                      updateProfile({
                        firstName: nextFirst,
                        displayName: nextDisplay,
                        characterName: nextDisplay,
                      });
                    }}
                    onBlur={(e) => {
                      const nextFirst = e.target.value.trim();
                      const nextDisplay =
                        `${(profile.lastName ?? '').trim()} ${nextFirst}`.trim() ||
                        profile.displayName ||
                        'Người học';
                      persistProfileRemote({
                        firstName: nextFirst,
                        displayName: nextDisplay,
                        characterName: nextDisplay,
                      });
                      flashSaved();
                    }}
                    placeholder="Khoa"
                    className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Ngày sinh
                  </span>
                  <input
                    type="date"
                    value={profile.birthday ?? ''}
                    onChange={(e) => {
                      updateProfile({ birthday: e.target.value });
                      persistProfileRemote({ birthday: e.target.value });
                      flashSaved();
                    }}
                    className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    Nhóm
                  </span>
                  <select
                    value={profile.youthGroup ?? ''}
                    onChange={(e) => {
                      const nextGroup = e.target.value as YouthGroupId;
                      updateProfile({ youthGroup: nextGroup });
                      persistProfileRemote({ youthGroup: nextGroup });
                      flashSaved();
                    }}
                    className="w-full px-3 py-2 text-sm rounded-xl border outline-none cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="">Chọn nhóm...</option>
                    {YOUTH_GROUP_KEYS.map((g) => (
                      <option key={g} value={g}>
                        {groupNames[g]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Giới thiệu ngắn
                </span>
                <textarea
                  rows={2}
                  value={bioDraft}
                  onChange={(e) => setBioDraft(e.target.value)}
                  onBlur={() => {
                    const nextBio = bioDraft.trim();
                    const patch = {
                      characterName: fullName,
                      displayName: fullName,
                      bio: nextBio,
                      email: profile.email.trim(),
                    };
                    updateProfile(patch);
                    persistProfileRemote(patch);
                    flashSaved();
                  }}
                  placeholder="Mỗi tối một chương Kinh Thánh..."
                  className="w-full px-3 py-2 text-sm rounded-xl border outline-none resize-none"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>
            </div>

            {/* Read-only Google Account Card */}
            <div
              className="rounded-2xl border p-4 flex items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="min-w-0 space-y-0.5">
                <span className="text-xs font-semibold block" style={{ color: 'var(--text-muted)' }}>
                  Tài khoản Google
                </span>
                <p
                  className="font-mono-ref text-[12.5px] truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {auth.email || profile.email || 'Chưa liên kết email'}
                </p>
              </div>
              <span
                className="text-[10.5px] font-semibold px-2.5 py-1 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    auth.role === 'admin'
                      ? 'var(--accent-soft)'
                      : auth.role === 'mod'
                        ? 'var(--sage-soft)'
                        : 'var(--bg-panel)',
                  color:
                    auth.role === 'admin'
                      ? 'var(--accent)'
                      : auth.role === 'mod'
                        ? 'var(--sage)'
                        : 'var(--text-muted)',
                }}
              >
                {roleLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                auth.signOut();
                navigate('/');
              }}
              className="w-full inline-flex items-center justify-center gap-2 text-[13.5px] font-semibold py-3 rounded-2xl border cursor-pointer hover:opacity-85 transition-opacity"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: '#A65A3A',
              }}
            >
              <LogOut size={15} />
              Đăng xuất
            </button>
          </div>
        )}
      </main>

      {/* YouVersion-inspired Saved Detail Popup */}
      {savedDetail && (() => {
        const reflectionEntries = [
          ...Object.entries(answers)
            .filter(([, a]) => Boolean(a?.text?.trim()))
            .map(([id, a]) => ({ id: `sq-${id}`, label: 'Quan sát', text: a.text, to: '/study' })),
          ...Object.entries(videoAnswers)
            .filter(([, a]) => Boolean(a?.text?.trim()))
            .map(([id, a]) => ({ id: `vq-${id}`, label: 'Suy ngẫm & Áp dụng', text: a.text, to: '/video' })),
        ];
        const completedLessonList = mergedLessons.filter(
          (l) =>
            getCurriculumLessonProgress(
              l,
              answers,
              completedVideoIds,
              undefined,
              undefined,
              overrides,
              mergedLessons,
              videoAnswers,
            ).completed,
        );
        const completedVideoLessons = mergedLessons.filter((l) =>
          completedVideoIds.includes(l.videoId),
        );

        const meta: Record<
          SavedDetailKey,
          {
            title: string;
            emptyIcon: typeof Highlighter;
            emptyTitle: string;
            emptyDesc: string;
            ctaLabel: string;
            ctaTo: string;
          }
        > = {
          highlights: {
            title: 'Câu đã Highlight',
            emptyIcon: Highlighter,
            emptyTitle: 'Chưa có câu Highlight nào',
            emptyDesc: 'Chạm vào bất kỳ câu Kinh Thánh nào khi đọc phần Quan sát để đánh dấu câu yêu thích.',
            ctaLabel: 'Mở phần Quan sát',
            ctaTo: '/study',
          },
          anchors: {
            title: 'Câu Neo đã lưu',
            emptyIcon: Bookmark,
            emptyTitle: 'Chưa có Câu Neo nào',
            emptyDesc: 'Hoàn thành 3 bài của một chặng và chọn Câu Neo tâm đắc ở mốc Nhìn lại Chặng.',
            ctaLabel: 'Xem Nhìn lại Chặng',
            ctaTo: '/rewind',
          },
          reflections: {
            title: 'Câu trả lời suy ngẫm',
            emptyIcon: MessageSquare,
            emptyTitle: 'Chưa có ghi chép nào',
            emptyDesc: 'Trả lời các câu hỏi tự luận trong phần Quan sát hoặc Suy ngẫm & Áp dụng để lưu tại đây.',
            ctaLabel: 'Bắt đầu học',
            ctaTo: '/study',
          },
          lessons: {
            title: 'Bài đã hoàn thành',
            emptyIcon: CheckSquare,
            emptyTitle: 'Chưa hoàn thành bài nào',
            emptyDesc: 'Hoàn thành cả phần Quan sát và Suy ngẫm & Áp dụng để đánh dấu bài xong.',
            ctaLabel: 'Xem lộ trình',
            ctaTo: '/roadmap',
          },
          videos: {
            title: 'Video đã xem',
            emptyIcon: Play,
            emptyTitle: 'Chưa có video nào',
            emptyDesc: 'Xem các bài giảng video trong phần Suy ngẫm & Áp dụng để lưu lịch sử tại đây.',
            ctaLabel: 'Khám phá Video',
            ctaTo: '/video',
          },
          rewinds: {
            title: 'Chặng Nhìn lại',
            emptyIcon: Sparkles,
            emptyTitle: 'Chưa hoàn thành chặng nào',
            emptyDesc: 'Kết thúc mỗi 3 bài học sẽ có một mốc Nhìn lại Chặng để đúc kết sợi chỉ đỏ.',
            ctaLabel: 'Xem lộ trình',
            ctaTo: '/roadmap',
          },
        };

        const info = meta[savedDetail];
        const EmptyIcon = info.emptyIcon;
        const isEmpty =
          (savedDetail === 'highlights' && highlightEntries.length === 0) ||
          (savedDetail === 'anchors' && anchorEntries.length === 0) ||
          (savedDetail === 'reflections' && reflectionEntries.length === 0) ||
          (savedDetail === 'lessons' && completedLessonList.length === 0) ||
          (savedDetail === 'videos' && completedVideoLessons.length === 0) ||
          (savedDetail === 'rewinds' && completedRewindStages.length === 0);

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={info.title}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
            style={{ backgroundColor: 'rgba(15, 14, 12, 0.68)', backdropFilter: 'blur(4px)' }}
            onClick={() => setSavedDetail(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-[460px] h-[88dvh] sm:h-auto sm:max-h-[82dvh] rounded-t-3xl sm:rounded-3xl border flex flex-col overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-popover)',
              }}
            >
              {/* Back Header (YouVersion "← Saved") */}
              <div
                className="px-4 py-3.5 flex items-center justify-between border-b shrink-0"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-card)' }}
              >
                <button
                  type="button"
                  onClick={() => setSavedDetail(null)}
                  className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold cursor-pointer hover:opacity-75"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <ArrowLeft size={17} strokeWidth={2.2} />
                  Đã lưu
                </button>
                <button
                  type="button"
                  onClick={() => setSavedDetail(null)}
                  aria-label="Đóng"
                  className="w-8 h-8 rounded-full flex items-center justify-center border cursor-pointer hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <X size={15} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col">
                <h2
                  className="font-serif-bible text-[26px] font-bold leading-tight mb-4"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {info.title}
                </h2>

                {isEmpty ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 space-y-3">
                    <span
                      className="w-12 h-12 rounded-2xl flex items-center justify-center"
                      style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--text-subtle)' }}
                    >
                      <EmptyIcon size={24} strokeWidth={1.8} />
                    </span>
                    <h3
                      className="font-serif-bible text-[19px] font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {info.emptyTitle}
                    </h3>
                    <p
                      className="text-[13.5px] leading-relaxed max-w-[290px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {info.emptyDesc}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSavedDetail(null);
                        navigate(info.ctaTo);
                      }}
                      className="mt-2 px-5 py-2.5 rounded-full text-[13px] font-semibold cursor-pointer transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--text-primary)',
                        color: 'var(--bg-canvas)',
                      }}
                    >
                      {info.ctaLabel}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 pb-4">
                    {savedDetail === 'highlights' &&
                      highlightEntries.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            setSavedDetail(null);
                            navigate(`/study?chapter=${h.chapterId}`);
                          }}
                          className="w-full text-left rounded-2xl border p-4 space-y-2 cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                              Đã highlight {h.ref}
                            </span>
                            <ChevronRight size={14} style={{ color: 'var(--text-subtle)' }} />
                          </div>
                          <div className="pl-3 border-l-[2.5px]" style={{ borderColor: 'var(--accent)' }}>
                            {h.text && (
                              <p className="font-serif-bible text-[14px] leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                                {h.text}
                              </p>
                            )}
                            <p className="font-mono-ref text-[11px] font-semibold mt-1" style={{ color: 'var(--text-muted)' }}>
                              {h.ref} · VIE1934
                            </p>
                          </div>
                        </button>
                      ))}

                    {savedDetail === 'anchors' &&
                      anchorEntries.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setSavedDetail(null);
                            navigate(`/rewind?stage=${a.stage}`);
                          }}
                          className="w-full text-left rounded-2xl border p-4 space-y-2 cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <span className="font-mono-ref text-[11px] font-bold" style={{ color: 'var(--accent)' }}>
                            Chặng {a.stage} · {a.ref}
                          </span>
                          <p className="font-serif-bible text-[14px] leading-relaxed pl-3 border-l-[2.5px]" style={{ borderColor: 'var(--accent)', color: 'var(--text-primary)' }}>
                            {a.text}
                          </p>
                        </button>
                      ))}

                    {savedDetail === 'reflections' &&
                      reflectionEntries.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setSavedDetail(null);
                            navigate(r.to);
                          }}
                          className="w-full text-left rounded-2xl border p-4 space-y-1.5 cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <span className="font-mono-ref text-[10.5px] font-semibold" style={{ color: 'var(--accent)' }}>
                            {r.label}
                          </span>
                          <p className="text-[13.5px] leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-primary)' }}>
                            {r.text}
                          </p>
                        </button>
                      ))}

                    {savedDetail === 'lessons' &&
                      completedLessonList.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            setSavedDetail(null);
                            navigate(`/study?lesson=${l.id}`);
                          }}
                          className="w-full text-left rounded-2xl border px-4 py-3 flex items-center justify-between gap-2 cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                              Bài {l.index}: {l.topic}
                            </p>
                            <p className="font-mono-ref text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                              {l.passageRef || l.book}
                            </p>
                          </div>
                          <Check size={16} style={{ color: 'var(--sage)' }} />
                        </button>
                      ))}

                    {savedDetail === 'videos' &&
                      completedVideoLessons.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            setSavedDetail(null);
                            navigate(`/video?lesson=${l.id}&id=${l.videoId}`);
                          }}
                          className="w-full text-left rounded-2xl border px-4 py-3 flex items-center justify-between gap-2 cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                              Bài {l.index}: {l.topic}
                            </p>
                            <p className="font-mono-ref text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                              {l.passageRef || l.book}
                            </p>
                          </div>
                          <Play size={15} style={{ color: 'var(--accent)' }} />
                        </button>
                      ))}

                    {savedDetail === 'rewinds' &&
                      completedRewindStages.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            setSavedDetail(null);
                            navigate(`/rewind?stage=${st}`);
                          }}
                          className="w-full text-left rounded-2xl border px-4 py-3 flex items-center justify-between gap-2 cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <span className="text-[13.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                            Nhìn lại · Chặng {st}
                          </span>
                          <Sparkles size={15} style={{ color: 'var(--accent)' }} />
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* YouVersion-inspired Stage Medals Showcase Modal */}
      {badgesOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Huy hiệu chặng"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(15, 14, 12, 0.68)', backdropFilter: 'blur(4px)' }}
          onClick={() => setBadgesOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[85dvh] rounded-3xl border flex flex-col overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-popover)',
            }}
          >
            <div
              className="px-5 py-4 border-b flex items-center justify-between shrink-0"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-card)' }}
            >
              <div>
                <h2 className="font-serif-bible text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  Huy hiệu chặng
                </h2>
                <p className="text-[12px]" style={{ color: 'var(--text-subtle)' }}>
                  Đã đạt {stageBadges.filter((b) => b.unlocked).length}/{totalStagesCount} huân chương
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBadgesOpen(false)}
                aria-label="Đóng"
                className="w-9 h-9 rounded-full flex items-center justify-center border cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-3 gap-3">
                {stageBadges.map((b) => {
                  const pct = Math.min(100, Math.round((b.doneLessons / b.totalLessons) * 100));
                  return (
                    <div
                      key={b.stageNum}
                      className="flex flex-col items-center text-center gap-2"
                    >
                      <div
                        className="w-full rounded-2xl border px-2 pt-3 pb-2.5 flex flex-col items-center gap-2"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: b.unlocked
                            ? `color-mix(in srgb, ${b.color} 45%, var(--border-subtle))`
                            : 'var(--border-subtle)',
                        }}
                      >
                        <div
                          className="w-14 h-14 rounded-full border-2 flex items-center justify-center relative"
                          style={
                            b.unlocked
                              ? {
                                  background: `radial-gradient(circle at 30% 30%, color-mix(in srgb, ${b.color} 32%, #fff), color-mix(in srgb, ${b.color} 18%, var(--bg-card)))`,
                                  borderColor: b.color,
                                  color: b.color,
                                  boxShadow: `0 4px 14px color-mix(in srgb, ${b.color} 28%, transparent)`,
                                }
                              : {
                                  backgroundColor: 'var(--bg-panel)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-subtle)',
                                  opacity: 0.65,
                                }
                          }
                        >
                          <Award size={26} strokeWidth={1.8} />
                        </div>
                        <span
                          className="font-mono-ref text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor: b.unlocked
                              ? `color-mix(in srgb, ${b.color} 16%, var(--bg-panel))`
                              : 'var(--bg-panel)',
                            color: b.unlocked ? b.color : 'var(--text-subtle)',
                          }}
                        >
                          Chặng {b.stageNum}
                        </span>
                      </div>

                      <div className="w-full px-0.5 space-y-1">
                        <p
                          className="text-[11px] font-semibold leading-tight line-clamp-2 min-h-[28px]"
                          style={{ color: b.unlocked ? 'var(--text-primary)' : 'var(--text-muted)' }}
                        >
                          {b.title}
                        </p>
                        <div
                          className="h-1.5 w-full rounded-full overflow-hidden"
                          style={{ backgroundColor: 'var(--bg-panel)' }}
                        >
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: b.unlocked ? b.color : 'var(--accent)',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
