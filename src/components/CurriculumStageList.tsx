import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Sparkles,
  User,
} from 'lucide-react';
import {
  CURRICULUM_LESSONS,
  REWIND_CHECKPOINTS,
  getCurriculumSummary,
  type CurriculumOwner,
  type LessonTemplate,
} from '../data/curriculumTemplate';
import { ROADMAP_LESSONS } from '../data/seedData';
import { useAppStore } from '../store/useAppStore';
import { DEV_UNLOCK_ALL, getCurriculumLessonProgress } from '../lib/progress';

type FilterMode = 'all' | 'ready' | CurriculumOwner;

const OWNER_STYLES: Record<CurriculumOwner, { bg: string; color: string }> = {
  Quân: { bg: 'var(--bg-panel)', color: 'var(--accent)' },
  Khoa: { bg: 'var(--sage-soft)', color: 'var(--sage)' },
  Giao: { bg: 'var(--bg-panel)', color: 'var(--text-primary)' },
};

export function CurriculumStageList() {
  const navigate = useNavigate();
  const {
    answers,
    completedVideoIds,
    rewindCompleted,
    setActiveLessonId,
    setActiveChapterId,
    setActiveVideoId,
  } = useAppStore();

  const summary = useMemo(() => getCurriculumSummary(), []);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [openStages, setOpenStages] = useState<Record<number, boolean>>({ 1: true, 2: true });
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const toggleStage = (stage: number) => {
    setOpenStages((prev) => ({ ...prev, [stage]: !prev[stage] }));
  };

  const expandAll = () => {
    const next: Record<number, boolean> = {};
    for (const rw of REWIND_CHECKPOINTS) next[rw.stage] = true;
    setOpenStages(next);
  };

  const collapseAll = () => setOpenStages({ 1: true });

  const stages = useMemo(() => {
    return REWIND_CHECKPOINTS.map((checkpoint) => {
      const stageLessons = CURRICULUM_LESSONS.filter((l) => l.stage === checkpoint.stage);
      const visibleLessons = stageLessons.filter((l) => {
        if (filter === 'all') return true;
        if (filter === 'ready') return l.status === 'ready';
        return l.owner === filter;
      });
      return { checkpoint, stageLessons, visibleLessons };
    }).filter((s) => s.visibleLessons.length > 0);
  }, [filter]);

  const handleOpenLesson = (lesson: LessonTemplate) => {
    const prog = getCurriculumLessonProgress(lesson, answers, completedVideoIds);
    if (lesson.status === 'draft' || !lesson.chapterId) {
      showToast(
        `Bài ${lesson.index} (${lesson.topic}) đang do ${lesson.owner} biên soạn · mở khóa ${lesson.unlockDateDisplay}`,
      );
      return;
    }
    if (!prog.unlocked && !DEV_UNLOCK_ALL) {
      showToast(prog.label);
      return;
    }
    const live = ROADMAP_LESSONS.find((r) => r.id === lesson.id);
    if (live) {
      setActiveLessonId(live.id);
      setActiveChapterId(live.chapterId);
      setActiveVideoId(live.videoId);
    }
    navigate(`/study?chapter=${lesson.chapterId}`);
  };

  const filterChips: { id: FilterMode; label: string }[] = [
    { id: 'all', label: `Tất cả (${summary.total})` },
    { id: 'ready', label: `Sẵn sàng (${summary.ready})` },
    { id: 'Quân', label: `Quân (${summary.byOwner.Quân})` },
    { id: 'Khoa', label: `Khoa (${summary.byOwner.Khoa})` },
    { id: 'Giao', label: `Giao (${summary.byOwner.Giao})` },
  ];

  return (
    <section
      className="mt-12 sm:mt-16 pt-8 border-t"
      style={{ borderColor: 'var(--border-subtle)' }}
      aria-label="Lộ trình đầy đủ 78 bài học và 26 mốc Nhìn lại"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <p
            className="font-mono-ref text-[11px] tracking-[0.18em] uppercase mb-1"
            style={{ color: 'var(--text-subtle)' }}
          >
            Toàn bộ lộ trình 2027
          </p>
          <h2
            className="font-serif-bible text-2xl sm:text-[26px] font-semibold leading-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            26 Chặng · 78 Bài &amp; 26 Mốc Nhìn Lại
          </h2>
          <p className="text-[12.5px] mt-1" style={{ color: 'var(--text-muted)' }}>
            04/01/2027 → 23/07/2027 · Mỗi 3 bài liên tiếp có 1 chặng Nhìn lại · Nguồn: @KinhThanhUngDung
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={expandAll}
            className="text-[11.5px] font-medium px-2.5 py-1 rounded-full border cursor-pointer transition-opacity hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            Mở hết
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="text-[11.5px] font-medium px-2.5 py-1 rounded-full border cursor-pointer transition-opacity hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            Thu gọn
          </button>
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-1.5 mb-5">
        {filterChips.map((chip) => {
          const active = filter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className="text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--bg-card)',
                borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                color: active ? '#FAF9F6' : 'var(--text-muted)',
              }}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {toast && (
        <div
          className="mb-4 px-3.5 py-2.5 rounded-xl border text-[12.5px]"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--accent)',
            color: 'var(--text-primary)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          {toast}
        </div>
      )}

      {/* Stage accordions */}
      <div className="space-y-3">
        {stages.map(({ checkpoint, stageLessons, visibleLessons }) => {
          const isOpen = filter !== 'all' || Boolean(openStages[checkpoint.stage]);
          const firstDate = stageLessons[0]?.unlockDateDisplay ?? '';
          const lastDate = stageLessons[stageLessons.length - 1]?.unlockDateDisplay ?? '';
          const readyCount = stageLessons.filter((l) => l.status === 'ready').length;
          const stageDoneCount = stageLessons.filter(
            (l) => getCurriculumLessonProgress(l, answers, completedVideoIds).completed,
          ).length;
          const isRewindReady = checkpoint.stage === 1;
          const isRewindDone = checkpoint.stage === 1 && rewindCompleted;

          return (
            <div
              key={checkpoint.id}
              className="rounded-2xl border overflow-hidden transition-colors"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: isOpen ? 'var(--border-strong, var(--border-subtle))' : 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => toggleStage(checkpoint.stage)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90 transition-opacity"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="font-mono-ref text-[11px] font-semibold uppercase tracking-[0.14em]"
                      style={{ color: 'var(--accent)' }}
                    >
                      Chặng {checkpoint.stage}
                    </span>
                    <span
                      className="text-[11px] inline-flex items-center gap-1"
                      style={{ color: 'var(--text-subtle)' }}
                    >
                      <Calendar size={11} />
                      {firstDate} – {lastDate}
                    </span>
                    {readyCount > 0 && (
                      <span
                        className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
                      >
                        {readyCount}/3 sẵn sàng
                      </span>
                    )}
                  </div>
                  <p
                    className="text-[13px] mt-1 truncate"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {stageLessons.map((l) => l.topic).join(' · ')}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className="font-mono-ref text-[11px]"
                    style={{ color: stageDoneCount === 3 ? 'var(--sage)' : 'var(--text-subtle)' }}
                  >
                    {stageDoneCount}/3
                  </span>
                  {isOpen ? (
                    <ChevronUp size={16} style={{ color: 'var(--text-subtle)' }} />
                  ) : (
                    <ChevronDown size={16} style={{ color: 'var(--text-subtle)' }} />
                  )}
                </div>
              </button>

              {isOpen && (
                <div
                  className="px-4 pb-4 pt-1 border-t space-y-2"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  {visibleLessons.map((lesson) => {
                    const prog = getCurriculumLessonProgress(lesson, answers, completedVideoIds);
                    const ownerStyle = OWNER_STYLES[lesson.owner];
                    const isReady = lesson.status === 'ready';

                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => handleOpenLesson(lesson)}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-colors hover:opacity-90"
                        style={{
                          backgroundColor: prog.completed
                            ? 'var(--sage-soft)'
                            : isReady
                              ? 'var(--bg-canvas)'
                              : 'var(--bg-panel)',
                          borderColor: isReady ? 'var(--accent)' : 'var(--border-subtle)',
                          opacity: isReady || DEV_UNLOCK_ALL ? 1 : 0.72,
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 font-mono-ref text-[11.5px] font-semibold"
                            style={{
                              backgroundColor: prog.completed
                                ? 'var(--sage)'
                                : isReady
                                  ? 'var(--accent)'
                                  : 'var(--bg-card)',
                              color: prog.completed || isReady ? '#FAF9F6' : 'var(--text-subtle)',
                              border:
                                prog.completed || isReady
                                  ? 'none'
                                  : '1px solid var(--border-subtle)',
                            }}
                          >
                            {prog.completed ? (
                              <Check size={14} strokeWidth={2.5} />
                            ) : !isReady && !prog.dateUnlocked ? (
                              <Lock size={12} />
                            ) : (
                              lesson.index
                            )}
                          </span>

                          <div className="min-w-0">
                            <p
                              className="text-[13.5px] font-semibold leading-snug truncate"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {lesson.topic}
                            </p>
                            <p
                              className="text-[11.5px] truncate"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {lesson.passageRef
                                ? `${lesson.passageRef} · ${lesson.principleCode}`
                                : `${lesson.book} · ${lesson.principleCode}`}
                              {lesson.passageRef ? ` · ${lesson.passageRef}` : ''} · {prog.label}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            className="inline-flex items-center gap-1 text-[10.5px] font-medium px-2 py-0.5 rounded-full"
                            style={{ backgroundColor: ownerStyle.bg, color: ownerStyle.color }}
                          >
                            <User size={10} />
                            {lesson.owner}
                          </span>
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

                  {/* Rewind checkpoint after every 3 lessons */}
                  <button
                    type="button"
                    onClick={() => {
                      if (isRewindReady) {
                        navigate('/rewind');
                      } else {
                        showToast(
                          `${checkpoint.title} sẽ mở sau khi hoàn thành Bài ${checkpoint.afterLessonIndex} (${checkpoint.unlockDateDisplay}).`,
                        );
                      }
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl border border-dashed text-left cursor-pointer transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: isRewindDone ? 'var(--sage-soft)' : 'transparent',
                      borderColor: isRewindReady ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                  >
                    <span
                      className="inline-flex items-center gap-2 text-[12.5px] font-medium"
                      style={{ color: isRewindDone ? 'var(--sage)' : 'var(--text-primary)' }}
                    >
                      <span
                        className="w-5 h-5 rounded-md rotate-45 flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: isRewindDone
                            ? 'var(--sage)'
                            : isRewindReady
                              ? 'var(--accent)'
                              : 'var(--bg-panel)',
                          color: isRewindDone || isRewindReady ? '#FAF9F6' : 'var(--text-subtle)',
                        }}
                      >
                        <span className="-rotate-45 flex items-center justify-center">
                          {isRewindDone ? <Check size={11} /> : <Sparkles size={10} />}
                        </span>
                      </span>
                      {checkpoint.title}
                    </span>

                    <span
                      className="font-mono-ref text-[10.5px]"
                      style={{ color: isRewindReady ? 'var(--accent)' : 'var(--text-subtle)' }}
                    >
                      {isRewindDone
                        ? 'Đã xem lại'
                        : isRewindReady
                          ? 'Mở ngay →'
                          : checkpoint.unlockDateDisplay}
                    </span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
