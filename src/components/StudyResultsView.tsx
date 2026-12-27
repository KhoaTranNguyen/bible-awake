import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Clock, Feather } from 'lucide-react';
import type { BaseQuestion, StudyAnswer } from '../types';
import { evaluateQuestion } from '../lib/progress';

interface StudyResultsViewProps {
  title?: string;
  refPrefix?: string;
  questions: BaseQuestion[];
  answers: Record<string, StudyAnswer>;
  primaryActionLabel: string;
  primaryActionIcon?: React.ReactNode;
  reflectionNote?: string;
  onFocusQuestion?: (question: BaseQuestion) => void;
  onPrimaryAction: () => void;
}

const TERRACOTTA = '#A65A3A';
const TERRACOTTA_SOFT = '#FBF1EC';

export function StudyResultsView({
  title = 'Tổng kết quan sát',
  refPrefix,
  questions,
  answers,
  primaryActionLabel,
  primaryActionIcon,
  reflectionNote = 'Câu tự luận sẽ được chấm điểm thủ công bởi nhóm hướng dẫn.',
  onFocusQuestion,
  onPrimaryAction,
}: StudyResultsViewProps) {
  const [viewAll, setViewAll] = useState(false);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);

  const evals = questions.map((q) => evaluateQuestion(q, answers[q.id]));
  const gradedCount = evals.filter((e) => e.status === 'correct' || e.status === 'review').length;
  const correctCount = evals.filter((e) => e.status === 'correct').length;
  const reflectionCount = evals.filter((e) => e.status === 'reflection').length;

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
    const q = questions[idx];
    if (q) onFocusQuestion?.(q);
  };

  const renderCardDetail = (q: BaseQuestion, idx: number) => {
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
              {refPrefix ? `${refPrefix} ${q.refLabel}` : q.refLabel}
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
            className="p-3.5 rounded-xl border-l-[3px] text-[13.5px] leading-relaxed space-y-2"
            style={{ backgroundColor: 'var(--bg-quote)', borderColor: 'var(--accent)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-ref text-[10.5px]" style={{ color: 'var(--accent)' }}>
                Câu trả lời đã nộp
              </span>
              <span
                className="inline-flex items-center gap-1 text-[10.5px] font-medium px-2 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}
              >
                <Clock size={10} />
                Chờ chấm thủ công
              </span>
            </div>
            <p style={{ color: 'var(--text-primary)' }}>{ans?.text}</p>
          </div>
        )}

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
            {reflectionNote}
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p
              className="font-mono-ref text-[10.5px] uppercase tracking-[0.14em]"
              style={{ color: 'var(--text-subtle)' }}
            >
              {title}
            </p>
            <h2
              className="font-serif-bible text-2xl font-semibold mt-0.5"
              style={{ color: 'var(--text-primary)' }}
            >
              {gradedCount > 0 ? `${correctCount}/${gradedCount} khớp ý` : ''}
              {gradedCount > 0 && reflectionCount > 0 ? ' · ' : ''}
              {reflectionCount > 0 ? `${reflectionCount} chờ chấm` : ''}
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

        {/* Staggered Animated Sequence Pills */}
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
                        : 'Chờ chấm'
                    : '…'}
                </span>
              </motion.button>
            );
          })}
        </div>

        {viewAll ? (
          <div className="space-y-4">
            {questions.map((q, idx) => (
              <motion.div
                key={q.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(0.4, idx * 0.08) }}
                onClick={() => onFocusQuestion?.(q)}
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

        {/* Locked submission footer — NO edit button allowed after results */}
        <div
          className="pt-4 border-t flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span className="text-[12px]" style={{ color: 'var(--text-subtle)' }}>
            Câu trả lời đã được lưu cố định
          </span>

          <button
            type="button"
            onClick={onPrimaryAction}
            className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-5 py-2.5 rounded-full cursor-pointer whitespace-nowrap"
          >
            {primaryActionIcon}
            {primaryActionLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
