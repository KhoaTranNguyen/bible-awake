import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Clapperboard, Clock, Feather, Lightbulb, Link2, RotateCcw, Sparkles } from 'lucide-react';
import type { BaseQuestion, EndingCard, StudyAnswer } from '../types';
import {
  computeQuestionPoints,
  evaluateQuestion,
  formatPoints,
  isOptionalQuestion,
  scoreSubmission,
} from '../lib/progress';

interface StudyResultsViewProps {
  title?: string;
  refPrefix?: string;
  questions: BaseQuestion[];
  answers: Record<string, StudyAnswer>;
  primaryActionLabel: string;
  primaryActionIcon?: React.ReactNode;
  reflectionNote?: string;
  endingCards?: EndingCard[];
  onFocusQuestion?: (question: BaseQuestion) => void;
  onPrimaryAction: () => void;
  onResetSubmission?: () => void;
  submittedAt?: number;
  scoringKind?: 'study' | 'video';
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
  reflectionNote = 'Câu trả lời đã lưu. Tụi mình sẽ xem và phản hồi sớm.',
  endingCards = [],
  onFocusQuestion,
  onPrimaryAction,
  onResetSubmission,
  submittedAt,
  scoringKind,
}: StudyResultsViewProps) {
  const [viewAll, setViewAll] = useState(false);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);

  const evals = questions.map((q) => evaluateQuestion(q, answers[q.id]));
  const gradedCount = evals.filter((e) => e.status === 'correct' || e.status === 'review').length;
  const correctCount = evals.filter((e) => e.status === 'correct').length;
  const reflectionCount = evals.filter((e) => e.status === 'reflection').length;
  const pointMap = scoringKind ? computeQuestionPoints(questions, scoringKind) : null;
  const score = scoringKind ? scoreSubmission({ kind: scoringKind, questions, answers }) : null;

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

    const isOptional = isOptionalQuestion(q);
    const isSkippedOptional = isOptional && ev.status === 'unanswered';
    const qPoint = pointMap?.[q.id];

    const badgeBg = isSkippedOptional
      ? 'var(--bg-panel)'
      : ev.status === 'correct'
        ? 'var(--sage-soft)'
        : ev.status === 'review'
          ? TERRACOTTA_SOFT
          : 'var(--accent-soft)';
    const badgeColor = isSkippedOptional
      ? 'var(--text-subtle)'
      : ev.status === 'correct'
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
            {qPoint && (
              <span
                className="font-mono-ref text-[10.5px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap"
                style={{
                  backgroundColor: qPoint.isBonus ? 'var(--sage-soft)' : 'var(--bg-panel)',
                  color: qPoint.isBonus ? 'var(--sage)' : 'var(--text-muted)',
                }}
              >
                {qPoint.isBonus
                  ? `+${formatPoints(qPoint.points)}đ thưởng`
                  : `${formatPoints(qPoint.points)}đ`}
              </span>
            )}
          </div>

          <span
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: badgeBg, color: badgeColor }}
          >
            {isSkippedOptional ? (
              'Đã bỏ qua · Không bắt buộc'
            ) : (
              <>
                {ev.status === 'correct' ? (
                  <Check size={11} strokeWidth={2.6} />
                ) : ev.status === 'reflection' ? (
                  <Feather size={11} strokeWidth={2.2} />
                ) : null}
                {ev.label}
              </>
            )}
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
                Chờ phản hồi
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
            <strong style={{ color: 'var(--text-primary)' }}>Ghi chú đọc hiểu: </strong>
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

  if (!activeQuestion) {
    return (
      <div
        className="h-full overflow-y-auto px-6 sm:px-9 md:px-11 py-8 sm:py-10 flex items-center justify-center"
        style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--text-muted)' }}
      >
        <p className="text-sm">Chưa có câu hỏi nào để hiển thị kết quả.</p>
      </div>
    );
  }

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
              {reflectionCount > 0 ? `${reflectionCount} chờ phản hồi` : ''}
            </h2>
            {score && (score.maxPoints > 0 || score.bonusMaxPoints > 0) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-mono-ref font-medium">
                {score.maxPoints > 0 && (
                  <span
                    className="px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    Tự động: {formatPoints(score.autoScore)}/{formatPoints(score.maxPoints)}đ
                  </span>
                )}
                {score.pendingManualPoints > 0 && (
                  <span
                    className="px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-muted)' }}
                  >
                    Chờ chấm tay: {formatPoints(score.pendingManualPoints)}đ
                  </span>
                )}
                {score.bonusMaxPoints > 0 && (
                  <span
                    className="px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: score.bonusEarned > 0 ? 'var(--sage-soft)' : 'var(--bg-card)',
                      color: score.bonusEarned > 0 ? 'var(--sage)' : 'var(--text-subtle)',
                    }}
                  >
                    Thưởng Áp dụng: +{formatPoints(score.bonusEarned)}/{formatPoints(score.bonusMaxPoints)}đ
                  </span>
                )}
              </div>
            )}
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
                        : 'Chờ phản hồi'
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

        {/* Optional After-Credit / Lesson Ending Cards (not scored) */}
        {endingCards.length > 0 && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2.5 text-[10.5px] font-mono-ref font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--text-subtle)' }}>
              <span className="h-px flex-1" style={{ backgroundColor: 'var(--border-subtle)' }} />
              <span className="inline-flex items-center gap-1">
                <Sparkles size={11} />
                Sau giờ học · After-Credit
              </span>
              <span className="h-px flex-1" style={{ backgroundColor: 'var(--border-subtle)' }} />
            </div>

            {endingCards.map((card) => {
              const palette =
                card.kind === 'funfact'
                  ? { badge: 'Fun fact · Bối cảnh gốc', icon: Lightbulb, bg: '#FFFDF5', border: 'rgba(180,83,9,0.28)', badgeBg: '#FEF3C7', badgeColor: '#B45309' }
                  : card.kind === 'crossref'
                    ? { badge: 'Liên kết Kinh Thánh', icon: Link2, bg: 'var(--sage-soft)', border: 'color-mix(in srgb, var(--sage) 30%, transparent)', badgeBg: 'rgba(255,255,255,0.75)', badgeColor: 'var(--sage)' }
                    : { badge: 'Good to know', icon: Clapperboard, bg: '#F6F7FB', border: 'rgba(59,78,118,0.26)', badgeBg: '#ECEFF6', badgeColor: '#3B4E76' };
              const BadgeIcon = palette.icon;

              return (
                <article
                  key={card.id}
                  className="rounded-2xl border-[1.5px] p-4 sm:p-5 space-y-2"
                  style={{
                    backgroundColor: palette.bg,
                    borderColor: palette.border,
                  }}
                >
                  <span
                    className="inline-flex items-center gap-1.5 font-mono-ref text-[10px] font-bold uppercase tracking-[0.08em] px-2.5 py-0.5 rounded-full"
                    style={{ backgroundColor: palette.badgeBg, color: palette.badgeColor }}
                  >
                    <BadgeIcon size={11} strokeWidth={2.2} />
                    {palette.badge}
                  </span>
                  {card.title && (
                    <h4 className="font-serif-bible text-[16.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {card.title}
                    </h4>
                  )}
                  {card.body && (
                    <p className="text-[13px] leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-primary)' }}>
                      {card.body}
                    </p>
                  )}
                  {(card.verseRef || card.verseText) && (
                    <div
                      className="rounded-xl border border-dashed px-3 py-2 text-[12.5px] font-serif-bible italic"
                      style={{
                        backgroundColor: 'rgba(255,255,255,0.72)',
                        borderColor: palette.border,
                        color: 'var(--text-muted)',
                      }}
                    >
                      {card.verseRef && (
                        <span className="font-mono-ref not-italic text-[10.5px] font-semibold mr-1.5" style={{ color: palette.badgeColor }}>
                          {card.verseRef}
                        </span>
                      )}
                      {card.verseText && `“${card.verseText}”`}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Locked submission footer — NO edit button allowed after results (reset available for Staff only) */}
        <div
          className="pt-4 border-t flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[12px]" style={{ color: 'var(--text-subtle)' }}>
              {submittedAt
                ? `Đã nộp bài · ${new Date(submittedAt).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · Chỉ xem lại`
                : 'Đã nộp bài · Chỉ xem lại'}
            </span>
            {onResetSubmission && (
              <button
                type="button"
                onClick={onResetSubmission}
                className="tactile-pill inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--text-muted)' }}
              >
                <RotateCcw size={12.5} strokeWidth={2.1} />
                Làm lại từ đầu
              </button>
            )}
          </div>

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
