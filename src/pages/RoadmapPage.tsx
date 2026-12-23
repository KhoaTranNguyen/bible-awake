import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Check, Play, Lock, ArrowRight } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { ROADMAP_LESSONS } from '../data/seedData';
import { useAppStore } from '../store/useAppStore';
import { countCompletedLessons, getLessonProgress } from '../lib/progress';

const NODE_COORDS = [
  { x: 200, y: 66 },
  { x: 316, y: 186 },
  { x: 186, y: 318 },
  { x: 306, y: 452 },
  { x: 194, y: 582 },
  { x: 294, y: 702 },
];

const CURVE_PATH =
  'M 200 66 C 312 102, 344 148, 316 186 C 282 232, 162 254, 186 318 C 212 384, 326 392, 306 452 C 286 512, 174 522, 194 582 C 212 634, 308 648, 294 702';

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
    setActiveLessonId,
    setActiveChapterId,
    setActiveVideoId,
  } = useAppStore();

  const activeIdx = Math.max(
    0,
    ROADMAP_LESSONS.findIndex((l) => l.id === activeLessonId),
  );
  const [walkerPos, setWalkerPos] = useState(() => ({
    x: NODE_COORDS[activeIdx].x - 74,
    y: NODE_COORDS[activeIdx].y - 60,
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
    const target = {
      x: NODE_COORDS[idx].x - (idx % 2 === 1 ? -40 : 88),
      y: NODE_COORDS[idx].y - 60,
    };
    const start = { ...posRef.current };
    const dist = Math.hypot(target.x - start.x, target.y - start.y);
    const duration = Math.max(320, Math.min(820, dist * 3.1));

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

  const openLesson = (lesson: (typeof ROADMAP_LESSONS)[number]) => {
    setActiveLessonId(lesson.id);
    if (lesson.chapterId) setActiveChapterId(lesson.chapterId);
    if (lesson.videoId) setActiveVideoId(lesson.videoId);
    navigate(lesson.route);
  };

  const completedCount = countCompletedLessons(answers, completedVideoIds);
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

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-14 pb-48 md:pb-28">
        {/* Centered Header */}
        <header className="text-center mb-10">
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
            Phúc Âm Giăng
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
            Chạm 1 lần để căn giữa · Chạm đúp để vào bài học
          </p>
        </header>

        {/* Responsive S-Curve + Popover */}
        <div className="relative mx-auto max-w-[680px]">
          <div className="relative mx-auto w-full max-w-[460px]">
            <svg
              viewBox="0 0 480 760"
              className="w-full h-auto block select-none overflow-visible"
              aria-label="Sơ đồ lộ trình học Phúc Âm Giăng"
            >
              {/* Soft S-curve path */}
              <path
                d={CURVE_PATH}
                fill="none"
                stroke="var(--path-line)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="2 9"
              />

              {/* Dust puffs behind character */}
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

              {/* Lesson nodes */}
              {ROADMAP_LESSONS.map((lesson, idx) => {
                const pt = NODE_COORDS[idx];
                const prog = getLessonProgress(lesson, answers, completedVideoIds);
                const isDone = prog.completed;
                const isActive = idx === activeIdx;
                const isLocked = idx === ROADMAP_LESSONS.length - 1 && completedCount < 3;

                const radius = isActive ? 29 : 24;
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
                const labelX = pt.x + 38;

                return (
                  <g
                    key={lesson.id}
                    ref={(el) => {
                      nodeRefs.current[lesson.id] = el;
                    }}
                    className="cursor-pointer group"
                    onClick={() => walkToLesson(idx)}
                    onDoubleClick={() => openLesson(lesson)}
                  >
                    {isActive && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={42}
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
                      strokeWidth={isActive ? 2.2 : 1.7}
                      className="transition-transform duration-150"
                    />
                    <foreignObject
                      x={pt.x - 10}
                      y={pt.y - 10}
                      width="20"
                      height="20"
                      style={{ pointerEvents: 'none' }}
                    >
                      <div className="w-full h-full flex items-center justify-center" style={{ color: iconColor }}>
                        {isDone && !isActive ? (
                          <Check size={16} strokeWidth={2.2} />
                        ) : isLocked && !isActive ? (
                          <Lock size={14} strokeWidth={1.8} />
                        ) : lesson.type === 'video' ? (
                          <Play size={15} strokeWidth={2} />
                        ) : (
                          <BookOpen size={16} strokeWidth={1.9} />
                        )}
                      </div>
                    </foreignObject>

                    <text
                      x={labelX}
                      y={pt.y - 3}
                      fontSize="14"
                      fontWeight="600"
                      fill="var(--text-primary)"
                    >
                      {lesson.title}
                    </text>
                    <text x={labelX} y={pt.y + 14} fontSize="12" fill="var(--text-muted)">
                      {lesson.subtitle}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Animated SVG Pilgrim Character floating in sync with SVG coordinates */}
            <div
              className="absolute pointer-events-auto cursor-pointer select-none"
              style={{
                left: `${(walkerPos.x / 480) * 100}%`,
                top: `${(walkerPos.y / 760) * 100}%`,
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

          {/* Active lesson card — compact sticky sheet above mobile bottom nav; floating corner card on desktop */}
          <aside
            className="fixed bottom-[64px] inset-x-3 z-30 md:bottom-8 md:left-auto md:right-8 lg:right-14 lg:bottom-12 md:w-[300px] rounded-2xl border p-3.5 md:p-5 transition-all"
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
                Bài {activeLesson.index} · {activeLesson.type === 'video' ? 'Video' : 'Đọc & Học'}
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

            <div className="flex items-center justify-between gap-3 md:block">
              <div className="min-w-0">
                <h2
                  className="font-serif-bible text-[15px] md:text-lg font-semibold leading-snug truncate md:whitespace-normal md:mb-1.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {activeLesson.title} — <span className="whitespace-nowrap">{activeLesson.subtitle}</span>
                </h2>

                <p className="text-[11.5px] md:text-[12px] md:mb-4 truncate" style={{ color: 'var(--text-muted)' }}>
                  {activeProgress.label}
                </p>
              </div>

              <button
                type="button"
                onClick={() => openLesson(activeLesson)}
                className="tactile-btn shrink-0 md:w-full inline-flex items-center justify-center gap-1.5 text-[12.5px] md:text-[13px] font-semibold px-3.5 md:px-4 py-2 md:py-2.5 rounded-full cursor-pointer whitespace-nowrap"
              >
                {activeLesson.type === 'video' ? 'Xem' : activeProgress.completed ? 'Xem lại' : 'Học tiếp'}
                <ArrowRight size={14} strokeWidth={2} />
              </button>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
