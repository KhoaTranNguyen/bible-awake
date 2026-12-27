import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Check, Lock, Play, ArrowRight, Sparkles } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { ROADMAP_LESSONS } from '../data/seedData';
import { useAppStore } from '../store/useAppStore';
import { countCompletedLessons, getLessonProgress } from '../lib/progress';

const NODE_COORDS = [
  { x: 175, y: 92 },
  { x: 305, y: 248 },
  { x: 185, y: 404 },
];

const CURVE_PATH =
  'M 175 92 C 308 134, 344 198, 305 248 C 266 298, 152 336, 185 404';
const REWIND_COORD = { x: 292, y: 540 };
const REWIND_PATH = 'M 185 404 C 216 472, 314 486, 292 540';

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

  const activeIdx = Math.max(
    0,
    ROADMAP_LESSONS.findIndex((l) => l.id === activeLessonId),
  );
  const [walkerPos, setWalkerPos] = useState(() => ({
    x: NODE_COORDS[activeIdx].x - (activeIdx % 2 === 1 ? -54 : 108),
    y: NODE_COORDS[activeIdx].y - 68,
  }));
  const [walking, setWalking] = useState(false);
  const [jumping, setJumping] = useState(false);
  const [bubble, setBubble] = useState(ROADMAP_LESSONS[activeIdx].quip);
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

  const scrollNearNode = (lessonId: string) => {
    const el = nodeRefs.current[lessonId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
  };

  const walkToLesson = (idx: number) => {
    const lesson = ROADMAP_LESSONS[idx];
    const prog = getLessonProgress(lesson, answers, completedVideoIds);
    if (!prog.unlocked) {
      setBubble(`Xong Bài ${lesson.index - 1} trước nha! 🔒`);
      triggerJump();
      return;
    }

    const target = {
      x: NODE_COORDS[idx].x - (idx % 2 === 1 ? -54 : 108),
      y: NODE_COORDS[idx].y - 68,
    };
    const start = { ...posRef.current };
    const dist = Math.hypot(target.x - start.x, target.y - start.y);
    const duration = Math.max(320, Math.min(780, dist * 3.0));

    setActiveLessonId(lesson.id);
    setBubble(lesson.quip);
    scrollNearNode(lesson.id);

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

  const openStudy = (lesson: (typeof ROADMAP_LESSONS)[number]) => {
    const prog = getLessonProgress(lesson, answers, completedVideoIds);
    if (!prog.unlocked) {
      setBubble(`Xong Bài ${lesson.index - 1} trước nha! 🔒`);
      triggerJump();
      return;
    }
    setActiveLessonId(lesson.id);
    setActiveChapterId(lesson.chapterId);
    setActiveVideoId(lesson.videoId);
    navigate(`/study?chapter=${lesson.chapterId}`);
  };

  const openVideo = (lesson: (typeof ROADMAP_LESSONS)[number]) => {
    const prog = getLessonProgress(lesson, answers, completedVideoIds);
    if (!prog.videoUnlocked) {
      openStudy(lesson);
      return;
    }
    setActiveLessonId(lesson.id);
    setActiveChapterId(lesson.chapterId);
    setActiveVideoId(lesson.videoId);
    navigate(`/video?id=${lesson.videoId}`);
  };

  const completedCount = countCompletedLessons(answers, completedVideoIds);
  const rewindUnlocked = completedCount >= ROADMAP_LESSONS.length;
  const activeLesson = ROADMAP_LESSONS[activeIdx];
  const activeProgress = getLessonProgress(activeLesson, answers, completedVideoIds);
  const progressPct = Math.round((completedCount / ROADMAP_LESSONS.length) * 100);

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          <span
            className="font-mono-ref text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap"
            style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-panel)' }}
          >
            {completedCount} / {ROADMAP_LESSONS.length} bài
          </span>
        }
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-52 md:pb-24">
        {/* Centered Header */}
        <header className="text-center mb-8 sm:mb-10">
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
            3 Nguyên Tắc Sống Mới
          </h1>
          <div
            className="w-40 h-[3px] rounded-full mx-auto overflow-hidden"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${progressPct}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>
          <p className="text-[12px] mt-3" style={{ color: 'var(--text-subtle)' }}>
            Mỗi bài gồm: Đọc Kinh Thánh → Câu hỏi → Video · Chạm đúp để vào học
          </p>
        </header>

        {/* S-Curve Roadmap (3 unified lesson nodes) */}
        <div className="relative mx-auto max-w-[680px]">
          <div className="relative mx-auto w-full max-w-[460px]">
            <svg
              viewBox="0 0 480 620"
              className="w-full h-auto block select-none overflow-visible"
              aria-label="Sơ đồ lộ trình 3 bài học mẫu và trạm Rewind"
            >
              <path
                d={CURVE_PATH}
                fill="none"
                stroke="var(--path-line)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="2 9"
              />
              <path
                d={REWIND_PATH}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray="3 8"
                opacity={rewindUnlocked ? 0.75 : 0.3}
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

              {ROADMAP_LESSONS.map((lesson, idx) => {
                const pt = NODE_COORDS[idx];
                const prog = getLessonProgress(lesson, answers, completedVideoIds);
                const isDone = prog.completed;
                const isActive = idx === activeIdx;
                const isLocked = !prog.unlocked;

                const radius = isActive ? 32 : 26;
                const fill = isActive
                  ? 'var(--accent)'
                  : isDone
                    ? 'var(--sage)'
                    : isLocked
                      ? 'var(--bg-panel)'
                      : 'var(--bg-canvas)';
                const stroke = isActive
                  ? 'var(--accent-lip)'
                  : isDone
                    ? 'var(--sage)'
                    : 'var(--path-line)';
                const iconColor = isActive || isDone ? '#FAF9F6' : 'var(--text-subtle)';
                const labelX = idx % 2 === 1 ? pt.x - 52 : pt.x + 52;
                const textAnchor = idx % 2 === 1 ? 'end' : 'start';

                return (
                  <g
                    key={lesson.id}
                    ref={(el) => {
                      nodeRefs.current[lesson.id] = el;
                    }}
                    className={isLocked ? 'cursor-not-allowed opacity-65' : 'cursor-pointer group'}
                    onClick={() => walkToLesson(idx)}
                    onDoubleClick={() => {
                      if (!isLocked) openStudy(lesson);
                    }}
                  >
                    {isActive && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={46}
                        fill="none"
                        stroke="var(--accent)"
                        strokeWidth="1.5"
                        className="halo-ring"
                      />
                    )}
                    <circle cx={pt.x} cy={pt.y + 3} r={radius} fill="rgba(31,30,26,0.06)" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={radius}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isActive ? 2.4 : 1.8}
                      className="transition-transform duration-150"
                    />
                    <foreignObject
                      x={pt.x - 11}
                      y={pt.y - 11}
                      width="22"
                      height="22"
                      style={{ pointerEvents: 'none' }}
                    >
                      <div className="w-full h-full flex items-center justify-center" style={{ color: iconColor }}>
                        {isDone ? (
                          <Check size={17} strokeWidth={2.4} />
                        ) : isLocked ? (
                          <Lock size={15} strokeWidth={2} />
                        ) : (
                          <span className="font-mono-ref text-[13px] font-semibold">
                            {lesson.index}
                          </span>
                        )}
                      </div>
                    </foreignObject>

                    <text
                      x={labelX}
                      y={pt.y - 10}
                      textAnchor={textAnchor}
                      fontSize="15"
                      fontWeight="600"
                      fill="var(--text-primary)"
                    >
                      {lesson.title}
                    </text>
                    <text
                      x={labelX}
                      y={pt.y + 8}
                      textAnchor={textAnchor}
                      fontSize="12.5"
                      fill="var(--text-muted)"
                    >
                      {lesson.subtitle}
                    </text>
                    <text
                      x={labelX}
                      y={pt.y + 24}
                      textAnchor={textAnchor}
                      fontSize="11"
                      fill={isDone ? 'var(--sage)' : 'var(--text-subtle)'}
                    >
                      {isLocked
                        ? `Mở sau Bài ${lesson.index - 1}`
                        : `${prog.studyDone}/${prog.studyTotal} câu · ${prog.videoDone ? 'Đã xem video' : prog.videoUnlocked ? 'Sẵn sàng xem video' : 'Khóa video'}`}
                    </text>
                  </g>
                );
              })}

              {/* Rounded Diamond Rewind Milestone Node after every 3 lessons */}
              <g
                className={rewindUnlocked ? 'cursor-pointer' : 'cursor-not-allowed opacity-65'}
                onClick={() => {
                  if (!rewindUnlocked) {
                    setBubble('Xong cả 3 bài để mở Rewind nha! ✨');
                    triggerJump();
                    return;
                  }
                  navigate('/rewind');
                }}
              >
                {rewindUnlocked && !rewindCompleted && (
                  <circle
                    cx={REWIND_COORD.x}
                    cy={REWIND_COORD.y}
                    r={44}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="1.5"
                    className="halo-ring"
                  />
                )}
                <rect
                  x={REWIND_COORD.x - 24}
                  y={REWIND_COORD.y - 24}
                  width="48"
                  height="48"
                  rx="13"
                  transform={`rotate(45 ${REWIND_COORD.x} ${REWIND_COORD.y})`}
                  fill={
                    rewindCompleted
                      ? 'var(--sage)'
                      : rewindUnlocked
                        ? 'var(--accent)'
                        : 'var(--bg-panel)'
                  }
                  stroke={
                    rewindCompleted
                      ? 'var(--sage)'
                      : rewindUnlocked
                        ? 'var(--accent-lip)'
                        : 'var(--path-line)'
                  }
                  strokeWidth="2.2"
                />
                <foreignObject
                  x={REWIND_COORD.x - 11}
                  y={REWIND_COORD.y - 11}
                  width="22"
                  height="22"
                  style={{ pointerEvents: 'none' }}
                >
                  <div
                    className="w-full h-full flex items-center justify-center"
                    style={{ color: rewindUnlocked || rewindCompleted ? '#FAF9F6' : 'var(--text-subtle)' }}
                  >
                    {rewindCompleted ? (
                      <Check size={16} strokeWidth={2.5} />
                    ) : rewindUnlocked ? (
                      <Sparkles size={16} strokeWidth={2} />
                    ) : (
                      <Lock size={14} strokeWidth={2} />
                    )}
                  </div>
                </foreignObject>
                <text
                  x={REWIND_COORD.x - 52}
                  y={REWIND_COORD.y - 8}
                  textAnchor="end"
                  fontSize="14.5"
                  fontWeight="600"
                  fill="var(--text-primary)"
                >
                  Rewind · Chặng 1
                </text>
                <text
                  x={REWIND_COORD.x - 52}
                  y={REWIND_COORD.y + 10}
                  textAnchor="end"
                  fontSize="12"
                  fill={rewindCompleted ? 'var(--sage)' : 'var(--text-muted)'}
                >
                  {rewindCompleted ? 'Xem lại Câu Neo' : rewindUnlocked ? 'Ba bước đi, một sợi chỉ' : 'Mở sau Bài 3'}
                </text>
              </g>
            </svg>

            {/* Animated SVG Pilgrim Character */}
            <div
              className="absolute pointer-events-auto cursor-pointer select-none"
              style={{
                left: `${(walkerPos.x / 480) * 100}%`,
                top: `${(walkerPos.y / 620) * 100}%`,
                width: '78px',
              }}
              onClick={triggerJump}
              title={`Bấm để chọc ${profile.characterName}!`}
            >
              <div
                className="relative mb-0.5 px-2.5 py-1 rounded-xl text-[11px] font-medium whitespace-nowrap text-center border -translate-x-2"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                {bubble}
              </div>
              <PilgrimAvatar outfit={profile.outfit} size={74} walking={walking} jumping={jumping} />
            </div>
          </div>

          {/* Active unified lesson popover (3-step flow inside 1 node) */}
          <aside
            className="fixed bottom-[64px] inset-x-3 z-30 md:bottom-8 md:left-auto md:right-8 lg:right-14 lg:bottom-12 md:w-[320px] rounded-2xl border p-4 md:p-5 transition-all"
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
                Bài {activeLesson.index} · {activeLesson.subtitle}
              </p>
              {activeProgress.completed && (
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
              {activeLesson.title}
            </h2>

            {/* 3-step checklist inside one node */}
            <div className="space-y-1.5 mb-3.5 text-[12px]">
              <button
                type="button"
                onClick={() => openStudy(activeLesson)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl border cursor-pointer transition-colors hover:opacity-85"
                style={{
                  backgroundColor:
                    activeProgress.studyDone === activeProgress.studyTotal
                      ? 'var(--sage-soft)'
                      : 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen size={13} style={{ color: activeProgress.studyDone === activeProgress.studyTotal ? 'var(--sage)' : 'var(--accent)' }} />
                  Đọc KT &amp; trả lời câu hỏi
                </span>
                <span className="font-mono-ref text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {activeProgress.studyDone}/{activeProgress.studyTotal}
                </span>
              </button>

              <button
                type="button"
                onClick={() => openVideo(activeLesson)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl border transition-colors ${
                  activeProgress.videoUnlocked ? 'cursor-pointer hover:opacity-85' : 'cursor-pointer opacity-60'
                }`}
                style={{
                  backgroundColor: activeProgress.videoDone ? 'var(--sage-soft)' : 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <span className="inline-flex items-center gap-2">
                  {activeProgress.videoUnlocked ? (
                    <Play size={13} style={{ color: activeProgress.videoDone ? 'var(--sage)' : 'var(--accent)' }} />
                  ) : (
                    <Lock size={12} style={{ color: 'var(--text-subtle)' }} />
                  )}
                  Xem video &amp; câu hỏi video
                </span>
                <span className="font-mono-ref text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {activeProgress.videoDone
                    ? '✓ Xong'
                    : activeProgress.videoUnlocked
                      ? 'Mở khóa'
                      : 'Chưa mở'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                activeProgress.studyDone < activeProgress.studyTotal
                  ? openStudy(activeLesson)
                  : openVideo(activeLesson)
              }
              className="tactile-btn w-full inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
            >
              {activeProgress.studyDone < activeProgress.studyTotal
                ? 'Bắt đầu đọc & câu hỏi'
                : activeProgress.videoDone
                  ? 'Xem lại bài học'
                  : 'Tiếp tục xem video'}
              <ArrowRight size={14} strokeWidth={2} />
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
}
