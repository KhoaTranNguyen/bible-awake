import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Feather, Play, RotateCcw } from 'lucide-react';
import type { StudyAnswer, StudyQuestion } from '../types';
import { evaluateQuestion } from '../lib/progress';

interface StudyResultsViewProps {
  book: string;
  questions: StudyQuestion[];
  answers: Record<string, StudyAnswer>;
  onFocusVerses: (verses: number[]) => void;
  onEditAgain: () => void;
  onContinueToVideo: () => void;
}

const TERRACOTTA = '#A65A3A';
const TERRACOTTA_SOFT = '#FBF1EC';

export function StudyResultsView({
  book,
  questions,
  answers,
  onFocusVerses,
  onEditAgain,
  onContinueToVideo,
}: StudyResultsViewProps) {
  const [viewAll, setViewAll] = useState(false);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);

  const evals = questions.map((q) => evaluateQuestion(q, answers[q.id]));
  const gradedCount = evals.filter((e) => e.status === 'correct' || e.status === 'review').length;
  const correctCount = evals.filter((e) => e.status === 'correct').length;
  const reflectionCount = evals.filter((e) => e.status === 'reflection').length;

  // Dynamic stagger reveal capped at ~1.1s total (no sluggish waiting, instant skip on click)
  useEffect(() => {
    if (viewAll || revealedCount >= questions.length) return;
    const stepMs = Math.min(260, Math.max(120, Math.floor(1100 / Math.max(1, questions.length))));
    const timer = window.setTimeout(() => {
      setRevealedCount((c) => c + 1);
    }, stepMs);
    return () => window.clearTimeout(timer);
  }, [revealedCount, questions.length, viewAll]);

  const revealImmediately = () => setRevealedCount(questions.length);

  const selectQuestion = (idx: number) => {
    revealImmediately();
    setReviewIdx(idx);
    onFocusVerses(questions[idx]?.linkedVerses ?? []);
  };

  const renderCardDetail = (q: StudyQuestion, idx: number) => {
    const ans = answers[q.id];
    const ev = evals[idx];

    const badgeBg =
      ev.status === 'correct'
        ? 'var(--sage-soft)'
        : ev.status === 'review'
          ? TERRACOTTA_SOFT
          : 'var(--accent-soft)';
    const badgeColor =
      ev.status === 'correct'
        ? 'var(--sage)'
        : ev.status === 'review'
          ? TERRACOTTA
          : 'var(--accent)';

    return (
      <article
        key={q.id}
        className="rounded-3xl border-[1.5px] p-5 sm:p-6 space-y-3.5"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span
              className="font-mono-ref text-[10.5px] font-medium px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--text-muted)' }}
            >
              {book} {q.refLabel}
            </span>
            <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
              {q.tag}
            </span>
          </div>

          <span
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: badgeBg, color: badgeColor }}
          >
            {ev.status === 'correct' ? (
              <Check size={11} strokeWidth={2.6} />
            ) : ev.status === 'reflection' ? (
              <Feather size={11} strokeWidth={2.2} />
            ) : null}
            {ev.label}
          </span>
        </div>

        <h3
          className="font-serif-bible text-[18px] font-semibold leading-snug"
          style={{ color: 'var(--text-primary)' }}
        >
          {q.prompt}
        </h3>

        {/* Show user's response vs expected reference answer */}
        {(q.kind === 'choice' || q.kind === 'multi') && (
          <div className="space-y-1.5 text-[13px]">
            {(q.options ?? []).map((opt) => {
              const userPicked = (ans?.selectedOptionIds ?? []).includes(opt.id);
              const isExpected = Boolean(opt.isCorrect);
              if (!userPicked && !isExpected) return null;

              const rowBg = isExpected
                ? 'var(--sage-soft)'
                : userPicked
                  ? TERRACOTTA_SOFT
                  : 'var(--bg-panel)';
              const rowColor = isExpected
                ? 'var(--sage)'
                : userPicked
                  ? TERRACOTTA
                  : 'var(--text-muted)';

              return (
                <div
                  key={opt.id}
                  className="px-3 py-2 rounded-xl flex items-start justify-between gap-2"
                  style={{ backgroundColor: rowBg, color: 'var(--text-primary)' }}
                >
                  <span>{opt.label}</span>
                  <span
                    className="font-mono-ref text-[10.5px] shrink-0 whitespace-nowrap font-medium"
                    style={{ color: rowColor }}
                  >
                    {isExpected && userPicked
                      ? 'Bạn chọn · Đúng'
                      : isExpected
                        ? 'Ý văn bản'
                        : 'Bạn chọn'}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {q.kind === 'cloze' && (
          <div className="space-y-2 text-[13.5px]">
            <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--bg-panel)' }}>
              <span className="font-mono-ref text-[10.5px] block mb-1" style={{ color: 'var(--text-subtle)' }}>
                Bạn đã điền
              </span>
              <span style={{ color: 'var(--text-primary)' }}>
                {(ans?.clozeFilled ?? []).filter(Boolean).join(' · ') || '—'}
              </span>
            </div>
            <div className="p-3 rounded-xl" style={{ backgroundColor: 'var(--sage-soft)' }}>
              <span className="font-mono-ref text-[10.5px] block mb-1" style={{ color: 'var(--sage)' }}>
                Từ khóa câu gốc
              </span>
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                {(q.clozeBlanks ?? []).join(' · ')}
              </span>
            </div>
          </div>
        )}

        {q.kind === 'reflection' && (
          <div
            className="p-3.5 rounded-xl border-l-[3px] text-[13.5px] leading-relaxed"
            style={{ backgroundColor: 'var(--bg-quote)', borderColor: 'var(--accent)' }}
          >
            <span className="font-mono-ref text-[10.5px] block mb-1" style={{ color: 'var(--accent)' }}>
              Câu hỏi / Ghi chú bạn vừa viết
            </span>
            <p style={{ color: 'var(--text-primary)' }}>{ans?.text}</p>
          </div>
        )}

        {/* Calm IBS Insight / Note */}
        {q.insight && (
          <p
            className="text-[13px] leading-relaxed pt-2 border-t"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            <strong style={{ color: 'var(--text-primary)' }}>Ghi chú IBS: </strong>
            {q.insight}
          </p>
        )}

        {q.kind === 'reflection' && (
          <p
            className="text-[12.5px] pt-2 border-t"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            Câu hỏi này sẽ được mang sang làm cầu nối ở trang <strong>Video</strong>.
          </p>
        )}
      </article>
    );
  };

  const activeQuestion = questions[reviewIdx] ?? questions[0];

  return (
    <div
      className="h-full overflow-y-auto px-6 sm:px-9 md:px-11 py-8 sm:py-10 flex flex-col"
      style={{ backgroundColor: 'var(--bg-panel)' }}
    >
      <div className="w-full max-w-[490px] mx-auto space-y-5 my-auto">
        {/* Header + Neutral Score + View Toggle (Skip / Xem tất cả) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p
              className="font-mono-ref text-[10.5px] uppercase tracking-[0.14em]"
              style={{ color: 'var(--text-subtle)' }}
            >
              Tổng kết quan sát
            </p>
            <h2
              className="font-serif-bible text-2xl font-semibold mt-0.5"
              style={{ color: 'var(--text-primary)' }}
            >
              {correctCount}/{gradedCount} khớp văn bản
              {reflectionCount > 0 ? ` · ${reflectionCount} suy ngẫm` : ''}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              revealImmediately();
              setViewAll((v) => !v);
            }}
            className="text-[12.5px] font-semibold px-3 py-1.5 rounded-full border cursor-pointer transition-colors hover:opacity-80 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent)',
            }}
          >
            {viewAll ? 'Xem từng câu' : 'Xem tất cả'}
          </button>
        </div>

        {/* Staggered Animated Sequence Dots (Đúng - Đúng - Xem lại - Suy ngẫm) */}
        <div className="flex flex-wrap items-center gap-2">
          {questions.map((q, idx) => {
            const ev = evals[idx];
            const visible = viewAll || idx < revealedCount;
            const isCurrent = !viewAll && idx === reviewIdx;

            const pillBg =
              ev.status === 'correct'
                ? 'var(--sage-soft)'
                : ev.status === 'review'
                  ? TERRACOTTA_SOFT
                  : 'var(--accent-soft)';
            const pillColor =
              ev.status === 'correct'
                ? 'var(--sage)'
                : ev.status === 'review'
                  ? TERRACOTTA
                  : 'var(--accent)';

            return (
              <motion.button
                key={q.id}
                type="button"
                onClick={() => selectQuestion(idx)}
                initial={{ opacity: 0, y: 8, scale: 0.92 }}
                animate={
                  visible
                    ? { opacity: 1, y: 0, scale: isCurrent ? 1.06 : 1 }
                    : { opacity: 0.2, y: 4, scale: 0.95 }
                }
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer"
                style={{
                  backgroundColor: visible ? pillBg : 'var(--bg-card)',
                  borderColor: isCurrent ? pillColor : 'var(--border-subtle)',
                  color: visible ? pillColor : 'var(--text-subtle)',
                }}
              >
                <span className="font-mono-ref text-[11px]">{idx + 1}.</span>
                <span>
                  {visible
                    ? ev.status === 'correct'
                      ? 'Đúng'
                      : ev.status === 'review'
                        ? 'Xem lại'
                        : 'Suy ngẫm'
                    : '…'}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Review Content: Either ALL at once or Step-by-step */}
        {viewAll ? (
          <div className="space-y-4">
            {questions.map((q, idx) => (
              <motion.div
                key={q.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(0.4, idx * 0.08) }}
                onClick={() => onFocusVerses(q.linkedVerses)}
                className="cursor-pointer"
              >
                {renderCardDetail(q, idx)}
              </motion.div>
            ))}
          </div>
        ) : (
          <motion.div
            key={activeQuestion.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            {renderCardDetail(activeQuestion, reviewIdx)}

            <div className="flex items-center justify-between gap-3 mt-4">
              <button
                type="button"
                disabled={reviewIdx === 0}
                onClick={() => selectQuestion(reviewIdx - 1)}
                className="tactile-pill inline-flex items-center gap-1.5 text-[13px] font-medium px-4 py-2 rounded-full cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{ color: 'var(--text-primary)' }}
              >
                <ArrowLeft size={14} strokeWidth={2} />
                Trước
              </button>

              <span className="font-mono-ref text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {reviewIdx + 1} / {questions.length}
              </span>

              <button
                type="button"
                disabled={reviewIdx >= questions.length - 1}
                onClick={() => selectQuestion(reviewIdx + 1)}
                className="tactile-pill inline-flex items-center gap-1.5 text-[13px] font-medium px-4 py-2 rounded-full cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{ color: 'var(--text-primary)' }}
              >
                Tiếp
                <ArrowRight size={14} strokeWidth={2} />
              </button>
            </div>
          </motion.div>
        )}

        {/* Footer Actions */}
        <div
          className="pt-4 border-t flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={onEditAgain}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium cursor-pointer hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
          >
            <RotateCcw size={13} strokeWidth={2} />
            Chỉnh lại câu trả lời
          </button>

          <button
            type="button"
            onClick={onContinueToVideo}
            className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-5 py-2.5 rounded-full cursor-pointer"
          >
            <Play size={13} strokeWidth={2.2} />
            Tiếp: Xem video
          </button>
        </div>
      </div>
    </div>
  );
}
