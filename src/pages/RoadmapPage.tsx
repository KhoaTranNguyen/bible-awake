import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, BookOpen, Check, ChevronDown, Clock, Eye, EyeOff, Lock, Pencil, Play, ArrowRight, RotateCcw, Sparkles, Star, X } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { StageIntroEditorModal } from '../components/StageIntroEditorModal';
import { ROADMAP_LESSONS } from '../data/seedData';
import {
  CURRICULUM_LESSONS,
  REWIND_CHECKPOINTS,
  type LessonTemplate,
  type RewindCheckpointTemplate,
} from '../data/curriculumTemplate';
import { useAppStore } from '../store/useAppStore';
import {
  useAdminStore,
  getAllMergedLessons,
  getEffectiveStudyQuestions,
  getEffectiveVideoQuestions,
  type LessonDraftOverride,
} from '../store/useAdminStore';
import { useTeamStore } from '../store/useTeamStore';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import {
  canBypassLessonLock,
  countCompletedLessons,
  formatStageEndCountdown,
  formatUnlockCountdown,
  getCurrentActiveStage,
  getCurriculumLessonProgress,
  getLessonProgress,
  getStageWindow,
  isAssignedModLesson,
  isLessonStageEnded,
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
  lessons: LessonTemplate[] = CURRICULUM_LESSONS,
): { items: PathItem[]; curveD: string; svgHeight: number } {
  const items: PathItem[] = [];
  let currentY = layout.startY;
  let row = 0;
  let lastSide: 'left' | 'right' = 'left';
  // Extra vertical clearance between stages to seat the Option B Stage Intro Card cleanly
  const stageGap = layout.svgWidth < 450 ? 116 : 108;

  for (let i = 0; i < lessons.length; i++) {
    const lesson = lessons[i];
    if (i === 0) {
      currentY += layout.svgWidth < 450 ? 104 : 96;
    } else if (lesson.stage !== lessons[i - 1].stage) {
      currentY += stageGap;
    }
    const wave = Math.sin((row * Math.PI) / 2.6 + 0.35);
    const x = Math.round(layout.centerX + wave * layout.amplitudeX);
    const y = currentY;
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
    currentY += layout.stepY;

    const isStageEnd = i === lessons.length - 1 || lessons[i + 1].stage !== lesson.stage;
    if (isStageEnd) {
      const stageLessons = lessons.filter((l) => l.stage === lesson.stage);
      const checkpoint: RewindCheckpointTemplate =
        REWIND_CHECKPOINTS.find((cp) => cp.stage === lesson.stage) ?? {
          stage: lesson.stage,
          id: `rewind-s${lesson.stage}`,
          title: `Nhìn lại · Chặng ${lesson.stage}`,
          afterLessonIndex: lesson.index,
          lessonIds: stageLessons.map((l) => l.id),
          topics: stageLessons.map((l) => l.topic),
          unlockDate: lesson.unlockDate,
          unlockDateDisplay: lesson.unlockDateDisplay,
          status: 'ready',
        };
      const rwWave = Math.sin((row * Math.PI) / 2.6 + 0.35);
      const rx = Math.round(layout.centerX + rwWave * layout.amplitudeX);
      const ry = currentY;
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
      currentY += layout.stepY;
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

const STAGE_INTRO_SCRIPTS: Record<number, { summary: string; verse?: string }> = {
  1: {
    summary: 'Nhận diện con người mới trong Đấng Christ — nền tảng để sống khác biệt mỗi ngày.',
    verse: '“Vậy, nếu ai ở trong Đấng Christ, người ấy là tạo vật mới.” — 2 Cô-rinh-tô 5:17',
  },
  2: {
    summary: 'Học cách tin cậy bàn tay tể trị của Chúa ngay giữa những ngã rẽ chưa rõ đáp án.',
    verse: '“Mọi sự hiệp lại làm ích cho kẻ yêu mến Đức Chúa Trời.” — Rô-ma 8:28',
  },
  3: {
    summary: 'Cùng nhìn lại nền tảng đức tin và những nguyên tắc nâng đỡ hành trình thuộc linh.',
  },
};

function getStageIntro(
  stage: number,
  stageIntroOverrides: Record<number, { title?: string; summary?: string; verse?: string }> = {},
  allLessons: LessonTemplate[] = CURRICULUM_LESSONS,
): { title?: string; summary: string; verse?: string } {
  const custom = stageIntroOverrides[stage];
  const base = STAGE_INTRO_SCRIPTS[stage];
  const stageLessons = allLessons.filter((l) => l.stage === stage);
  const books = Array.from(new Set(stageLessons.map((l) => l.book))).join(', ');
  const topic = stageLessons[0]?.topic ?? `Chặng ${stage}`;
  const defaultSummary =
    base?.summary ??
    (books
      ? `Khám phá chủ đề “${topic}” qua ${stageLessons.length} bài học từ sách ${books}.`
      : `Cùng suy ngẫm chủ đề “${topic}” qua ${stageLessons.length} bài học ngắn.`);
  return {
    title: custom?.title !== undefined ? custom.title.trim() : topic,
    summary: custom?.summary !== undefined ? custom.summary.trim() : defaultSummary,
    verse: custom?.verse !== undefined ? custom.verse.trim() || undefined : base?.verse,
  };
}

export function RoadmapPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const ownerGroupEmails = useAdminStore((s) => s.ownerGroupEmails);
  const overrides = useAdminStore((s) => s.overrides);
  const customLessons = useAdminStore((s) => s.customLessons);
  const stageIntroOverrides = useAdminStore((s) => s.stageIntroOverrides);
  const rewindOverrides = useAdminStore((s) => s.rewindOverrides);
  const hydrateOverrides = useAdminStore((s) => s.hydrateOverrides);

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
  const mergedLessons = useMemo(
    () => getAllMergedLessons(overrides, customLessons, ownerGroupEmails),
    [overrides, customLessons, ownerGroupEmails],
  );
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
    if (rawEmail) {
      const matchedName = memberNameByEmail.get(rawEmail.trim().toLowerCase());
      if (matchedName) {
        return { name: matchedName, initial: matchedName.charAt(0).toUpperCase() || '?' };
      }
    }
    if (effectiveOwner) {
      return { name: effectiveOwner, initial: effectiveOwner.charAt(0).toUpperCase() || '?' };
    }
    return { name: null, initial: '?' };
  };
  const viewer: LessonViewerContext = useMemo(
    () => ({
      role:
        (auth.role === 'admin' || auth.role === 'mod') && auth.adminPreviewAsLearner
          ? 'learner'
          : auth.role,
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
    videoAnswers,
    highlights,
    completedVideoIds,
    submittedStudyChapterIds,
    submittedVideoIds,
    completedRewindStages,
    setActiveLessonId,
    setActiveChapterId,
    setActiveVideoId,
    resetLessonProgress,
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
  const { items, curveD, svgHeight } = useMemo(
    () => buildEndlessPath(layout, mergedLessons),
    [layout, mergedLessons],
  );
  const lessonNodeByIdx = useMemo(() => {
    const map = new Map<number, PathItem>();
    for (const item of items) {
      if (item.kind === 'lesson') map.set(item.lessonIdx, item);
    }
    return map;
  }, [items]);

  // Player's real frontier lesson where Bé Lữ Khách calmly stands (Duolingo-style: mascot does NOT chase taps)
  const frontierIdx = useMemo(() => {
    const firstOpen = mergedLessons.findIndex((lesson) => {
      const p = getCurriculumLessonProgress(
        lesson,
        answers,
        completedVideoIds,
        undefined,
        viewer,
        overrides,
        mergedLessons,
        videoAnswers,
        stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds);
      return p.unlocked && !p.completed;
    });
    if (firstOpen !== -1) return firstOpen;
    const saved = mergedLessons.findIndex((l) => l.id === activeLessonId);
    return Math.max(0, saved);
  }, [mergedLessons, overrides, answers, completedVideoIds, videoAnswers, viewer, activeLessonId, stageIntroOverrides]);

  const initialIdx = frontierIdx;
  const [selectedIdx, setSelectedIdx] = useState(initialIdx);
  const [selectedRewindKey, setSelectedRewindKey] = useState<string | null>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [stagePickerOpen, setStagePickerOpen] = useState(false);
  const [editingStageIntro, setEditingStageIntro] = useState<number | null>(null);
  const [visibleStage, setVisibleStage] = useState(() => mergedLessons[initialIdx]?.stage ?? 1);
  const [activeNodeOffscreen, setActiveNodeOffscreen] = useState(false);
  const [activeNodeDirection, setActiveNodeDirection] = useState<'up' | 'down'>('up');
  const [jumping, setJumping] = useState(false);

  const jumpTimerRef = useRef<number | null>(null);
  const nodeRefs = useRef<Record<string, SVGGElement | null>>({});
  const stageIntroRefs = useRef<Record<number, HTMLDivElement | null>>({});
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

  // Auto-advance learner to the active non-ended stage when their current lesson's stage has ended
  useEffect(() => {
    if (isStaffView) return;
    const currentStage = mergedLessons[selectedIdx]?.stage;
    if (!currentStage || !isLessonStageEnded(currentStage, stageIntroOverrides, mergedLessons)) return;
    const targetStage = getCurrentActiveStage(stageIntroOverrides, mergedLessons);
    const nextIdx = mergedLessons.findIndex((l) => l.stage === targetStage);
    if (nextIdx >= 0 && nextIdx !== selectedIdx) {
      setSelectedIdx(nextIdx);
      const nextLesson = mergedLessons[nextIdx];
      if (nextLesson) setActiveLessonId(nextLesson.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStaffView, stageIntroOverrides, mergedLessons]);

  const stageSummaries = useMemo(() => {
    const frontierStage = mergedLessons[frontierIdx]?.stage ?? 1;
    const byStage = new Map<number, LessonTemplate[]>();
    for (const lesson of mergedLessons) {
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
          const prog = getCurriculumLessonProgress(
            lesson,
            answers,
            completedVideoIds,
            undefined,
            viewer,
            overrides,
            mergedLessons,
            videoAnswers,
            stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds);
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
  }, [answers, completedVideoIds, videoAnswers, viewer, overrides, mergedLessons, frontierIdx, stageIntroOverrides]);

  // Show rounded-square ↑ / ↓ button when frontier lesson/mascot scrolls off-screen
  useEffect(() => {
    const frontierLesson = mergedLessons[frontierIdx];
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
  }, [frontierIdx, items, mergedLessons]);

  // Automatically update sticky Stage Banner as each Stage Intro Card reaches the banner
  useEffect(() => {
    let rafId: number | null = null;
    const stages = Array.from(new Set(mergedLessons.map((l) => l.stage))).sort((a, b) => a - b);
    const updateVisibleStage = () => {
      rafId = null;
      const anchorY = 160;
      let currentStage = stages[0] ?? 1;
      for (const stage of stages) {
        const cardEl = stageIntroRefs.current[stage];
        const fallbackLesson = mergedLessons.find((l) => l.stage === stage);
        const targetEl = cardEl ?? (fallbackLesson ? nodeRefs.current[fallbackLesson.id] : null);
        if (!targetEl) continue;
        const rect = targetEl.getBoundingClientRect();
        if (rect.top <= anchorY) {
          currentStage = stage;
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
  }, [items, mergedLessons]);

  useEffect(() => {
    if (initialIdx > 0) {
      const targetKey = mergedLessons[initialIdx]?.id;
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
    // Leave generous room above the first lesson so the Stage Intro Card (Option B) is clearly visible beneath TopNav + sticky Stage Banner
    const topOffset = isMobile ? 286 : 292;
    const targetY = Math.max(0, window.scrollY + rect.top - topOffset);
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  const selectLessonNode = (idx: number) => {
    const lesson = mergedLessons[idx];
    if (!lesson) return;
    const live = ROADMAP_LESSONS.find((r) => r.id === lesson.id);
    const canEdit = viewer.role === 'admin' || isAssignedModLesson(lesson, viewer);
    const alreadyHere = idx === selectedIdx && popoverOpen;

    if (alreadyHere && !live && canEdit) {
      navigate(`/admin?view=editor&lesson=${lesson.id}`);
      return;
    }

    setSelectedRewindKey(null);
    setSelectedIdx(idx);
    setPopoverOpen((prev) => (idx === selectedIdx ? !prev : true));
    if (live) {
      setActiveLessonId(live.id);
    }
  };

  const openStudy = (lesson: LessonTemplate) => {
    const merged = mergedLessons.find((m) => m.id === lesson.id) ?? lesson;
    const live = ROADMAP_LESSONS.find((r) => r.id === merged.id);
    if (live) {
      const prog = getLessonProgress(live, answers, completedVideoIds, viewer, overrides, videoAnswers);
      if (!prog.unlocked) {
        triggerJump();
        return;
      }
      setActiveLessonId(live.id);
      setActiveChapterId(live.chapterId);
      setActiveVideoId(live.videoId);
      navigate(`/study?lesson=${live.id}&chapter=${live.chapterId}`);
      return;
    }
    const cProg = getCurriculumLessonProgress(
      merged,
      answers,
      completedVideoIds,
      undefined,
      viewer,
      overrides,
      mergedLessons,
      videoAnswers,
      stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds);
    if (!cProg.unlocked) {
      triggerJump();
      return;
    }
    setActiveLessonId(merged.id);
    if (merged.chapterId) setActiveChapterId(merged.chapterId);
    setActiveVideoId(merged.videoId);
    const qs = new URLSearchParams({ lesson: merged.id });
    if (merged.chapterId) qs.set('chapter', merged.chapterId);
    navigate(`/study?${qs.toString()}`);
  };

  const openVideo = (lesson: LessonTemplate) => {
    const merged = mergedLessons.find((m) => m.id === lesson.id) ?? lesson;
    const live = ROADMAP_LESSONS.find((r) => r.id === merged.id);
    if (live) {
      const prog = getLessonProgress(live, answers, completedVideoIds, viewer, overrides, videoAnswers);
      if (!prog.videoUnlocked) {
        openStudy(merged);
        return;
      }
      setActiveLessonId(live.id);
      setActiveChapterId(live.chapterId);
      setActiveVideoId(live.videoId);
      navigate(`/video?lesson=${live.id}&id=${live.videoId}`);
      return;
    }
    const cProg = getCurriculumLessonProgress(
      merged,
      answers,
      completedVideoIds,
      undefined,
      viewer,
      overrides,
      mergedLessons,
      videoAnswers,
      stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds);
    const cVideoUnlocked =
      canBypassLessonLock(merged, viewer) ||
      (cProg.unlocked && cProg.studyTotal > 0 && cProg.studyDone === cProg.studyTotal);
    if (!cVideoUnlocked) {
      openStudy(merged);
      return;
    }
    setActiveLessonId(merged.id);
    if (merged.chapterId) setActiveChapterId(merged.chapterId);
    setActiveVideoId(merged.videoId);
    navigate(`/video?lesson=${merged.id}&id=${merged.videoId}`);
  };

  const completedCount = countCompletedLessons(
    answers,
    completedVideoIds,
    overrides,
    videoAnswers,
    mergedLessons,
  );
  const totalLessons = mergedLessons.length || 1;
  const progressPct = Math.round((completedCount / totalLessons) * 100);
  const selectedLesson = mergedLessons[selectedIdx] ?? mergedLessons[0] ?? CURRICULUM_LESSONS[0];
  const selectedCurriculumProg = getCurriculumLessonProgress(
    selectedLesson,
    answers,
    completedVideoIds,
    undefined,
    viewer,
    overrides,
    mergedLessons,
    videoAnswers,
    stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds);
  const selectedBypassLock = canBypassLessonLock(selectedLesson, viewer);
  const selectedIsModOwner = isAssignedModLesson(selectedLesson, viewer);

  return (
    <div className="min-h-dvh flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          <span
            className="hidden sm:inline-flex font-mono-ref text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap"
            style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-panel)' }}
          >
            {completedCount} / {mergedLessons.length} bài
          </span>
        }
      />

      <main
        onClick={() => {
          setPopoverOpen(false);
          setSelectedRewindKey(null);
        }}
        className="flex-1 w-full max-w-4xl mx-auto px-2 sm:px-6 pt-2 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-24"
      >
        {/* Sticky Duolingo-inspired Stage Banner in BibleAwake warm bronze palette */}
        {(() => {
          const stageLessons = mergedLessons.filter((l) => l.stage === visibleStage);
          const stageTopics = Array.from(new Set(stageLessons.map((l) => l.topic))).join(' · ');
          const stageDone = stageLessons.filter((l) =>
            getCurriculumLessonProgress(
              l,
              answers,
              completedVideoIds,
              undefined,
              viewer,
              overrides,
              mergedLessons,
              videoAnswers,
              stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds).completed,
          ).length;
          return (
            <div
              className="sticky top-12 z-[25] mx-auto max-w-[390px] sm:max-w-[460px] pt-2 pb-2"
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
                  <p className="font-mono-ref text-[11px] font-bold tracking-[0.14em] uppercase opacity-90 inline-flex items-center gap-1.5 flex-wrap">
                    <span>Chặng {visibleStage} · {stageDone}/{stageLessons.length} bài</span>
                    {isLessonStageEnded(visibleStage, stageIntroOverrides, mergedLessons) && (
                      <span className="px-1.5 py-0.5 rounded-full bg-black/25 text-[9.5px] font-semibold tracking-normal normal-case">
                        Đã kết thúc
                      </span>
                    )}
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

              {items.map((item) => {
                const rwSize = isMobile ? 54 : 50;
                const rwHalf = rwSize / 2;

                if (item.kind === 'rewind') {
                  const stageLessons = mergedLessons.filter((l) => l.stage === item.checkpoint.stage);
                  const allStageDone =
                    stageLessons.length > 0 &&
                    stageLessons.every(
                      (l) =>
                        getCurriculumLessonProgress(
                          l,
                          answers,
                          completedVideoIds,
                          undefined,
                          viewer,
                          overrides,
                          mergedLessons,
                          videoAnswers,
                          stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds).completed,
                    );
                  const isUnlocked = isStaffView || allStageDone;
                  const isDone = completedRewindStages.includes(item.checkpoint.stage);

                  return (
                    <g
                      key={item.key}
                      className={isUnlocked ? 'cursor-pointer' : 'cursor-pointer opacity-80'}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPopoverOpen(false);
                        setSelectedRewindKey((prev) => (prev === item.key ? null : item.key));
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
                const prog = getCurriculumLessonProgress(
                  lesson,
                  answers,
                  completedVideoIds,
                  undefined,
                  viewer,
                  overrides,
                  mergedLessons,
                  videoAnswers,
                  stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds);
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
                        } else if (viewer.role === 'admin' || isAssignedModLesson(lesson, viewer)) {
                          navigate(`/admin?view=editor&lesson=${lesson.id}`);
                        } else if (canBypass) {
                          openStudy(lesson);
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
                          const totalSteps = Math.max(1, prog.studyTotal + 1 + prog.videoQTotal);
                          const doneSteps = prog.studyDone + (prog.videoWatched ? 1 : 0) + prog.videoQDone;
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

            {/* Stage Intro Cards rendered as HTML overlays (fixes iOS WebKit foreignObject 1:1 scaling overflow) */}
            {items.map((item, itemIdx) => {
              if (item.kind !== 'lesson') return null;
              const prevItem = itemIdx > 0 ? items[itemIdx - 1] : null;
              const isNewStage =
                item.lessonIdx === 0 ||
                prevItem?.kind === 'rewind' ||
                (prevItem?.kind === 'lesson' && prevItem.lesson.stage !== item.lesson.stage);
              if (!isNewStage) return null;
              const intro = getStageIntro(item.lesson.stage, stageIntroOverrides, mergedLessons);
              const hasContent = Boolean(intro.title || intro.summary || intro.verse);
              if (!hasContent && viewer.role !== 'admin') return null;
              const cardH = hasContent ? (intro.verse ? 124 : 88) : 50;
              const cardY = item.y - layout.activeRadius - cardH - 30;
              return (
                <div
                  key={`intro-${item.lesson.stage}`}
                  ref={(el) => {
                    stageIntroRefs.current[item.lesson.stage] = el;
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute left-1/2 -translate-x-1/2 w-[min(410px,calc(100%-24px))] rounded-2xl px-4 py-3 z-10 ${hasContent ? 'border' : 'border border-dashed'}`}
                  style={{
                    top: `${(cardY / svgHeight) * 100}%`,
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                    boxShadow: hasContent ? '0 3px 0 var(--border-subtle)' : 'none',
                  }}
                >
                  {viewer.role === 'admin' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingStageIntro(item.lesson.stage);
                      }}
                      title={`Chỉnh sửa Card mở đầu Chặng ${item.lesson.stage}`}
                      aria-label={`Chỉnh sửa Card mở đầu Chặng ${item.lesson.stage}`}
                      className="absolute -top-2.5 -right-2 w-8 h-8 rounded-full flex items-center justify-center border cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent)',
                        boxShadow: '0 2px 6px rgba(31,30,26,0.14)',
                      }}
                    >
                      <Pencil size={13} strokeWidth={2.4} />
                    </button>
                  )}
                  {hasContent ? (
                    <>
                      {intro.title && (
                        <p
                          className="font-mono-ref text-[10px] font-bold tracking-[0.14em] uppercase truncate"
                          style={{ color: 'var(--accent)' }}
                        >
                          {intro.title}
                        </p>
                      )}
                      {intro.summary && (
                        <p
                          className={`${intro.title ? 'mt-1.5' : ''} text-[12px] leading-relaxed line-clamp-2`}
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {intro.summary}
                        </p>
                      )}
                      {intro.verse && (
                        <p
                          className={`${intro.title || intro.summary ? 'mt-1' : ''} font-serif-bible text-[11px] italic leading-snug line-clamp-2`}
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {intro.verse}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-[11.5px] italic text-center" style={{ color: 'var(--text-subtle)' }}>
                      Chặng {item.lesson.stage} · bấm bút chì để thêm lời mở đầu
                    </p>
                  )}
                </div>
              );
            })}

            {/* Calmly anchored Bé Lữ Khách standing inside the hollow belly of the S-curve (Duolingo-style) */}
            {(() => {
              const frontierLesson = mergedLessons[frontierIdx] ?? mergedLessons[0];
              const stageIndices = mergedLessons.map((l, idx) =>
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
                overrides,
                mergedLessons,
                videoAnswers,
                stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds);
              const isLocked =
                !canBypassLessonLock(activeNode.lesson, viewer) &&
                (activeNode.lesson.status !== 'ready' || !activeProg.unlocked);
              if (isLocked) return null;
              const isDone = activeProg.completed;
              return (
                <div
                  className="absolute -translate-x-1/2 z-10 pointer-events-none px-3 py-1 rounded-xl text-[10.5px] font-bold tracking-[0.08em] whitespace-nowrap border"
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
              const isUnlocked = selectedCurriculumProg.unlocked;
              const isVideoUnlocked =
                selectedBypassLock ||
                (isUnlocked &&
                  selectedCurriculumProg.studyTotal > 0 &&
                  selectedCurriculumProg.studyDone === selectedCurriculumProg.studyTotal);
              const useAccentPopover = !isStaffView && isUnlocked;
              const popBg = !useAccentPopover
                ? 'var(--bg-card)'
                : isDone
                  ? 'var(--sage)'
                  : 'var(--accent)';
              const popLip = !useAccentPopover
                ? 'var(--border-subtle)'
                : isDone
                  ? 'rgba(54,74,56,0.95)'
                  : 'var(--accent-lip)';
              const popFg = !useAccentPopover ? 'var(--text-primary)' : '#FAF9F6';
              const pointerPct = Math.max(12, Math.min(88, (activeNode.x / layout.svgWidth) * 100));
              const popoverStudyQs = selectedLesson.chapterId
                ? getEffectiveStudyQuestions(selectedLesson.chapterId, selectedLesson.id, overrides)
                : [];
              const popoverVideoQs = getEffectiveVideoQuestions(
                selectedLesson.videoId,
                selectedLesson.id,
                overrides,
              );
              const hasChapterHighlights = Boolean(
                selectedLesson.chapterId &&
                  Object.keys(highlights).some(
                    (k) => highlights[k] && k.startsWith(`${selectedLesson.chapterId}:`),
                  ),
              );
              const hasAnyProgress =
                selectedCurriculumProg.studyDone > 0 ||
                selectedCurriculumProg.videoDone ||
                Boolean(
                  selectedLesson.chapterId &&
                    submittedStudyChapterIds.includes(selectedLesson.chapterId),
                ) ||
                submittedVideoIds.includes(selectedLesson.videoId) ||
                popoverVideoQs.some((q) => Boolean(videoAnswers[q.id])) ||
                hasChapterHighlights;

              return (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="roadmap-popover-in absolute z-[45] left-1/2 -translate-x-1/2 w-[min(320px,calc(100%-16px))] rounded-2xl p-4"
                  style={{
                    top: `${((activeNode.y + radius + 16) / svgHeight) * 100}%`,
                    backgroundColor: popBg,
                    color: popFg,
                    border: !useAccentPopover ? '2px solid var(--border-subtle)' : 'none',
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
                      borderTop: !useAccentPopover ? '2px solid var(--border-subtle)' : 'none',
                      borderLeft: !useAccentPopover ? '2px solid var(--border-subtle)' : 'none',
                    }}
                  />

                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono-ref text-[10.5px] font-semibold uppercase tracking-[0.14em] opacity-85">
                      Bài {selectedLesson.index} ·{' '}
                      {selectedLesson.passageRef
                        ? selectedLesson.principleCode?.trim()
                          ? `${selectedLesson.passageRef} (${selectedLesson.principleCode.trim()})`
                          : selectedLesson.passageRef
                        : selectedLesson.principleCode?.trim()
                          ? `${selectedLesson.book} · ${selectedLesson.principleCode.trim()}`
                          : selectedLesson.book}
                    </p>
                    {!isStaffView && isDone && (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
                      >
                        <Check size={10} strokeWidth={2.6} />
                        Xong
                      </span>
                    )}
                    {auth.isStaff && hasAnyProgress && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (
                            !window.confirm(
                              `Khôi phục toàn bộ tiến độ Bài ${selectedLesson.index} để làm lại từ đầu? (Sẽ xóa câu trả lời Quan sát, trạng thái xem/trả lời Video và highlight của bài này)`,
                            )
                          ) {
                            return;
                          }
                          resetLessonProgress({
                            chapterId: selectedLesson.chapterId,
                            videoId: selectedLesson.videoId,
                            studyQuestionIds: popoverStudyQs.map((q) => q.id),
                            videoQuestionIds: popoverVideoQs.map((q) => q.id),
                            clearHighlights: true,
                          });
                        }}
                        title="Khôi phục toàn bộ tiến độ bài này (làm lại từ đầu)"
                        aria-label="Khôi phục toàn bộ tiến độ bài này"
                        className="w-7 h-7 rounded-full border inline-flex items-center justify-center shrink-0 cursor-pointer hover:opacity-80 active:scale-95 transition"
                        style={{
                          backgroundColor: useAccentPopover
                            ? 'rgba(255,255,255,0.18)'
                            : 'var(--bg-panel)',
                          borderColor: useAccentPopover
                            ? 'rgba(255,255,255,0.28)'
                            : 'var(--border-subtle)',
                          color: useAccentPopover ? '#FAF9F6' : 'var(--text-muted)',
                        }}
                      >
                        <RotateCcw size={13} strokeWidth={2.1} />
                      </button>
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

                  {isStaffView || selectedBypassLock ? (
                    <div className="mt-3 flex flex-col gap-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => openStudy(selectedLesson)}
                          className="inline-flex items-center justify-center gap-1 text-[12px] font-semibold px-2.5 py-2 rounded-xl border cursor-pointer hover:opacity-85"
                          style={{
                            backgroundColor: 'var(--bg-panel)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <BookOpen size={12} />
                          Xem thử bài
                        </button>
                        <button
                          type="button"
                          onClick={() => openVideo(selectedLesson)}
                          className="inline-flex items-center justify-center gap-1 text-[12px] font-semibold px-2.5 py-2 rounded-xl border cursor-pointer hover:opacity-85"
                          style={{
                            backgroundColor: 'var(--bg-panel)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <Play size={12} />
                          Xem thử video
                        </button>
                      </div>
                      {(selectedIsModOwner || viewer.role === 'admin') && (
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
                      )}
                    </div>
                  ) : isUnlocked ? (
                    <>
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium">
                        <button
                          type="button"
                          onClick={() => openStudy(selectedLesson)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full cursor-pointer hover:opacity-85"
                          style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}
                        >
                          <BookOpen size={12} />
                          Đọc KT {selectedCurriculumProg.studyDone}/{selectedCurriculumProg.studyTotal}
                        </button>
                        <button
                          type="button"
                          onClick={() => openVideo(selectedLesson)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full cursor-pointer ${
                            isVideoUnlocked ? 'hover:opacity-85' : 'opacity-65'
                          }`}
                          style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}
                        >
                          {isVideoUnlocked ? <Play size={12} /> : <Lock size={11} />}
                          Video:{' '}
                          {selectedCurriculumProg.videoDone
                            ? 'Xong'
                            : selectedCurriculumProg.videoWatched && selectedCurriculumProg.videoQTotal > 0
                              ? `${selectedCurriculumProg.videoQDone}/${selectedCurriculumProg.videoQTotal} thẻ`
                              : selectedCurriculumProg.videoWatched
                                ? 'Đã xem'
                                : isVideoUnlocked
                                  ? 'Mở'
                                  : 'Khóa'}
                        </button>
                      </div>

                      {(() => {
                        const selectedStageWindow = getStageWindow(
                          selectedLesson.stage,
                          stageIntroOverrides,
                          mergedLessons,
                        );
                        const stageEndLabel = !selectedStageWindow.isEnded
                          ? formatStageEndCountdown(selectedStageWindow.endDate)
                          : null;
                        if (!stageEndLabel) return null;
                        return (
                          <div
                            className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full"
                            style={{
                              backgroundColor: 'rgba(255,255,255,0.14)',
                              color: 'rgba(250,249,246,0.92)',
                            }}
                          >
                            <Clock size={11} />
                            {stageEndLabel}
                          </div>
                        );
                      })()}

                      <button
                        type="button"
                        onClick={() =>
                          selectedCurriculumProg.studyTotal === 0 ||
                          selectedCurriculumProg.studyDone < selectedCurriculumProg.studyTotal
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
                        {selectedCurriculumProg.studyTotal === 0
                          ? 'Xem bài học'
                          : selectedCurriculumProg.studyDone < selectedCurriculumProg.studyTotal
                            ? 'Bắt đầu học'
                            : selectedCurriculumProg.videoDone
                              ? 'Xem lại bài học'
                              : 'Tiếp tục xem video'}
                        <ArrowRight size={14} strokeWidth={2.3} />
                      </button>
                    </>
                  ) : (
                    <p
                      className="mt-2 text-[12px] flex items-center gap-1.5"
                      style={{ color: 'var(--text-muted)' }}
                      title={`Mở khóa ngày ${selectedLesson.unlockDateDisplay}`}
                      aria-label={`Mở khóa ngày ${selectedLesson.unlockDateDisplay}`}
                    >
                      <Lock size={13} aria-hidden="true" style={{ color: 'var(--text-subtle)' }} />
                      <span>{selectedCurriculumProg.label}</span>
                    </p>
                  )}
                </div>
              );
            })()}
            {/* Anchored Speech-Bubble Popover for Rewind Checkpoint diamond */}
            {selectedRewindKey && (() => {
              const rwItem = items.find((it) => it.kind === 'rewind' && it.key === selectedRewindKey);
              if (!rwItem || rwItem.kind !== 'rewind') return null;
              const cp = rwItem.checkpoint;
              const rwOv = rewindOverrides[cp.stage];
              const stageLessons = mergedLessons.filter((l) => l.stage === cp.stage);
              const allStageDone =
                stageLessons.length > 0 &&
                stageLessons.every(
                  (l) =>
                    getCurriculumLessonProgress(
                      l,
                      answers,
                      completedVideoIds,
                      undefined,
                      viewer,
                      overrides,
                      mergedLessons,
                      videoAnswers,
                      stageIntroOverrides, submittedStudyChapterIds, submittedVideoIds).completed,
                );
              const isUnlocked = isStaffView || allStageDone;
              const isDone = completedRewindStages.includes(cp.stage);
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
              const pointerPct = Math.max(12, Math.min(88, (rwItem.x / layout.svgWidth) * 100));
              const rwSize = isMobile ? 54 : 50;

              return (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="roadmap-popover-in absolute z-[45] left-1/2 -translate-x-1/2 w-[min(320px,calc(100%-16px))] rounded-2xl p-4"
                  style={{
                    top: `${((rwItem.y + rwSize * 0.72 + 12) / svgHeight) * 100}%`,
                    backgroundColor: popBg,
                    color: popFg,
                    border: !isUnlocked ? '2px solid var(--border-subtle)' : 'none',
                    boxShadow: `0 5px 0 ${popLip}, 0 16px 34px rgba(0,0,0,0.2)`,
                  }}
                >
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
                      Nhìn lại · Chặng {cp.stage}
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
                    {rwOv?.title || cp.title}
                  </h2>
                  {rwOv?.subtitle && (
                    <p className="mt-1 text-[12px] opacity-85 leading-snug">{rwOv.subtitle}</p>
                  )}

                  {isUnlocked ? (
                    <>
                      <button
                        type="button"
                        onClick={() => navigate(`/rewind?stage=${cp.stage}`)}
                        className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-bold text-[12.5px] tracking-[0.06em] uppercase cursor-pointer active:translate-y-0.5 transition-transform"
                        style={{
                          backgroundColor: '#FAF9F6',
                          color: isDone ? 'var(--sage)' : 'var(--accent)',
                          boxShadow: '0 3px 0 rgba(0,0,0,0.12)',
                        }}
                      >
                        {isStaffView
                          ? 'Xem thử Nhìn lại'
                          : isDone
                            ? 'Xem lại Chặng'
                            : 'Mở Nhìn lại'}
                        <ArrowRight size={14} strokeWidth={2.3} />
                      </button>
                      {viewer.role === 'admin' && (
                        <button
                          type="button"
                          onClick={() => navigate(`/admin?view=stages&editRewind=${cp.stage}`)}
                          className="mt-2 w-full inline-flex items-center justify-center gap-1.5 text-[12px] font-semibold px-3 py-2 rounded-xl border cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'rgba(255,255,255,0.14)',
                            borderColor: 'rgba(255,255,255,0.3)',
                            color: '#FAF9F6',
                          }}
                        >
                          <Sparkles size={13} />
                          Biên soạn Nhìn lại
                          <ArrowRight size={12} />
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                      <Lock size={12} />
                      <span>Hoàn thành {stageLessons.length || 3} bài trong Chặng {cp.stage} để mở khóa</span>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Bottom-right floating 3D dock: Staff Eye preview toggle smoothly pushes up when ↑ / ↓ appears */}
          {(auth.isStaff || activeNodeOffscreen) && (
            <div className="fixed right-4 bottom-[calc(76px+env(safe-area-inset-bottom))] md:right-8 md:bottom-8 z-[39] w-11 h-11 pointer-events-none">
              {auth.isStaff && (
                <div
                  className="absolute bottom-0 right-0 pointer-events-auto transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ transform: activeNodeOffscreen ? 'translateY(-54px)' : 'translateY(0)' }}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      auth.toggleAdminPreviewAsLearner();
                    }}
                    aria-pressed={auth.adminPreviewAsLearner}
                    aria-label={
                      auth.adminPreviewAsLearner
                        ? 'Đang xem như học viên — bấm để quay lại chế độ mở khóa'
                        : 'Bật chế độ xem như học viên'
                    }
                    title={
                      auth.adminPreviewAsLearner
                        ? 'Đang xem như học viên — bấm để quay lại chế độ mở khóa'
                        : 'Bật chế độ xem như học viên (áp dụng khóa bài & ngày mở)'
                    }
                    className="w-11 h-11 rounded-2xl flex items-center justify-center border-2 cursor-pointer hover:opacity-95 active:translate-y-0.5 transition-all"
                    style={
                      auth.adminPreviewAsLearner
                        ? {
                            backgroundColor: '#D97706',
                            borderColor: '#9A5204',
                            color: '#FFFBEB',
                            boxShadow: '0 3px 0 #9A5204, 0 8px 18px rgba(154,82,4,0.28)',
                          }
                        : {
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--accent)',
                            boxShadow: '0 3px 0 var(--border-subtle)',
                          }
                    }
                  >
                    {auth.adminPreviewAsLearner ? (
                      <EyeOff size={19} strokeWidth={2.2} />
                    ) : (
                      <Eye size={19} strokeWidth={2.2} />
                    )}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  scrollNearNode(mergedLessons[frontierIdx]?.id ?? selectedLesson.id);
                }}
                aria-label="Về lại bài đang học"
                aria-hidden={!activeNodeOffscreen}
                tabIndex={activeNodeOffscreen ? 0 : -1}
                title="Về lại bài đang học"
                className={`absolute bottom-0 right-0 w-11 h-11 rounded-2xl flex items-center justify-center border-2 cursor-pointer hover:opacity-90 active:translate-y-0.5 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  activeNodeOffscreen
                    ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto'
                    : 'opacity-0 scale-75 translate-y-3 pointer-events-none'
                }`}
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
            </div>
          )}
        </div>
      </main>

      {/* Inline Stage Intro Card Editor Modal for Admin */}
      {editingStageIntro !== null && viewer.role === 'admin' && (() => {
        const stageLessons = mergedLessons.filter((l) => l.stage === editingStageIntro);
        const defaultTitle = stageLessons[0]?.topic ?? `Chặng ${editingStageIntro}`;
        const defaults = getStageIntro(editingStageIntro, {}, mergedLessons);
        return (
          <StageIntroEditorModal
            stage={editingStageIntro}
            defaultTitle={defaultTitle}
            defaultSummary={defaults.summary}
            defaultVerse={defaults.verse}
            lessonCount={stageLessons.length}
            onClose={() => setEditingStageIntro(null)}
          />
        );
      })()}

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
                className="font-serif-bible text-[17px] font-semibold tracking-tight"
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
                          className="font-serif-bible text-[14.5px] font-semibold leading-snug line-clamp-2"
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
                          className="font-serif-bible text-[16px] font-semibold tracking-tight"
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
