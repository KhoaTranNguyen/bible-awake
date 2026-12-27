import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, BookOpen, Check, ChevronDown, Eye, EyeOff, Lock, Pencil, Play, ArrowRight, Sparkles, Star, X } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { ROADMAP_LESSONS } from '../data/seedData';
import {
  CURRICULUM_LESSONS,
  CURRICULUM_TOTAL_LESSONS,
  REWIND_CHECKPOINTS,
  type LessonTemplate,
  type RewindCheckpointTemplate,
} from '../data/curriculumTemplate';
import { useAppStore } from '../store/useAppStore';
import { useAdminStore } from '../store/useAdminStore';
import { useTeamStore } from '../store/useTeamStore';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import {
  canBypassLessonLock,
  countCompletedLessons,
  formatUnlockCountdown,
  getCurriculumLessonProgress,
  getLessonProgress,
  isAssignedModLesson,
  type LessonViewerContext,
} from '../lib/progress';

interface RoadmapLayout {
  svgWidth: number;
  startY: number;
  stepY: number;
  centerX: number;
  amplitudeX: number;
  nodeRadius: number;
  activeRadius: number;
  rewindSize: number;
  labelGap: number;
  labelMaxW: number;
  walkerOffsetX: number;
  walkerOffsetY: number;
  walkerSize: number;
  titleSize: number;
  subSize: number;
  pathWidth: number;
}

const DESKTOP_LAYOUT: RoadmapLayout = {
  svgWidth: 560,
  startY: 120,
  stepY: 132,
  centerX: 280,
  amplitudeX: 76,
  nodeRadius: 24,
  activeRadius: 30,
  rewindSize: 40,
  labelGap: 46,
  labelMaxW: 208,
  walkerOffsetX: 84,
  walkerOffsetY: -14,
  walkerSize: 70,
  titleSize: 13.5,
  subSize: 11,
  pathWidth: 3.5,
};

const MOBILE_LAYOUT: RoadmapLayout = {
  svgWidth: 390,
  startY: 96,
  stepY: 128,
  centerX: 195,
  amplitudeX: 78,
  nodeRadius: 27,
  activeRadius: 33,
  rewindSize: 44,
  labelGap: 44,
  labelMaxW: 162,
  walkerOffsetX: 80,
  walkerOffsetY: -14,
  walkerSize: 64,
  titleSize: 14.5,
  subSize: 11.5,
  pathWidth: 4.5,
};

type PathItem =
  | {
      kind: 'lesson';
      key: string;
      x: number;
      y: number;
      side: 'left' | 'right';
      lesson: LessonTemplate;
      lessonIdx: number;
    }
  | {
      kind: 'rewind';
      key: string;
      x: number;
      y: number;
      side: 'left' | 'right';
      checkpoint: RewindCheckpointTemplate;
    };

function resolveCurveSide(
  x: number,
  centerX: number,
  prevSide: 'left' | 'right',
): 'left' | 'right' {
  // Hysteresis avoids abrupt label-side flips right at inflection points near centerX.
  const dx = x - centerX;
  if (Math.abs(dx) < 26) return prevSide;
  return dx >= 0 ? 'left' : 'right';
}

function buildEndlessPath(
  layout: RoadmapLayout,
): { items: PathItem[]; curveD: string; svgHeight: number } {
  const items: PathItem[] = [];
  let row = 0;
  let lastSide: 'left' | 'right' = 'left';

  for (let i = 0; i < CURRICULUM_LESSONS.length; i++) {
    const lesson = CURRICULUM_LESSONS[i];
    const wave = Math.sin((row * Math.PI) / 2.6 + 0.35);
    const x = Math.round(layout.centerX + wave * layout.amplitudeX);
    const y = layout.startY + row * layout.stepY;
    const side = resolveCurveSide(x, layout.centerX, lastSide);
    lastSide = side;

    items.push({
      kind: 'lesson',
      key: lesson.id,
      x,
      y,
      side,
      lesson,
      lessonIdx: i,
    });
    row += 1;

    if ((i + 1) % 3 === 0) {
      const checkpoint = REWIND_CHECKPOINTS[Math.floor(i / 3)];
      if (checkpoint) {
        const rwWave = Math.sin((row * Math.PI) / 2.6 + 0.35);
        const rx = Math.round(layout.centerX + rwWave * layout.amplitudeX);
        const ry = layout.startY + row * layout.stepY;
        const rSide = resolveCurveSide(rx, layout.centerX, lastSide);
        lastSide = rSide;
        items.push({
          kind: 'rewind',
          key: checkpoint.id,
          x: rx,
          y: ry,
          side: rSide,
          checkpoint,
        });
        row += 1;
      }
    }
  }

  let curveD = '';
  for (let i = 0; i < items.length; i++) {
    const pt = items[i];
    if (i === 0) {
      curveD += `M ${pt.x} ${pt.y}`;
    } else {
      const prev = items[i - 1];
      const midY = (prev.y + pt.y) / 2;
      curveD += ` C ${prev.x} ${midY}, ${pt.x} ${midY}, ${pt.x} ${pt.y}`;
    }
  }

  const lastY = items.length > 0 ? items[items.length - 1].y : layout.startY;
  return { items, curveD, svgHeight: lastY + 180 };
}

