import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Check, Lock, Play, ArrowRight, Sparkles } from 'lucide-react';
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
import {
  countCompletedLessons,
  DEV_UNLOCK_ALL,
  getCurriculumLessonProgress,
  getLessonProgress,
} from '../lib/progress';

const SVG_WIDTH = 560;
const START_Y = 120;
const STEP_Y = 132;
const CENTER_X = 280;
const AMPLITUDE_X = 76;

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

function resolveCurveSide(x: number, prevSide: 'left' | 'right'): 'left' | 'right' {
  // Hysteresis avoids abrupt label-side flips right at inflection points near CENTER_X.
  const dx = x - CENTER_X;
  if (Math.abs(dx) < 26) return prevSide;
  return dx >= 0 ? 'left' : 'right';
}

function buildEndlessPath(): { items: PathItem[]; curveD: string; svgHeight: number } {
  const items: PathItem[] = [];
  let row = 0;
  let lastSide: 'left' | 'right' = 'left';

  for (let i = 0; i < CURRICULUM_LESSONS.length; i++) {
    const lesson = CURRICULUM_LESSONS[i];
    const wave = Math.sin((row * Math.PI) / 2.6 + 0.35);
    const x = Math.round(CENTER_X + wave * AMPLITUDE_X);
    const y = START_Y + row * STEP_Y;
    const side = resolveCurveSide(x, lastSide);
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
        const rx = Math.round(CENTER_X + rwWave * AMPLITUDE_X);
        const ry = START_Y + row * STEP_Y;
        const rSide = resolveCurveSide(rx, lastSide);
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

  const lastY = items.length > 0 ? items[items.length - 1].y : START_Y;
  return { items, curveD, svgHeight: lastY + 180 };
}

interface DustPuff {
  id: number;
  x: number;
  y: number;
  r: number;
}

export function RoadmapPage() {
  const navigate = useNavigate();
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

  const { items, curveD, svgHeight } = useMemo(() => buildEndlessPath(), []);
  const lessonNodeByIdx = useMemo(() => {
    const map = new Map<number, PathItem>();
    for (const item of items) {
      if (item.kind === 'lesson') map.set(item.lessonIdx, item);
    }
    return map;
  }, [items]);

  const initialIdx = Math.max(
    0,
    CURRICULUM_LESSONS.findIndex((l) => l.id === activeLessonId),
  );
  const [selectedIdx, setSelectedIdx] = useState(initialIdx);

  const getWalkerTarget = (idx: number) => {
    const node = lessonNodeByIdx.get(idx) ?? items[0];
    // Centered SVG coordinates on the opposite side of the node's title label
    return {
      x: node.side === 'left' ? node.x + 84 : node.x - 84,
      y: node.y - 14,
    };
  };

  const [walkerPos, setWalkerPos] = useState(() => getWalkerTarget(initialIdx));
  const [walking, setWalking] = useState(false);
  const [jumping, setJumping] = useState(false);
  const [bubble, setBubble] = useState(() => {
    const live = ROADMAP_LESSONS.find((l) => l.id === CURRICULUM_LESSONS[initialIdx]?.id);
    return live?.quip ?? 'Bắt đầu hành trình nhé! ✨';
  });
  const [dusts, setDusts] = useState<DustPuff[]>([]);

  const posRef = useRef(walkerPos);
  const rafRef = useRef<number | null>(null);
  const jumpTimerRef = useRef<number | null>(null);
  const dustIdRef = useRef(0);
  const nodeRefs = useRef<Record<string, SVGGElement | null>>({});

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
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

  const spawnDust = (x: number, y: number) => {
    const id = ++dustIdRef.current;
    setDusts((prev) => [
      ...prev.slice(-8),
      { id, x: x + (Math.random() * 14 - 7), y: y + 48, r: 4 + Math.random() * 3 },
    ]);
    window.setTimeout(() => {
      setDusts((prev) => prev.filter((d) => d.id !== id));
    }, 650);
  };

  const scrollNearNode = (key: string) => {
    const el = nodeRefs.current[key];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
  };

  const walkToLesson = (idx: number) => {
    const lesson = CURRICULUM_LESSONS[idx];
    if (!lesson) return;
    const prog = getCurriculumLessonProgress(lesson, answers, completedVideoIds);
    const live = ROADMAP_LESSONS.find((r) => r.id === lesson.id);

    setSelectedIdx(idx);
    scrollNearNode(lesson.id);

    if (live) {
      setActiveLessonId(live.id);
      setBubble(live.quip);
    } else if (!prog.dateUnlocked && !DEV_UNLOCK_ALL) {
      setBubble(`Mở ngày ${lesson.unlockDateDisplay} 🔒`);
    } else {
      setBubble(`${lesson.topic} · sắp ra mắt ✨`);
    }

    const target = getWalkerTarget(idx);
    const start = { ...posRef.current };
    const dist = Math.hypot(target.x - start.x, target.y - start.y);
    const duration = Math.max(300, Math.min(820, dist * 1.4));

    if (dist < 10) {
      triggerJump();
      return;
    }

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setWalking(true);
    setJumping(false);
    const t0 = performance.now();
    let lastDust = 0;

    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / duration);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const arc = Math.sin(t * Math.PI) * -18;
      const nx = start.x + (target.x - start.x) * ease;
      const ny = start.y + (target.y - start.y) * ease + arc;
      posRef.current = { x: nx, y: ny };
      setWalkerPos({ x: nx, y: ny });

      if (now - lastDust > 110 && t < 0.9) {
        spawnDust(nx + 40, ny + 18);
        lastDust = now;
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        setWalking(false);
        triggerJump();
      }
    };
    rafRef.current = requestAnimationFrame(frame);
  };

  const openStudy = (lesson: LessonTemplate) => {
    const live = ROADMAP_LESSONS.find((r) => r.id === lesson.id);
    if (!live) {
      setBubble(`Mở ngày ${lesson.unlockDateDisplay} ✨`);
      triggerJump();
      return;
    }
    const prog = getLessonProgress(live, answers, completedVideoIds);
    if (!prog.unlocked) {
      setBubble(prog.label);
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
      setBubble(`Mở ngày ${lesson.unlockDateDisplay} ✨`);
      triggerJump();
      return;
    }
    const prog = getLessonProgress(live, answers, completedVideoIds);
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
    ? getLessonProgress(selectedLive, answers, completedVideoIds)
    : null;
  const selectedCurriculumProg = getCurriculumLessonProgress(
    selectedLesson,
    answers,
    completedVideoIds,
  );

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          <span
            className="font-mono-ref text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap"
            style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-panel)' }}
          >
            {completedCount} / {CURRICULUM_TOTAL_LESSONS} bài
          </span>
        }
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 pb-56 md:pb-24">
        <header className="text-center mb-6 sm:mb-8">
          <p
            className="font-mono-ref text-[11px] tracking-[0.2em] uppercase mb-2"
            style={{ color: 'var(--text-subtle)' }}
          >
            Lộ trình học
          </p>
          <h1
            className="font-serif-bible text-3xl sm:text-4xl font-semibold tracking-tight mb-4"
            style={{ color: 'var(--text-primary)' }}
          >
            Hành Trình Sống Mới
          </h1>
          <div
            className="w-44 h-[3px] rounded-full mx-auto overflow-hidden"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>
          <p className="text-[12px] mt-3" style={{ color: 'var(--text-subtle)' }}>
            Chạm chọn bài · Chạm đúp để vào học · Mỗi 3 bài có 1 chặng Nhìn lại
          </p>
        </header>

        {/* Endless Candy-Crush-style S-Curve Roadmap */}
        <div className="relative mx-auto max-w-[680px]">
          <div className="relative mx-auto w-full max-w-[560px]">
            <svg
              viewBox={`0 0 ${SVG_WIDTH} ${svgHeight}`}
              className="w-full h-auto block select-none overflow-visible"
              aria-label="Sơ đồ lộ trình học Kinh Thánh nối tiếp 78 bài và 26 chặng Nhìn lại"
            >
              <path
                d={curveD}
                fill="none"
                stroke="var(--path-line)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="2 9"
              />

              {dusts.map((d) => (
                <circle
                  key={d.id}
                  cx={d.x}
                  cy={d.y}
                  r={d.r}
                  fill="var(--path-line)"
                  className="dust-puff"
                />
              ))}

              {items.map((item) => {
                const labelX = item.side === 'left' ? item.x - 46 : item.x + 46;
                const textAnchor = item.side === 'left' ? 'end' : 'start';

                if (item.kind === 'rewind') {
                  const isStageOne = item.checkpoint.stage === 1;
                  const isUnlocked =
                    DEV_UNLOCK_ALL || (isStageOne && completedCount >= 3);
                  const isDone = isStageOne && rewindCompleted;

                  return (
                    <g
                      key={item.key}
                      className={isUnlocked ? 'cursor-pointer' : 'cursor-pointer opacity-70'}
                      onClick={() => {
                        if (isStageOne && isUnlocked) {
                          navigate('/rewind');
                        } else if (DEV_UNLOCK_ALL) {
                          setBubble(`Nhìn lại · Chặng ${item.checkpoint.stage} (chưa có dữ liệu)`);
                          triggerJump();
                        } else {
                          setBubble(`Nhìn lại · Chặng ${item.checkpoint.stage} (${item.checkpoint.unlockDateDisplay})`);
                          triggerJump();
                        }
                      }}
                    >
                      {isUnlocked && !isDone && (
                        <circle
                          cx={item.x}
                          cy={item.y}
                          r={38}
                          fill="none"
                          stroke="var(--accent)"
                          strokeWidth="1.4"
                          className="halo-ring"
                        />
                      )}
                      <rect
                        x={item.x - 20}
                        y={item.y - 20}
                        width="40"
                        height="40"
                        rx="11"
                        transform={`rotate(45 ${item.x} ${item.y})`}
                        fill={
                          isDone
                            ? 'var(--sage)'
                            : isUnlocked
                              ? 'var(--accent)'
                              : 'var(--bg-panel)'
                        }
                        stroke={
                          isDone
                            ? 'var(--sage)'
                            : isUnlocked
                              ? 'var(--accent-lip)'
                              : 'var(--path-line)'
                        }
                        strokeWidth="2"
                      />
                      <foreignObject
                        x={item.x - 10}
                        y={item.y - 10}
                        width="20"
                        height="20"
                        style={{ pointerEvents: 'none' }}
                      >
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={{
                            color: isUnlocked || isDone ? '#FAF9F6' : 'var(--text-subtle)',
                          }}
                        >
                          {isDone ? (
                            <Check size={14} strokeWidth={2.5} />
                          ) : isUnlocked ? (
                            <Sparkles size={14} strokeWidth={2} />
                          ) : (
                            <Lock size={12} strokeWidth={2} />
                          )}
                        </div>
                      </foreignObject>
                      <text
                        x={labelX}
                        y={item.y - 4}
                        textAnchor={textAnchor}
                        fontSize="13"
                        fontWeight="600"
                        fill="var(--text-primary)"
                      >
                        {item.checkpoint.title}
                      </text>
                      <text
                        x={labelX}
                        y={item.y + 13}
                        textAnchor={textAnchor}
                        fontSize="11"
                        fill={isDone ? 'var(--sage)' : 'var(--text-subtle)'}
                      >
                        {isDone
                          ? 'Xem lại Câu Neo'
                          : isUnlocked
                            ? 'Ba bước đi, một sợi chỉ'
                            : item.checkpoint.unlockDateDisplay}
                      </text>
                    </g>
                  );
                }

                const { lesson, lessonIdx } = item;
                const prog = getCurriculumLessonProgress(lesson, answers, completedVideoIds);
                const isReady = lesson.status === 'ready';
                const isDone = prog.completed;
                const isActive = lessonIdx === selectedIdx;
                const isLocked = !DEV_UNLOCK_ALL && (!isReady || !prog.unlocked);

                const radius = isActive ? 30 : 24;
                const fill = isActive
                  ? 'var(--accent)'
                  : isDone
                    ? 'var(--sage)'
                    : !isLocked
                      ? 'var(--bg-canvas)'
                      : 'var(--bg-panel)';
                const stroke = isActive
                  ? 'var(--accent-lip)'
                  : isDone
                    ? 'var(--sage)'
                    : isReady
                      ? 'var(--accent)'
                      : !isLocked
                        ? 'var(--border-subtle)'
                        : 'var(--path-line)';
                const iconColor =
                  isActive || isDone ? '#FAF9F6' : isReady ? 'var(--accent)' : 'var(--text-muted)';

                return (
                  <g
                    key={item.key}
                    ref={(el) => {
                      nodeRefs.current[item.key] = el;
                    }}
                    className={isLocked ? 'cursor-pointer opacity-70' : 'cursor-pointer'}
                    onClick={() => walkToLesson(lessonIdx)}
                    onDoubleClick={() => {
                      if (isReady) openStudy(lesson);
                    }}
                  >
                    {isActive && (
                      <circle
                        cx={item.x}
                        cy={item.y}
                        r={42}
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="1.5"
                        className="halo-ring"
                      />
                    )}
                    <circle cx={item.x} cy={item.y + 3} r={radius} fill="rgba(31,30,26,0.06)" />
                    <circle
                      cx={item.x}
                      cy={item.y}
                      r={radius}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isActive ? 2.4 : 1.8}
                    />
                    <foreignObject
                      x={item.x - 11}
                      y={item.y - 11}
                      width="22"
                      height="22"
                      style={{ pointerEvents: 'none' }}
                    >
                      <div
                        className="w-full h-full flex items-center justify-center"
                        style={{ color: iconColor }}
                      >
                        {isDone ? (
                          <Check size={16} strokeWidth={2.5} />
                        ) : isLocked ? (
                          <Lock size={13} strokeWidth={2} />
                        ) : (
                          <span className="font-mono-ref text-[12px] font-semibold">
                            {lesson.index}
                          </span>
                        )}
                      </div>
                    </foreignObject>

                    <foreignObject
                      x={item.side === 'left' ? Math.max(8, item.x - 46 - 208) : item.x + 46}
                      y={item.y - 24}
                      width={item.side === 'left' ? Math.min(208, item.x - 54) : Math.min(208, SVG_WIDTH - (item.x + 54))}
                      height="52"
                      style={{ pointerEvents: 'none' }}
                    >
                      <div
                        className={`w-full h-full flex flex-col justify-center leading-tight ${
                          item.side === 'left' ? 'text-right items-end' : 'text-left items-start'
                        }`}
                      >
                        <div
                          className="text-[13.5px] font-semibold line-clamp-2"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {lesson.topic}
                        </div>
                        <div
                          className="text-[11px] truncate max-w-full mt-0.5"
                          style={{ color: isDone ? 'var(--sage)' : 'var(--text-muted)' }}
                        >
                          {lesson.book}: {lesson.principleCode}
                          {isLocked ? ` · ${lesson.unlockDateDisplay}` : ''}
                        </div>
                      </div>
                    </foreignObject>
                  </g>
                );
              })}
            </svg>

            {/* Animated SVG Pilgrim Character (SVG-scaled, opposite active title, clamped bubble) */}
            {(() => {
              const activeNode = lessonNodeByIdx.get(selectedIdx) ?? items[0];
              const bubbleAlignClass = activeNode.side === 'left' ? 'right-0' : 'left-0';
              return (
                <div
                  className="absolute pointer-events-auto cursor-pointer select-none z-10 -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${(walkerPos.x / SVG_WIDTH) * 100}%`,
                    top: `${(walkerPos.y / svgHeight) * 100}%`,
                    width: `${(72 / SVG_WIDTH) * 100}%`,
                    maxWidth: '74px',
                    minWidth: '48px',
                  }}
                  onClick={triggerJump}
                  title={`Bấm để chọc ${profile.characterName}!`}
                >
                  <div
                    className={`pointer-events-none absolute bottom-full mb-1 ${bubbleAlignClass} w-max max-w-[152px] px-2.5 py-1 rounded-xl text-[10.5px] leading-snug font-medium text-center border whitespace-normal`}
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                      boxShadow: 'var(--shadow-card)',
                    }}
                  >
                    {bubble}
                  </div>
                  <PilgrimAvatar outfit={profile.outfit} size={70} walking={walking} jumping={jumping} className="w-full h-auto" />
                </div>
              );
            })()}
          </div>

          {/* Floating Active Lesson Card */}
          <aside
            className="fixed bottom-[64px] inset-x-3 z-30 md:bottom-8 md:left-auto md:right-8 lg:right-14 lg:bottom-12 md:w-[310px] rounded-2xl border p-4 md:p-5 transition-all"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-popover)',
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <p
                className="font-mono-ref text-[10px] tracking-[0.16em] uppercase"
                style={{ color: 'var(--text-subtle)' }}
              >
                Bài {selectedLesson.index} · {selectedLesson.book}: {selectedLesson.principleCode}
              </p>
              {selectedCurriculumProg.completed && (
                <span
                  className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                >
                  <Check size={11} strokeWidth={2.5} />
                  Xong
                </span>
              )}
            </div>

            <h2
              className="font-serif-bible text-[17px] md:text-lg font-semibold leading-snug mb-2.5"
              style={{ color: 'var(--text-primary)' }}
            >
              {selectedLesson.topic}
            </h2>

            {selectedProg && selectedProg.unlocked ? (
              <>
                <div className="space-y-1.5 mb-3.5 text-[12px]">
                  <button
                    type="button"
                    onClick={() => openStudy(selectedLesson)}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl border cursor-pointer transition-colors hover:opacity-85"
                    style={{
                      backgroundColor:
                        selectedProg.studyDone === selectedProg.studyTotal
                          ? 'var(--sage-soft)'
                          : 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <BookOpen
                        size={13}
                        style={{
                          color:
                            selectedProg.studyDone === selectedProg.studyTotal
                              ? 'var(--sage)'
                              : 'var(--accent)',
                        }}
                      />
                      Đọc KT &amp; trả lời câu hỏi
                    </span>
                    <span className="font-mono-ref text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {selectedProg.studyDone}/{selectedProg.studyTotal}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openVideo(selectedLesson)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer ${
                      selectedProg.videoUnlocked ? 'hover:opacity-85' : 'opacity-60'
                    }`}
                    style={{
                      backgroundColor: selectedProg.videoDone ? 'var(--sage-soft)' : 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      {selectedProg.videoUnlocked ? (
                        <Play
                          size={13}
                          style={{ color: selectedProg.videoDone ? 'var(--sage)' : 'var(--accent)' }}
                        />
                      ) : (
                        <Lock size={12} style={{ color: 'var(--text-subtle)' }} />
                      )}
                      Xem video &amp; suy ngẫm
                    </span>
                    <span className="font-mono-ref text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {selectedProg.videoDone
                        ? '✓ Xong'
                        : selectedProg.videoUnlocked
                          ? 'Mở khóa'
                          : 'Chưa mở'}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    selectedProg.studyDone < selectedProg.studyTotal
                      ? openStudy(selectedLesson)
                      : openVideo(selectedLesson)
                  }
                  className="tactile-btn w-full inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
                >
                  {selectedProg.studyDone < selectedProg.studyTotal
                    ? 'Bắt đầu đọc & câu hỏi'
                    : selectedProg.videoDone
                      ? 'Xem lại bài học'
                      : 'Tiếp tục xem video'}
                  <ArrowRight size={14} strokeWidth={2} />
                </button>
              </>
            ) : (
              <div
                className="rounded-xl border px-3 py-2.5 text-[12.5px] flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                {DEV_UNLOCK_ALL ? (
                  <>
                    <Sparkles size={13} style={{ color: 'var(--accent)' }} />
                    <span>Đang soạn nội dung · lịch {selectedLesson.unlockDateDisplay}</span>
                  </>
                ) : (
                  <>
                    <Lock size={13} style={{ color: 'var(--text-subtle)' }} />
                    <span>{selectedProg ? selectedProg.label : `Mở ngày ${selectedLesson.unlockDateDisplay}`}</span>
                  </>
                )}
              </div>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