export function RoadmapPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const ownerGroupEmails = useAdminStore((s) => s.ownerGroupEmails);
  const overrides = useAdminStore((s) => s.overrides);
  const localMembers = useTeamStore((s) => s.members);
  const [remoteMembers, setRemoteMembers] = useState<Array<{ email: string; name: string }> | null>(null);

  useEffect(() => {
    if (!isAwsApiConfigured || auth.role !== 'admin') {
      setRemoteMembers(null);
      return;
    }
    let cancelled = false;
    awsApi
      .listTeam()
      .then((res) => {
        if (cancelled) return;
        const list = (Array.isArray(res.members) ? res.members : [])
          .map((m) => m as { email?: string; name?: string })
          .filter((m): m is { email: string; name: string } => Boolean(m.email && m.name))
          .map((m) => ({ email: m.email.toLowerCase(), name: m.name }));
        setRemoteMembers(list);
      })
      .catch(() => {
        if (!cancelled) setRemoteMembers(null);
      });
    return () => {
      cancelled = true;
    };
  }, [auth.role]);

  const memberNameByEmail = useMemo(() => {
    const map = new Map<string, string>();
    const source = remoteMembers ?? localMembers;
    for (const m of source) {
      if (m.email && m.name) {
        map.set(m.email.toLowerCase(), m.name.trim());
      }
    }
    return map;
  }, [remoteMembers, localMembers]);

  const resolveAssignedMod = (lesson: LessonTemplate): { name: string | null; initial: string } => {
    const ov = overrides[lesson.id];
    const effectiveOwner = ov?.owner ?? lesson.owner;
    const rawEmail =
      ov && 'ownerEmail' in ov
        ? ov.ownerEmail
        : ownerGroupEmails[effectiveOwner] ?? null;
    if (!rawEmail) return { name: null, initial: '?' };
    const matchedName = memberNameByEmail.get(rawEmail.trim().toLowerCase());
    if (!matchedName) return { name: null, initial: '?' };
    // Take first letter of the first word (or last word? Use first char of trimmed display name, uppercase)
    return { name: matchedName, initial: matchedName.charAt(0).toUpperCase() || '?' };
  };
  const viewer: LessonViewerContext = useMemo(
    () => ({
      role: auth.role === 'admin' && auth.adminPreviewAsLearner ? 'learner' : auth.role,
      name: auth.name,
      email: auth.email,
      ownerGroupEmails,
    }),
    [auth.role, auth.adminPreviewAsLearner, auth.name, auth.email, ownerGroupEmails],
  );
  const {
    profile,
    activeLessonId,
    answers,
    completedVideoIds,
    rewindCompleted,
    setActiveLessonId,
    setActiveChapterId,
    setActiveVideoId,
  } = useAppStore();

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false,
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const layout = isMobile ? MOBILE_LAYOUT : DESKTOP_LAYOUT;
  const { items, curveD, svgHeight } = useMemo(() => buildEndlessPath(layout), [layout]);
  const lessonNodeByIdx = useMemo(() => {
    const map = new Map<number, PathItem>();
    for (const item of items) {
      if (item.kind === 'lesson') map.set(item.lessonIdx, item);
    }
    return map;
  }, [items]);

  // Player's real frontier lesson where Bé Lữ Khách calmly stands (Duolingo-style: mascot does NOT chase taps)
  const frontierIdx = useMemo(() => {
    const firstOpen = CURRICULUM_LESSONS.findIndex((lesson) => {
      const p = getCurriculumLessonProgress(lesson, answers, completedVideoIds, undefined, viewer);
      return p.unlocked && !p.completed;
    });
    if (firstOpen !== -1) return firstOpen;
    const saved = CURRICULUM_LESSONS.findIndex((l) => l.id === activeLessonId);
    return Math.max(0, saved);
  }, [answers, completedVideoIds, viewer, activeLessonId]);

  const initialIdx = frontierIdx;
  const [selectedIdx, setSelectedIdx] = useState(initialIdx);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [stagePickerOpen, setStagePickerOpen] = useState(false);
  const [visibleStage, setVisibleStage] = useState(() => CURRICULUM_LESSONS[initialIdx]?.stage ?? 1);
  const [activeNodeOffscreen, setActiveNodeOffscreen] = useState(false);
  const [activeNodeDirection, setActiveNodeDirection] = useState<'up' | 'down'>('up');
  const [jumping, setJumping] = useState(false);

  const jumpTimerRef = useRef<number | null>(null);
  const nodeRefs = useRef<Record<string, SVGGElement | null>>({});
  const stageCardRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (!stagePickerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStagePickerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    requestAnimationFrame(() => {
      const target = stageCardRefs.current[visibleStage];
      if (target) target.scrollIntoView({ behavior: 'auto', block: 'center' });
    });
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [stagePickerOpen, visibleStage]);

  const isStaffView = viewer.role === 'admin' || viewer.role === 'mod';

  const stageSummaries = useMemo(() => {
    const frontierStage = CURRICULUM_LESSONS[frontierIdx]?.stage ?? 1;
    const byStage = new Map<number, LessonTemplate[]>();
    for (const lesson of CURRICULUM_LESSONS) {
      const list = byStage.get(lesson.stage);
      if (list) list.push(lesson);
      else byStage.set(lesson.stage, [lesson]);
    }
    return Array.from(byStage.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([stage, lessons]) => {
        const topics = Array.from(new Set(lessons.map((l) => l.topic))).join(' · ');
        let doneCount = 0;
        let unlockedCount = 0;
        let authoredCount = 0;
        let earliestUnlock: string | null = null;
        let earliestUnlockDisplay: string | null = null;
        for (const lesson of lessons) {
          const prog = getCurriculumLessonProgress(lesson, answers, completedVideoIds, undefined, viewer);
          if (prog.completed) doneCount += 1;
          if (prog.unlocked) unlockedCount += 1;
          if (lesson.unlockDate && (!earliestUnlock || lesson.unlockDate < earliestUnlock)) {
            earliestUnlock = lesson.unlockDate;
            earliestUnlockDisplay = lesson.unlockDateDisplay ?? lesson.unlockDate;
          }
          const ov = overrides[lesson.id];
          const hasPassage = Boolean(ov?.passageRef || lesson.passageRef);
          const hasVideo = Boolean(ov?.youtubeId || lesson.youtubeId);
          const hasQuestions = Boolean(
            ov?.studyQuestions?.some((q) => q.prompt.trim().length > 0) ||
              lesson.status === 'ready',
          );
          if (lesson.status === 'ready' || (hasPassage && hasVideo && hasQuestions)) {
            authoredCount += 1;
          }
        }
        return {
          stage,
          lessons,
          firstLesson: lessons[0],
          topics: topics || `Chặng ${stage}`,
          doneCount,
          unlocked: unlockedCount > 0,
          isCompleted: lessons.length > 0 && doneCount === lessons.length,
          isFrontier: stage === frontierStage,
          authoredCount,
          earliestUnlock,
          earliestUnlockDisplay,
        };
      });
  }, [answers, completedVideoIds, viewer, overrides, frontierIdx]);

  // Show rounded-square ↑ / ↓ button when frontier lesson/mascot scrolls off-screen
  useEffect(() => {
    const frontierLesson = CURRICULUM_LESSONS[frontierIdx];
    const el = frontierLesson ? nodeRefs.current[frontierLesson.id] : null;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const off = !entry.isIntersecting;
        setActiveNodeOffscreen(off);
        if (off) {
          setActiveNodeDirection(entry.boundingClientRect.top < 0 ? 'up' : 'down');
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [frontierIdx, items]);

  // Automatically update sticky Stage Banner as the user scrolls through the 26 stages
  useEffect(() => {
    let rafId: number | null = null;
    const updateVisibleStage = () => {
      rafId = null;
      const anchorY = 160;
      let currentStage = CURRICULUM_LESSONS[0]?.stage ?? 1;
      for (const lesson of CURRICULUM_LESSONS) {
        const el = nodeRefs.current[lesson.id];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchorY) {
          currentStage = lesson.stage;
        } else {
          break;
        }
      }
      setVisibleStage((prev) => (prev === currentStage ? prev : currentStage));
    };
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(updateVisibleStage);
    };
    updateVisibleStage();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [items]);

  useEffect(() => {
    if (initialIdx > 0) {
      const targetKey = CURRICULUM_LESSONS[initialIdx]?.id;
      if (targetKey) {
        requestAnimationFrame(() => {
          const el = nodeRefs.current[targetKey];
          if (el) el.scrollIntoView({ behavior: 'auto', block: 'center' });
        });
      }
    }
    return () => {
      if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);
    };
  }, []);

  const triggerJump = () => {
    setJumping(false);
    requestAnimationFrame(() => {
      setJumping(true);
      if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);
      jumpTimerRef.current = window.setTimeout(() => setJumping(false), 560);
    });
  };

  const scrollNearNode = (key: string) => {
    const el = nodeRefs.current[key];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
  };

  const scrollStageToTop = (key: string) => {
    const el = nodeRefs.current[key];
    if (!el) return;
    const rect = el.getBoundingClientRect();
    // Leave breathing room above the first lesson so the stage divider header is clearly visible beneath TopNav + sticky Stage Banner
    const topOffset = isMobile ? 218 : 226;
    const targetY = Math.max(0, window.scrollY + rect.top - topOffset);
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  const selectLessonNode = (idx: number) => {
    const lesson = CURRICULUM_LESSONS[idx];
    if (!lesson) return;
    const live = ROADMAP_LESSONS.find((r) => r.id === lesson.id);
    const canBypass = canBypassLessonLock(lesson, viewer);
    const alreadyHere = idx === selectedIdx && popoverOpen;

    if (alreadyHere && !live && canBypass) {
      navigate(`/admin?view=editor&lesson=${lesson.id}`);
      return;
    }

    setSelectedIdx(idx);
    setPopoverOpen((prev) => (idx === selectedIdx ? !prev : true));
    if (live) {
      setActiveLessonId(live.id);
    }
  };

  const openStudy = (lesson: LessonTemplate) => {
    const live = ROADMAP_LESSONS.find((r) => r.id === lesson.id);
    if (!live) {
      triggerJump();
      return;
    }
    const prog = getLessonProgress(live, answers, completedVideoIds, viewer);
    if (!prog.unlocked) {
      triggerJump();
      return;
    }
    setActiveLessonId(live.id);
    setActiveChapterId(live.chapterId);
    setActiveVideoId(live.videoId);
    navigate(`/study?chapter=${live.chapterId}`);
  };

  const openVideo = (lesson: LessonTemplate) => {
    const live = ROADMAP_LESSONS.find((r) => r.id === lesson.id);
    if (!live) {
      triggerJump();
      return;
    }
    const prog = getLessonProgress(live, answers, completedVideoIds, viewer);
    if (!prog.videoUnlocked) {
      openStudy(lesson);
      return;
    }
    setActiveLessonId(live.id);
    setActiveChapterId(live.chapterId);
    setActiveVideoId(live.videoId);
    navigate(`/video?id=${live.videoId}`);
  };

  const completedCount = countCompletedLessons(answers, completedVideoIds);
  const progressPct = Math.round((completedCount / CURRICULUM_TOTAL_LESSONS) * 100);
  const selectedLesson = CURRICULUM_LESSONS[selectedIdx] ?? CURRICULUM_LESSONS[0];
  const selectedLive = ROADMAP_LESSONS.find((r) => r.id === selectedLesson.id);
  const selectedProg = selectedLive
    ? getLessonProgress(selectedLive, answers, completedVideoIds, viewer)
    : null;
  const selectedCurriculumProg = getCurriculumLessonProgress(
    selectedLesson,
    answers,
    completedVideoIds,
    undefined,
    viewer,
  );
  const selectedBypassLock = canBypassLessonLock(selectedLesson, viewer);
  const selectedIsModOwner = isAssignedModLesson(selectedLesson, viewer);

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          <div className="flex items-center gap-1.5">
            {auth.role === 'admin' && (
              <button
                type="button"
                onClick={auth.toggleAdminPreviewAsLearner}
                title={
                  auth.adminPreviewAsLearner
                    ? 'Đang xem như học viên — bấm để bật lại mở khóa toàn bộ (Admin)'
                    : 'Bật chế độ xem như học viên (áp dụng khóa bài & ngày mở)'
                }
                aria-label={
                  auth.adminPreviewAsLearner
                    ? 'Tắt chế độ xem như học viên'
                    : 'Bật chế độ xem như học viên'
                }
                className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full border cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: auth.adminPreviewAsLearner
                    ? 'var(--accent-soft)'
                    : 'var(--bg-panel)',
                  borderColor: auth.adminPreviewAsLearner
                    ? 'var(--accent)'
                    : 'var(--border-subtle)',
                  color: auth.adminPreviewAsLearner ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {auth.adminPreviewAsLearner ? <EyeOff size={12} /> : <Eye size={12} />}
                <span className="hidden sm:inline">
                  {auth.adminPreviewAsLearner ? 'Xem như học viên' : 'Admin mở hết'}
                </span>
              </button>
            )}
            <span
              className="hidden sm:inline-flex font-mono-ref text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap"
              style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-panel)' }}
            >
              {completedCount} / {CURRICULUM_TOTAL_LESSONS} bài
            </span>
          </div>
        }
      />

      <main
        onClick={() => setPopoverOpen(false)}
        className="flex-1 w-full max-w-4xl mx-auto px-2 sm:px-6 pt-2 pb-28 md:pb-24"
      >
        {/* Sticky Duolingo-inspired Stage Banner in BibleAwake warm bronze palette */}
        {(() => {
          const stageLessons = CURRICULUM_LESSONS.filter((l) => l.stage === visibleStage);
          const stageTopics = Array.from(new Set(stageLessons.map((l) => l.topic))).join(' · ');
          const stageDone = stageLessons.filter((l) =>
            getCurriculumLessonProgress(l, answers, completedVideoIds, undefined, viewer).completed,
          ).length;
          return (
            <div
              className="sticky top-12 z-20 mx-auto max-w-[390px] sm:max-w-[460px] pt-2 pb-2"
              style={{ backgroundColor: 'var(--bg-canvas)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: '#FAF9F6',
                  boxShadow: '0 4px 0 var(--accent-lip)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setStagePickerOpen(true)}
                  aria-expanded={stagePickerOpen}
                  aria-haspopup="dialog"
                  title="Xem tất cả các chặng"
                  className="min-w-0 flex-1 text-left cursor-pointer group focus:outline-none"
                >
                  <p className="font-mono-ref text-[11px] font-bold tracking-[0.14em] uppercase opacity-90 inline-flex items-center gap-1">
                    Chặng {visibleStage} · {stageDone}/{stageLessons.length} bài
                    <ChevronDown
                      size={13}
                      strokeWidth={2.5}
                      className="transition-transform group-hover:translate-y-[1px]"
                    />
                  </p>
                  <p className="text-[15px] font-semibold truncate leading-snug mt-0.5">
                    {stageTopics || `Chặng ${visibleStage}`}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => scrollNearNode(selectedLesson.id)}
                  title="Tới bài đang học"
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.16)',
                    border: '1px solid rgba(255,255,255,0.22)',
                  }}
                >
                  <BookOpen size={17} strokeWidth={2.1} />
                </button>
              </div>
              <div
                className="mt-2 h-[3px] w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--border-subtle)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }}
                />
              </div>
            </div>
          );
        })()}

        {/* Pure Duolingo-style S-Curve Roadmap (1:1 port of demo: no dashed line, no side labels) */}
        <div className="relative mx-auto max-w-[680px]">
          <div
            className={`relative mx-auto w-full ${
              isMobile ? 'max-w-[390px]' : 'max-w-[560px]'
            }`}
          >
            <svg
              viewBox={`0 0 ${layout.svgWidth} ${svgHeight}`}
              className="w-full h-auto block select-none overflow-visible"
              aria-label="Sơ đồ lộ trình học Kinh Thánh nối tiếp 78 bài và 26 chặng Nhìn lại"
            >
              {/* Soft dashed connecting line between nodes along the S-curve */}
              <path
                d={curveD}
                fill="none"
                stroke="var(--path-line)"
                strokeWidth={layout.pathWidth}
                strokeLinecap="round"
                strokeDasharray="2 9"
              />

              {items.map((item, itemIdx) => {
                const rwSize = isMobile ? 54 : 50;
                const rwHalf = rwSize / 2;

                if (item.kind === 'rewind') {
                  const isStageOne = item.checkpoint.stage === 1;
                  const isUnlocked =
                    viewer.role === 'admin' || (isStageOne && completedCount >= 3);
                  const isDone = isStageOne && rewindCompleted;

                  return (
                    <g
                      key={item.key}
                      className={isUnlocked ? 'cursor-pointer' : 'cursor-pointer opacity-80'}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isStageOne && isUnlocked) {
                          navigate('/rewind');
                        } else {
                          triggerJump();
                        }
                      }}
                    >
                      {/* 3D diamond lip shadow */}
                      <rect
                        x={item.x - rwHalf}
                        y={item.y - rwHalf + 5}
                        width={rwSize}
                        height={rwSize}
                        rx="16"
                        transform={`rotate(45 ${item.x} ${item.y + 5})`}
                        fill={
                          isDone
                            ? 'rgba(54,74,56,0.92)'
                            : isUnlocked
                              ? 'var(--accent-lip)'
                              : 'rgba(31,30,26,0.14)'
                        }
                      />
                      <rect
                        x={item.x - rwHalf}
                        y={item.y - rwHalf}
                        width={rwSize}
                        height={rwSize}
                        rx="16"
                        transform={`rotate(45 ${item.x} ${item.y})`}
                        fill={
                          isDone
                            ? 'var(--sage)'
                            : isUnlocked
                              ? 'var(--accent)'
                              : 'var(--bg-panel)'
                        }
                      />
                      <foreignObject
                        x={item.x - 14}
                        y={item.y - 14}
                        width="28"
                        height="28"
                        style={{ pointerEvents: 'none' }}
                      >
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={{
                            color: isUnlocked || isDone ? '#FAF9F6' : 'var(--text-subtle)',
                          }}
                        >
                          {isDone ? (
                            <Check size={20} strokeWidth={3} />
                          ) : isUnlocked ? (
                            <Sparkles size={20} strokeWidth={2.2} />
                          ) : (
                            <Lock size={17} strokeWidth={2.3} />
                          )}
                        </div>
                      </foreignObject>
                    </g>
                  );
                }

                const { lesson, lessonIdx } = item;
                const prevItem = itemIdx > 0 ? items[itemIdx - 1] : null;
                const isNewStage = prevItem?.kind === 'rewind' && lesson.stage > 1;
                const prog = getCurriculumLessonProgress(lesson, answers, completedVideoIds, undefined, viewer);
                const canBypass = canBypassLessonLock(lesson, viewer);
                const isReady = lesson.status === 'ready';
                const isDone = prog.completed;
                const isActive = lessonIdx === selectedIdx;
                const isLocked = !canBypass && (!isReady || !prog.unlocked);

                const rx = isActive ? (isMobile ? 37 : 35) : (isMobile ? 33 : 31);
                const ry = isActive ? (isMobile ? 34 : 32) : (isMobile ? 30 : 28);
                // Locked lessons ALWAYS keep the Lock icon — when tapped/selected fill & border swap (solid bronze + soft ring)
                const fill = isDone
                  ? 'var(--sage)'
                  : isLocked
                    ? isActive
                      ? 'var(--accent)'
                      : 'var(--bg-panel)'
                    : isActive
                      ? 'var(--accent)'
                      : 'var(--bg-card)';
                const lipFill = isDone
                  ? 'rgba(54,74,56,0.92)'
                  : isLocked
                    ? isActive
                      ? 'var(--accent-lip)'
                      : 'rgba(31,30,26,0.14)'
                    : isActive
                      ? 'var(--accent-lip)'
                      : 'var(--accent)';
                const strokeColor =
                  !isActive && !isDone && !isLocked ? 'var(--accent)' : 'none';
                const iconColor = isDone
                  ? '#FAF9F6'
                  : isLocked
                    ? isActive
                      ? '#FAF9F6'
                      : 'var(--text-subtle)'
                    : isActive
                      ? '#FAF9F6'
                      : 'var(--accent)';

                return (
                  <g key={item.key}>
                    {/* Horizontal Stage Divider (just like Duolingo demo) */}
                    {isNewStage && (
                      <foreignObject
                        x={16}
                        y={item.y - layout.stepY * 0.62}
                        width={layout.svgWidth - 32}
                        height="26"
                        style={{ pointerEvents: 'none' }}
                      >
                        <div className="w-full h-full flex items-center gap-3">
                          <div className="h-[1px] flex-1" style={{ backgroundColor: 'var(--border-subtle)' }} />
                          <span
                            className="font-mono-ref text-[10.5px] font-bold tracking-[0.14em] uppercase whitespace-nowrap"
                            style={{ color: 'var(--text-subtle)' }}
                          >
                            Chặng {lesson.stage} · {lesson.topic}
                          </span>
                          <div className="h-[1px] flex-1" style={{ backgroundColor: 'var(--border-subtle)' }} />
                        </div>
                      </foreignObject>
                    )}

                    <g
                      ref={(el) => {
                        nodeRefs.current[item.key] = el;
                      }}
                      className={isLocked ? 'cursor-pointer opacity-80' : 'cursor-pointer'}
                      onClick={(e) => {
                        e.stopPropagation();
                        selectLessonNode(lessonIdx);
                      }}
                      onDoubleClick={() => {
                        if (isReady) {
                          openStudy(lesson);
                        } else if (canBypass) {
                          navigate(`/admin?view=editor&lesson=${lesson.id}`);
                        }
                      }}
                    >
                      {/* Duolingo-style static circular progress ring around selected node */}
                      {isActive && (() => {
                        const ov = overrides[lesson.id];
                        const isStaffViewingDraft =
                          isLocked && (viewer.role === 'admin' || isAssignedModLesson(lesson, viewer));
                        let ratio = 0;
                        if (isDone) {
                          ratio = 1;
                        } else if (isStaffViewingDraft) {
                          const hasPassage = Boolean(ov?.passageRef || lesson.passageRef);
                          const hasVideo = Boolean(ov?.youtubeId || lesson.youtubeId);
                          const hasQuestions = Boolean(
                            ov?.studyQuestions?.some((q) => q.prompt.trim().length > 0) ||
                              lesson.status === 'ready',
                          );
                          ratio = (Number(hasPassage) + Number(hasVideo) + Number(hasQuestions)) / 3;
                        } else {
                          const totalSteps = Math.max(1, prog.studyTotal + 1);
                          const doneSteps = prog.studyDone + (prog.videoDone ? 1 : 0);
                          ratio = Math.min(1, Math.max(0, doneSteps / totalSteps));
                        }
                        const ringR = rx + 9;
                        const ringY = item.y + 2;
                        const circ = 2 * Math.PI * ringR;
                        return (
                          <g style={{ pointerEvents: 'none' }}>
                            <circle
                              cx={item.x}
                              cy={ringY}
                              r={ringR}
                              fill="none"
                              stroke="var(--border-subtle)"
                              strokeWidth="6"
                            />
                            {ratio > 0 && (
                              <circle
                                cx={item.x}
                                cy={ringY}
                                r={ringR}
                                fill="none"
                                stroke={isDone ? 'var(--sage)' : 'var(--accent)'}
                                strokeWidth="6"
                                strokeLinecap="round"
                                strokeDasharray={circ}
                                strokeDashoffset={circ * (1 - ratio)}
                                transform={`rotate(-90 ${item.x} ${ringY})`}
                              />
                            )}
                          </g>
                        );
                      })()}

                      {/* Exact Duolingo 3D oval button lip (seamless rim on outlined nodes) */}
                      <ellipse
                        cx={item.x}
                        cy={item.y + 5}
                        rx={!isActive && !isDone && !isLocked ? rx + 1 : rx}
                        ry={!isActive && !isDone && !isLocked ? ry + 1 : ry}
                        fill={lipFill}
                      />
                      <ellipse
                        cx={item.x}
                        cy={item.y}
                        rx={rx}
                        ry={ry}
                        fill={fill}
                        stroke={strokeColor}
                        strokeWidth={2.2}
                      />
                      <foreignObject
                        x={item.x - 16}
                        y={item.y - 16}
                        width="32"
                        height="32"
                        style={{ pointerEvents: 'none' }}
                      >
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={{ color: iconColor }}
                        >
                          {isDone ? (
                            <Check size={isMobile ? 28 : 25} strokeWidth={3.2} />
                          ) : isLocked ? (
                            <Lock size={isMobile ? 20 : 18} strokeWidth={2.3} />
                          ) : isActive ? (
                            <Star size={isMobile ? 26 : 23} fill="currentColor" strokeWidth={1.8} />
                          ) : (
                            <span
                              className={`font-mono-ref font-bold ${
                                isMobile ? 'text-[17px]' : 'text-[15px]'
                              }`}
                            >
                              {lesson.index}
                            </span>
                          )}
                        </div>
                      </foreignObject>

                      {/* Crisp top-right staff badge (Mod: pure SVG pencil on assigned lessons; Admin: Q/K/G initial; hidden from learners) */}
                      {(viewer.role === 'admin' || isAssignedModLesson(lesson, viewer)) && (
                        <g style={{ pointerEvents: 'none' }}>
                          <circle
                            cx={item.x + rx - 6}
                            cy={item.y - ry + 6}
                            r={11}
                            fill="var(--bg-card)"
                            stroke="var(--accent)"
                            strokeWidth="1.8"
                          />
                          {viewer.role === 'mod' ? (
                            <g
                              transform={`translate(${item.x + rx - 11.5}, ${item.y - ry + 0.5}) scale(0.46)`}
                              fill="none"
                              stroke="var(--accent)"
                              strokeWidth="2.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                              <path d="m15 5 4 4" />
                            </g>
                          ) : (
                            <text
                              x={item.x + rx - 6}
                              y={item.y - ry + 9.5}
                              textAnchor="middle"
                              fontSize="10"
                              fontWeight="700"
                              fill="var(--accent)"
                            >
                              {resolveAssignedMod(lesson).initial}
                            </text>
                          )}
                        </g>
                      )}
                    </g>
                  </g>
                );
              })}
            </svg>

            {/* Calmly anchored Bé Lữ Khách standing inside the hollow belly of the S-curve (Duolingo-style) */}
            {(() => {
              const frontierLesson = CURRICULUM_LESSONS[frontierIdx] ?? CURRICULUM_LESSONS[0];
              const stageIndices = CURRICULUM_LESSONS.map((l, idx) =>
                l.stage === frontierLesson.stage ? idx : -1,
              ).filter((idx) => idx >= 0);
              const midStageIdx = stageIndices[Math.floor(stageIndices.length / 2)] ?? frontierIdx;
              const bayNode = lessonNodeByIdx.get(midStageIdx) ?? lessonNodeByIdx.get(frontierIdx) ?? items[0];
              // Place mascot inside the wide open curve opposite the middle node, safely clamped inside SVG bounds
              const bayOffset = isMobile ? layout.amplitudeX + 34 : layout.amplitudeX + 68;
              const rawX = bayNode.x <= layout.centerX ? layout.centerX + bayOffset : layout.centerX - bayOffset;
              const halfMascot = layout.walkerSize / 2;
              const mascotX = Math.max(halfMascot + 6, Math.min(layout.svgWidth - halfMascot - 6, rawX));
              const mascotY = bayNode.y + 4;
              return (
                <div
                  className="absolute pointer-events-auto cursor-pointer select-none z-10 -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${(mascotX / layout.svgWidth) * 100}%`,
                    top: `${(mascotY / svgHeight) * 100}%`,
                    width: `${(layout.walkerSize / layout.svgWidth) * 100}%`,
                    maxWidth: '82px',
                    minWidth: '62px',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerJump();
                  }}
                  title={`Bấm để chọc ${profile.characterName}!`}
                >
                  <PilgrimAvatar outfit={profile.outfit} size={78} jumping={jumping} className="w-full h-auto" />
                </div>
              );
            })()}
            {/* Static "BẮT ĐẦU" badge hovering above the unlocked active node (never on locked nodes) */}
            {(() => {
              const activeNode = lessonNodeByIdx.get(selectedIdx);
              if (!activeNode || activeNode.kind !== 'lesson' || popoverOpen) return null;
              const activeProg = getCurriculumLessonProgress(
                activeNode.lesson,
                answers,
                completedVideoIds,
                undefined,
                viewer,
              );
              const isLocked =
                !canBypassLessonLock(activeNode.lesson, viewer) &&
                (activeNode.lesson.status !== 'ready' || !activeProg.unlocked);
              if (isLocked) return null;
              const isDone = activeProg.completed;
              return (
                <div
                  className="absolute -translate-x-1/2 z-20 pointer-events-none px-3 py-1 rounded-xl text-[10.5px] font-bold tracking-[0.08em] whitespace-nowrap border"
                  style={{
                    left: `${(activeNode.x / layout.svgWidth) * 100}%`,
                    top: `${((activeNode.y - layout.activeRadius - 36) / svgHeight) * 100}%`,
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                    color: isDone ? 'var(--sage)' : 'var(--accent)',
                    boxShadow: '0 3px 0 var(--border-subtle)',
                  }}
                >
                  {isDone ? 'XEM LẠI' : 'BẮT ĐẦU'}
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 -bottom-[5px] -translate-x-1/2 rotate-45 w-2.5 h-2.5"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderRight: '1px solid var(--border-subtle)',
                      borderBottom: '1px solid var(--border-subtle)',
                    }}
                  />
                </div>
              );
            })()}

            {/* Anchored Speech-Bubble Popover right beneath the clicked node (scrolls naturally with page!) */}
            {popoverOpen && (() => {
              const activeNode = lessonNodeByIdx.get(selectedIdx);
              if (!activeNode || activeNode.kind !== 'lesson') return null;
              const radius = layout.activeRadius;
              const isDone = selectedCurriculumProg.completed;
              const isUnlocked = Boolean(selectedProg && selectedProg.unlocked);
              const popBg = !isUnlocked
                ? 'var(--bg-card)'
                : isDone
                  ? 'var(--sage)'
                  : 'var(--accent)';
              const popLip = !isUnlocked
                ? 'var(--border-subtle)'
                : isDone
                  ? 'rgba(54,74,56,0.95)'
                  : 'var(--accent-lip)';
              const popFg = !isUnlocked ? 'var(--text-primary)' : '#FAF9F6';
              const pointerPct = Math.max(12, Math.min(88, (activeNode.x / layout.svgWidth) * 100));

              return (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="roadmap-popover-in absolute z-30 left-1/2 -translate-x-1/2 w-[min(320px,calc(100%-16px))] rounded-2xl p-4"
                  style={{
                    top: `${((activeNode.y + radius + 16) / svgHeight) * 100}%`,
                    backgroundColor: popBg,
                    color: popFg,
                    border: !isUnlocked ? '2px solid var(--border-subtle)' : 'none',
                    boxShadow: `0 5px 0 ${popLip}, 0 16px 34px rgba(0,0,0,0.2)`,
                  }}
                >
                  {/* Triangle pointer pointing straight up at the tapped node */}
                  <span
                    aria-hidden="true"
                    className="absolute -top-[7px] -translate-x-1/2 rotate-45 w-3.5 h-3.5"
                    style={{
                      left: `${pointerPct}%`,
                      backgroundColor: popBg,
                      borderTop: !isUnlocked ? '2px solid var(--border-subtle)' : 'none',
                      borderLeft: !isUnlocked ? '2px solid var(--border-subtle)' : 'none',
                    }}
                  />

                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono-ref text-[10.5px] font-semibold uppercase tracking-[0.14em] opacity-85">
                      Bài {selectedLesson.index} · {selectedLesson.book}: {selectedLesson.principleCode}
                    </p>
                    {isDone && (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
                      >
                        <Check size={10} strokeWidth={2.6} />
                        Xong
                      </span>
                    )}
                  </div>

                  <h2 className="font-serif-bible text-[18px] font-semibold leading-snug mt-0.5">
                    {selectedLesson.topic}
                  </h2>

                  {(viewer.role === 'admin' || viewer.role === 'mod') && (
                    <p
                      className="mt-1 text-[11px] font-medium flex items-center gap-1 opacity-85"
                    >
                      <Pencil size={10} strokeWidth={2.2} />
                      <span>
                        Phụ trách:{' '}
                        {resolveAssignedMod(selectedLesson).name ??
                          (selectedIsModOwner ? auth.name || 'Bạn' : 'Chưa phân công')}
                      </span>
                    </p>
                  )}

                  {isUnlocked && selectedProg ? (
                    <>
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium">
                        <button
                          type="button"
                          onClick={() => openStudy(selectedLesson)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full cursor-pointer hover:opacity-85"
                          style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}
                        >
                          <BookOpen size={12} />
                          Đọc KT {selectedProg.studyDone}/{selectedProg.studyTotal}
                        </button>
                        <button
                          type="button"
                          onClick={() => openVideo(selectedLesson)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full cursor-pointer ${
                            selectedProg.videoUnlocked ? 'hover:opacity-85' : 'opacity-65'
                          }`}
                          style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}
                        >
                          {selectedProg.videoUnlocked ? <Play size={12} /> : <Lock size={11} />}
                          Video: {selectedProg.videoDone ? 'Xong' : selectedProg.videoUnlocked ? 'Mở' : 'Khóa'}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          selectedProg.studyDone < selectedProg.studyTotal
                            ? openStudy(selectedLesson)
                            : openVideo(selectedLesson)
                        }
                        className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold text-[12.5px] tracking-[0.06em] uppercase cursor-pointer active:translate-y-0.5 transition-transform"
                        style={{
                          backgroundColor: '#FAF9F6',
                          color: isDone ? 'var(--sage)' : 'var(--accent)',
                          boxShadow: '0 3px 0 rgba(0,0,0,0.12)',
                        }}
                      >
                        {selectedProg.studyDone < selectedProg.studyTotal
                          ? 'Bắt đầu đọc & câu hỏi'
                          : selectedProg.videoDone
                            ? 'Xem lại bài học'
                            : 'Tiếp tục xem video'}
                        <ArrowRight size={14} strokeWidth={2.3} />
                      </button>

                      {selectedIsModOwner && (
                        <button
                          type="button"
                          onClick={() => navigate(`/admin?view=editor&lesson=${selectedLesson.id}`)}
                          className="mt-2 w-full inline-flex items-center justify-center gap-1 text-[11.5px] font-medium py-1 opacity-90 hover:opacity-100 cursor-pointer underline underline-offset-2"
                        >
                          Biên soạn bài này
                          <ArrowRight size={12} />
                        </button>
                      )}
                    </>
                  ) : selectedBypassLock ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/admin?view=editor&lesson=${selectedLesson.id}`)}
                      className="mt-3 w-full inline-flex items-center justify-center gap-1.5 text-[12.5px] font-semibold px-3 py-2 rounded-xl border cursor-pointer hover:opacity-85"
                      style={{
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Sparkles size={13} />
                      Mở trình biên soạn bài này
                      <ArrowRight size={13} />
                    </button>
                  ) : (
                    <>
                      <p
                        className="mt-2 text-[12px] flex items-center gap-1.5"
                        style={{ color: 'var(--text-muted)' }}
                        title={`Mở khóa ngày ${selectedLesson.unlockDateDisplay}`}
                        aria-label={`Mở khóa ngày ${selectedLesson.unlockDateDisplay}`}
                      >
                        <Lock size={13} aria-hidden="true" style={{ color: 'var(--text-subtle)' }} />
                        <span>
                          {selectedProg
                            ? selectedProg.label
                            : formatUnlockCountdown(
                                selectedLesson.unlockDate,
                                selectedLesson.unlockDateDisplay,
                              )}
                        </span>
                      </p>

                      {selectedIsModOwner && (
                        <div className="mt-3 flex flex-col gap-1.5">
                          {selectedLive && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveLessonId(selectedLive.id);
                                setActiveChapterId(selectedLive.chapterId);
                                setActiveVideoId(selectedLive.videoId);
                                navigate(`/study?chapter=${selectedLive.chapterId}`);
                              }}
                              className="w-full inline-flex items-center justify-center gap-1.5 text-[12px] font-semibold px-3 py-2 rounded-xl border cursor-pointer hover:opacity-85"
                              style={{
                                backgroundColor: 'var(--bg-panel)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              Xem thử bài này
                              <ArrowRight size={12} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => navigate(`/admin?view=editor&lesson=${selectedLesson.id}`)}
                            className="w-full inline-flex items-center justify-center gap-1.5 text-[12.5px] font-semibold px-3 py-2 rounded-xl border cursor-pointer hover:opacity-85"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              borderColor: 'var(--accent)',
                              color: 'var(--accent)',
                            }}
                          >
                            <Sparkles size={13} />
                            Biên soạn bài này
                            <ArrowRight size={13} />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Rounded-square ↑ / ↓ quick-return button (Duolingo-style) when frontier node scrolls off-screen */}
          {activeNodeOffscreen && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                scrollNearNode(CURRICULUM_LESSONS[frontierIdx]?.id ?? selectedLesson.id);
              }}
              aria-label="Về lại bài đang học"
              title="Về lại bài đang học"
              className="fixed right-4 bottom-[76px] md:right-8 md:bottom-8 z-30 w-11 h-11 rounded-2xl flex items-center justify-center border-2 cursor-pointer hover:opacity-90 active:translate-y-0.5 transition-all"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent)',
                boxShadow: '0 3px 0 var(--border-subtle)',
              }}
            >
              {activeNodeDirection === 'up' ? (
                <ArrowUp size={20} strokeWidth={2.5} />
              ) : (
                <ArrowDown size={20} strokeWidth={2.5} />
              )}
            </button>
          )}
        </div>
      </main>

      {/* Duolingo-style Full-Screen Stage Picker (mobile full-screen, desktop centered modal) */}
      {stagePickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chọn chặng học"
          onClick={() => setStagePickerOpen(false)}
          className="fixed inset-0 z-50 flex items-stretch justify-center sm:items-center sm:p-6 bg-black/35 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full h-full sm:h-auto sm:max-h-[84vh] sm:max-w-[500px] sm:rounded-3xl flex flex-col overflow-hidden border-0 sm:border"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              boxShadow: '0 24px 60px rgba(31,30,26,0.18)',
            }}
          >
            {/* Header */}
            <div
              className="shrink-0 flex items-center justify-between px-4 h-14 border-b"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => setStagePickerOpen(false)}
                aria-label="Đóng danh sách chặng"
                className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer hover:opacity-75 transition-opacity"
                style={{ color: 'var(--text-muted)' }}
              >
                <X size={21} strokeWidth={2.2} />
              </button>
              <h2
                className="font-serif text-[17px] font-semibold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                Lộ trình BibleAwake
              </h2>
              <span
                className="font-mono-ref text-[11px] font-medium px-2 py-0.5 rounded-full"
                style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-panel)' }}
              >
                {stageSummaries.length} chặng
              </span>
            </div>

            {/* Scrollable stage cards */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
              {stageSummaries.map((s) => {
                const total = Math.max(1, s.lessons.length);
                const pct = Math.round((s.doneCount / total) * 100);
                const isViewing = s.stage === visibleStage;
                const unlockLabel = s.earliestUnlock
                  ? formatUnlockCountdown(s.earliestUnlock, s.earliestUnlockDisplay ?? s.earliestUnlock)
                  : null;
                const staffComplete = s.authoredCount === s.lessons.length;

                return (
                  <button
                    key={s.stage}
                    ref={(el) => {
                      stageCardRefs.current[s.stage] = el;
                    }}
                    type="button"
                    onClick={() => {
                      setStagePickerOpen(false);
                      setPopoverOpen(false);
                      if (s.firstLesson) {
                        scrollStageToTop(s.firstLesson.id);
                      }
                    }}
                    className={`w-full text-left rounded-2xl border-2 p-4 cursor-pointer transition-all active:translate-y-[1px] hover:opacity-95 ${
                      !s.unlocked && !s.isCompleted ? 'opacity-85' : ''
                    }`}
                    style={{
                      backgroundColor: s.isFrontier
                        ? 'var(--bg-card)'
                        : s.isCompleted
                          ? 'var(--bg-card)'
                          : 'var(--bg-card)',
                      borderColor: s.isFrontier
                        ? 'var(--accent)'
                        : isViewing
                          ? 'var(--accent-lip)'
                          : 'var(--border-subtle)',
                      boxShadow: s.isFrontier
                        ? '0 4px 0 var(--accent-lip)'
                        : '0 3px 0 var(--border-subtle)',
                    }}
                  >
                    {/* Top soft banner area with topic bubble + mascot on frontier stage */}
                    <div
                      className="relative rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 overflow-hidden"
                      style={{
                        backgroundColor: s.isFrontier
                          ? 'var(--accent-soft)'
                          : s.isCompleted
                            ? 'rgba(74, 99, 77, 0.10)'
                            : 'var(--bg-panel)',
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className="font-serif text-[14.5px] font-semibold leading-snug line-clamp-2"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {s.topics}
                        </p>
                        {!s.unlocked && unlockLabel && (
                          <p
                            className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Lock size={11} />
                            {unlockLabel}
                          </p>
                        )}
                      </div>
                      {s.isFrontier && (
                        <div className="shrink-0 -my-1 -mr-1">
                          <PilgrimAvatar
                            outfit={profile.outfit}
                            size={52}
                          />
                        </div>
                      )}
                      {s.isCompleted && !s.isFrontier && (
                        <span
                          className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: 'var(--sage)', color: '#FAF9F6' }}
                        >
                          <Check size={15} strokeWidth={2.8} />
                        </span>
                      )}
                    </div>

                    {/* Title + status / staff authoring badge */}
                    <div className="mt-3 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="font-serif text-[16px] font-bold tracking-tight"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          Chặng {s.stage}
                        </span>
                        {s.isFrontier && (
                          <span
                            className="font-mono-ref text-[10px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: 'var(--accent)',
                              color: '#FAF9F6',
                            }}
                          >
                            Đang học
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isStaffView && (
                          <span
                            className="font-mono-ref text-[10px] font-semibold px-2 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: staffComplete
                                ? 'rgba(74, 99, 77, 0.12)'
                                : 'var(--accent-soft)',
                              borderColor: staffComplete
                                ? 'var(--sage)'
                                : 'var(--accent)',
                              color: staffComplete ? 'var(--sage)' : 'var(--accent)',
                            }}
                          >
                            {s.authoredCount}/{s.lessons.length} đã soạn
                          </span>
                        )}
                        <span
                          className="font-mono-ref text-[11px] font-bold uppercase tracking-[0.06em]"
                          style={{ color: 'var(--accent)' }}
                        >
                          {s.isFrontier ? 'Tiếp tục' : 'Tới đây'}
                        </span>
                      </div>
                    </div>

                    {/* Horizontal progress bar */}
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <div
                        className="relative flex-1 h-3.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--bg-panel)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: s.isCompleted ? 'var(--sage)' : 'var(--accent)',
                          }}
                        />
                        <span
                          className="absolute inset-0 flex items-center justify-center font-mono-ref text-[9.5px] font-bold"
                          style={{
                            color: pct >= 55 ? '#FAF9F6' : 'var(--text-muted)',
                          }}
                        >
                          {s.doneCount} / {s.lessons.length}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
