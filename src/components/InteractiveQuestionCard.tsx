import { useEffect, useState } from 'react';
import { BookOpen, Check, Clock, Lightbulb, RotateCcw, X } from 'lucide-react';
import type { BaseQuestion, StudyAnswer, VerseCitation } from '../types';
import { formatCitationLabel } from '../lib/bibleRef';
import { evaluateQuestion, isOptionalQuestion, isQuestionAnswered } from '../lib/progress';

const TERRACOTTA = '#A65A3A';
const TERRACOTTA_SOFT = '#FBF1EC';

interface InteractiveQuestionCardProps {
  question: BaseQuestion;
  answer: StudyAnswer | undefined;
  refPrefix?: string;
  savedState: 'saved' | 'saving';
  /** 'deferred' hides correctness & auto-insight until the summary screen (/study); 'instant' reveals inline. */
  feedbackMode?: 'deferred' | 'instant';
  readOnly?: boolean;
  pointsLabel?: string;
  bridgeNote?: {
    promptLabel: string;
    text: string;
    citations?: VerseCitation[];
  };
  mentionHint?: {
    label: string;
    excerpt: string;
    onAccept: () => void;
  } | null;
  mentionGuide?: string;
  onTextChange?: (nextText: string, cursorIndex: number) => void;
  onOptionsChange?: (nextOptionIds: string[]) => void;
  onClozeChange?: (nextFilled: (string | null)[]) => void;
  onRemoveCitation?: (citationId: string) => void;
  onSeekTimestamp?: (sec: number) => void;
  biblePassage?: { title: string; verses: { verse: number; vi: string }[] } | null;
  biblePassageLoading?: boolean;
  onRequestBiblePassage?: () => void;
}

export function InteractiveQuestionCard({
  question,
  answer,
  refPrefix,
  savedState,
  feedbackMode = 'deferred',
  readOnly = false,
  pointsLabel,
  bridgeNote,
  mentionHint,
  mentionGuide,
  onTextChange,
  onOptionsChange,
  onClozeChange,
  onRemoveCitation,
  onSeekTimestamp,
  biblePassage,
  biblePassageLoading = false,
  onRequestBiblePassage,
}: InteractiveQuestionCardProps) {
  const [hintOpen, setHintOpen] = useState(false);
  const [bibleDrawerOpen, setBibleDrawerOpen] = useState(false);

  // Reset transient toggles whenever user switches cards
  useEffect(() => {
    setHintOpen(false);
    setBibleDrawerOpen(false);
  }, [question.id]);

  const answered = isQuestionAnswered(question, answer);
  const evaluation = readOnly ? evaluateQuestion(question, answer) : null;
  const isInstant = feedbackMode === 'instant' || readOnly;
  const selectedIds = answer?.selectedOptionIds ?? [];
  const blanksCount = question.clozeBlanks?.length ?? 0;
  const clozeFilled = answer?.clozeFilled ?? Array.from({ length: blanksCount }, () => null);
  const clozeComplete = blanksCount > 0 && clozeFilled.slice(0, blanksCount).every((v) => Boolean(v));
  const clozeMatches =
    clozeComplete &&
    (question.clozeBlanks ?? []).every((expected, idx) => clozeFilled[idx] === expected);

  const toggleOption = (id: string) => {
    if (readOnly || !onOptionsChange) return;
    if (question.kind === 'choice') {
      onOptionsChange([id]);
    } else {
      const next = selectedIds.includes(id)
        ? selectedIds.filter((x) => x !== id)
        : [...selectedIds, id];
      onOptionsChange(next);
    }
  };

  const tapChip = (word: string) => {
    if (readOnly || !onClozeChange) return;
    const next = Array.from({ length: blanksCount }, (_, i) => clozeFilled[i] ?? null);
    const neededCount = (question.clozeBlanks ?? []).filter((w) => w === word).length;
    const filledCount = next.filter((w) => w === word).length;
    const emptyIdx = next.findIndex((v) => !v);
    if (filledCount < Math.max(1, neededCount) && emptyIdx !== -1) {
      next[emptyIdx] = word;
      onClozeChange(next);
      return;
    }
    const existingIdx = next.indexOf(word);
    if (existingIdx !== -1) {
      next[existingIdx] = null;
      onClozeChange(next);
    }
  };

  const clearBlank = (blankIdx: number) => {
    if (readOnly || !onClozeChange) return;
    const next = Array.from({ length: blanksCount }, (_, i) => clozeFilled[i] ?? null);
    next[blankIdx] = null;
    onClozeChange(next);
  };

  const resetCloze = () => {
    if (readOnly || !onClozeChange) return;
    onClozeChange(Array.from({ length: blanksCount }, () => null));
  };

  const renderClozeSentence = () => {
    const template = question.clozeTemplate ?? '';
    const parts = template.split(/(\{\{\d+\}\})/g);
    return (
      <p
        className="font-serif-bible text-[17.5px] sm:text-[18.5px] leading-[1.9] p-4 rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {parts.map((part, i) => {
          const match = /^\{\{(\d+)\}\}$/.exec(part);
          if (!match) return <span key={i}>{part}</span>;
          const idx = Number(match[1]);
          const filledWord = clozeFilled[idx];
          const isExact = filledWord && filledWord === question.clozeBlanks?.[idx];
          const showClozeResult = isInstant && clozeComplete && Boolean(filledWord);

          return (
            <button
              key={i}
              type="button"
              disabled={readOnly}
              onClick={() => clearBlank(idx)}
              title={readOnly ? undefined : filledWord ? 'Chạm để gỡ từ này' : 'Chạm từ bên dưới để điền'}
              className={`inline-flex items-center justify-center min-w-[78px] px-2.5 py-0.5 mx-1 rounded-lg border border-b-2 text-[16px] font-ui font-semibold align-baseline transition-all ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
              style={{
                backgroundColor: filledWord
                  ? showClozeResult && isExact
                    ? 'var(--sage-soft)'
                    : 'var(--accent-soft)'
                  : 'var(--bg-card)',
                borderColor: filledWord
                  ? showClozeResult && isExact
                    ? 'var(--sage)'
                    : 'var(--accent)'
                  : 'var(--border-subtle)',
                color: filledWord
                  ? showClozeResult && isExact
                    ? 'var(--sage)'
                    : 'var(--accent)'
                  : 'var(--text-subtle)',
              }}
            >
              {filledWord ?? '______'}
            </button>
          );
        })}
      </p>
    );
  };

  return (
    <article
      key={question.id}
      className="relative rounded-3xl border-[1.5px] p-6 sm:p-7 space-y-4 transition-all"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-subtle)',
        boxShadow: '0 4px 0 var(--border-subtle), 0 14px 32px rgba(31,30,26,0.05)',
      }}
    >
      {/* Top Row: Ref + IBS Tag + Hint Toggle Button + Completion Dot */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span
            className="font-mono-ref text-[10.5px] font-medium px-2.5 py-1 rounded-full whitespace-nowrap"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            {refPrefix ? `${refPrefix} ${question.refLabel}` : question.refLabel}
          </span>
          <span
            className="text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap border"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
          >
            {question.tag}
          </span>
          {pointsLabel && (
            <span
              className="font-mono-ref text-[10.5px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap"
              style={{
                backgroundColor: isOptionalQuestion(question)
                  ? 'var(--sage-soft)'
                  : 'var(--bg-panel)',
                color: isOptionalQuestion(question) ? 'var(--sage)' : 'var(--text-muted)',
              }}
            >
              {pointsLabel}
            </span>
          )}
          {isOptionalQuestion(question) && (
            <span
              className="text-[10.5px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap border"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-subtle)' }}
            >
              Không bắt buộc
            </span>
          )}
        </div>

        {readOnly && evaluation ? (
          <span
            className="inline-flex items-center gap-1 shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap"
            style={{
              backgroundColor:
                evaluation.status === 'correct'
                  ? 'var(--sage-soft)'
                  : evaluation.status === 'review'
                    ? TERRACOTTA_SOFT
                    : 'var(--accent-soft)',
              color:
                evaluation.status === 'correct'
                  ? 'var(--sage)'
                  : evaluation.status === 'review'
                    ? TERRACOTTA
                    : 'var(--accent)',
            }}
          >
            {evaluation.status === 'correct' ? (
              <Check size={11} strokeWidth={2.5} />
            ) : evaluation.status === 'reflection' ? (
              <Clock size={10} strokeWidth={2.2} />
            ) : null}
            {evaluation.status === 'reflection' ? 'Chờ phản hồi' : evaluation.label}
          </span>
        ) : (
          <span
            className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center border transition-colors"
            style={{
              backgroundColor: answered ? 'var(--accent-soft)' : 'transparent',
              borderColor: answered ? 'var(--accent)' : 'var(--border-subtle)',
              color: answered ? 'var(--accent)' : 'var(--text-subtle)',
            }}
            title={answered ? 'Đã chọn' : 'Chưa trả lời'}
          >
            <Check size={13} strokeWidth={2.5} />
          </span>
        )}
      </div>

      {/* Bridge Box on /video connecting back to Observation question from /study */}
      {bridgeNote && (bridgeNote.text.trim() || (bridgeNote.citations?.length ?? 0) > 0) && (
        <div
          className="rounded-xl border-l-[3px] px-3.5 py-2.5 space-y-1"
          style={{ backgroundColor: 'var(--bg-quote)', borderColor: 'var(--accent)' }}
        >
          <p
            className="font-mono-ref text-[10px] uppercase tracking-[0.12em]"
            style={{ color: 'var(--accent)' }}
          >
            {bridgeNote.promptLabel}
          </p>
          {bridgeNote.citations?.slice(0, 1).map((c) => (
            <p
              key={c.id}
              className="font-serif-bible italic text-[12.5px]"
              style={{ color: 'var(--text-muted)' }}
            >
              “{c.text}” — {formatCitationLabel(c.book, c.chapter, c.verse)}
            </p>
          ))}
          {bridgeNote.text.trim() && (
            <p className="text-[12.5px] leading-relaxed line-clamp-2" style={{ color: 'var(--text-primary)' }}>
              {bridgeNote.text}
            </p>
          )}
        </div>
      )}

      {/* Berean Critical-Thinking Controls: Timestamp jump + Bible cross-check drawer + Sermon quote */}
      {(question.timestampSec !== undefined && onSeekTimestamp) ||
      question.verseRef ||
      onRequestBiblePassage ? (
        <div className="flex flex-wrap items-center gap-2">
          {question.timestampSec !== undefined && onSeekTimestamp && (
            <button
              type="button"
              onClick={() => onSeekTimestamp(question.timestampSec!)}
              className="inline-flex items-center gap-1.5 font-mono-ref text-[11px] font-semibold px-2.5 py-1 rounded-full border cursor-pointer transition-opacity hover:opacity-85"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'color-mix(in srgb, var(--accent) 35%, transparent)',
                color: 'var(--accent)',
              }}
            >
              <Clock size={12} />
              {`${Math.floor(question.timestampSec / 60)}:${String(Math.floor(question.timestampSec % 60)).padStart(2, '0')}`} · Tua tới đoạn giảng
            </button>
          )}
          {(question.verseRef || onRequestBiblePassage) && (
            <button
              type="button"
              onClick={() => {
                const next = !bibleDrawerOpen;
                setBibleDrawerOpen(next);
                if (next && !biblePassage && onRequestBiblePassage) {
                  onRequestBiblePassage();
                }
              }}
              className="inline-flex items-center gap-1.5 font-mono-ref text-[11px] font-semibold px-2.5 py-1 rounded-full border cursor-pointer transition-opacity hover:opacity-85"
              style={{
                backgroundColor: 'var(--sage-soft)',
                borderColor: 'color-mix(in srgb, var(--sage) 35%, transparent)',
                color: 'var(--sage)',
              }}
            >
              <BookOpen size={12} />
              Đối chiếu {question.verseRef || 'Kinh Thánh'}
            </button>
          )}
        </div>
      ) : null}

      {bibleDrawerOpen && (
        <div
          className="rounded-2xl border p-3.5 space-y-2 max-h-[210px] overflow-y-auto"
          style={{
            backgroundColor: 'var(--sage-soft)',
            borderColor: 'color-mix(in srgb, var(--sage) 30%, transparent)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="font-mono-ref text-[10.5px] font-semibold uppercase tracking-[0.1em]"
              style={{ color: 'var(--sage)' }}
            >
              {question.verseRef || biblePassage?.title || 'Phân đoạn Kinh Thánh'}
            </span>
            <button
              type="button"
              onClick={() => setBibleDrawerOpen(false)}
              className="text-[11px] font-medium cursor-pointer hover:opacity-75"
              style={{ color: 'var(--sage)' }}
            >
              Đóng ✕
            </button>
          </div>
          {biblePassageLoading ? (
            <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
              Đang tải phân đoạn Kinh Thánh...
            </p>
          ) : biblePassage && biblePassage.verses.length > 0 ? (
            <div className="space-y-1.5 font-serif-bible text-[13px] leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {biblePassage.verses.slice(0, 12).map((v) => (
                <p key={v.verse}>
                  <sup className="font-mono-ref text-[10px] mr-1" style={{ color: 'var(--sage)' }}>
                    {v.verse}
                  </sup>
                  {v.vi}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
              Chưa tải được văn bản Kinh Thánh cho bài này.
            </p>
          )}
        </div>
      )}

      {question.sermonQuote && (
        <blockquote
          className="rounded-r-xl border-l-[3px] px-3.5 py-2.5 text-[13px] leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-quote)',
            borderColor: 'var(--accent)',
            color: 'var(--text-primary)',
          }}
        >
          <span
            className="block font-mono-ref text-[10px] font-semibold uppercase tracking-[0.12em] mb-1"
            style={{ color: 'var(--accent)' }}
          >
            Ý Mục sư chia sẻ trong video
          </span>
          “{question.sermonQuote}”
        </blockquote>
      )}

      {/* Question Prompt */}
      <h2
        className="font-serif-bible text-[19.5px] sm:text-[21px] leading-[1.45] font-semibold"
        style={{ color: 'var(--text-primary)' }}
      >
        {question.prompt}
      </h2>

      {/* Kind 1 & 2: Choice / Multi-Select */}
      {(question.kind === 'choice' || question.kind === 'multi') && (
        <div className="space-y-2.5">
          {question.kind === 'multi' && (
            <p className="text-[11.5px]" style={{ color: 'var(--text-subtle)' }}>
              Chọn tất cả các ý bạn nhận thấy trong đoạn Kinh Thánh
            </p>
          )}
          <div className="space-y-2">
            {(question.options ?? []).map((opt) => {
              const selected = selectedIds.includes(opt.id);
              const isExpected = Boolean(opt.isCorrect);
              const revealReadOnly = readOnly && (selected || isExpected);
              const showTone = revealReadOnly || (isInstant && answered && selected);
              const tone = isExpected ? 'var(--sage)' : TERRACOTTA;
              const toneSoft = isExpected ? 'var(--sage-soft)' : TERRACOTTA_SOFT;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleOption(opt.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-2xl border-[1.5px] flex items-start justify-between gap-3 transition-all ${
                    readOnly ? 'cursor-default' : 'cursor-pointer'
                  }`}
                  style={{
                    backgroundColor: showTone ? toneSoft : selected ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                    borderColor: showTone ? tone : selected ? 'var(--accent)' : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 w-4 h-4 shrink-0 border flex items-center justify-center transition-colors ${
                        question.kind === 'choice' ? 'rounded-full' : 'rounded-[5px]'
                      }`}
                      style={{
                        borderColor: selected
                          ? showTone
                            ? tone
                            : 'var(--accent)'
                          : revealReadOnly
                            ? 'var(--sage)'
                            : 'var(--border-subtle)',
                        backgroundColor: selected
                          ? showTone
                            ? tone
                            : 'var(--accent)'
                          : 'transparent',
                        color: '#FAF9F6',
                      }}
                    >
                      {selected && <Check size={10} strokeWidth={3} />}
                    </span>
                    <span className="text-[13.5px] leading-relaxed">{opt.label}</span>
                  </span>

                  {readOnly && (selected || isExpected) && (
                    <span
                      className="font-mono-ref text-[10px] shrink-0 whitespace-nowrap font-medium pt-0.5"
                      style={{ color: isExpected ? 'var(--sage)' : TERRACOTTA }}
                    >
                      {selected && isExpected
                        ? 'Bạn chọn · Đúng'
                        : isExpected
                          ? 'Đáp án đúng'
                          : 'Bạn chọn'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Kind 3: Tap-to-fill Cloze */}
      {question.kind === 'cloze' && (
        <div className="space-y-3">
          {renderClozeSentence()}

          {readOnly && !clozeMatches && (
            <div
              className="px-3.5 py-2.5 rounded-xl border text-[13px]"
              style={{
                backgroundColor: 'var(--sage-soft)',
                borderColor: 'var(--sage)',
                color: 'var(--text-primary)',
              }}
            >
              <span className="font-semibold mr-1.5" style={{ color: 'var(--sage)' }}>
                Đáp án câu gốc:
              </span>
              {(question.clozeBlanks ?? []).join(' · ')}
            </div>
          )}

          {!readOnly && (
            <div className="flex flex-wrap items-center gap-2">
              {(question.clozeBank ?? []).map((word) => {
                const used = clozeFilled.includes(word);
                return (
                  <button
                    key={word}
                    type="button"
                    onClick={() => tapChip(word)}
                    className="tactile-pill px-3.5 py-1.5 rounded-full text-[13px] font-semibold cursor-pointer transition-all"
                    style={{
                      opacity: used ? 0.35 : 1,
                      color: 'var(--text-primary)',
                    }}
                  >
                    {word}
                  </button>
                );
              })}
              {clozeFilled.some(Boolean) && (
                <button
                  type="button"
                  onClick={resetCloze}
                  className="inline-flex items-center gap-1 text-[11.5px] px-2 py-1 rounded-full cursor-pointer hover:opacity-75"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <RotateCcw size={11} />
                  Đặt lại
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* In readOnly review, show IBS note inline directly; while answering, keep behind on-demand toggle */}
      {question.insight && (
        readOnly ? (
          <div
            className="rounded-2xl border p-3.5 flex items-start gap-2.5 text-[13px] leading-relaxed"
            style={{
              backgroundColor: 'var(--bg-quote)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Lightbulb size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
            <div>
              <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                Ghi chú đọc hiểu:{' '}
              </span>
              <span style={{ color: 'var(--text-muted)' }}>{question.insight}</span>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setHintOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer transition-colors hover:opacity-85"
              style={{
                backgroundColor: hintOpen ? 'var(--bg-quote)' : 'transparent',
                borderColor: 'var(--border-subtle)',
                color: hintOpen ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              <Lightbulb size={13} strokeWidth={1.9} />
              {hintOpen ? 'Ẩn gợi ý' : 'Xem gợi ý'}
            </button>

            {hintOpen && (
              <div
                className="rounded-2xl border p-3.5 text-[13px] leading-relaxed"
                style={{
                  backgroundColor:
                    isInstant && question.kind === 'cloze' && clozeMatches
                      ? 'var(--sage-soft)'
                      : 'var(--bg-quote)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <p className="text-[11px] font-medium mb-1" style={{ color: 'var(--text-subtle)' }}>
                  Thử để ý từ khóa trong đoạn nhé:
                </p>
                <p>{question.insight}</p>
              </div>
            )}
          </div>
        )
      )}

      {/* Embedded Citations (for reflection) */}
      {question.kind === 'reflection' && answer && answer.citations.length > 0 && (
        <div className="space-y-2">
          {answer.citations.map((cite) => (
            <div
              key={cite.id}
              className="relative pl-3.5 pr-7 py-2.5 rounded-xl border-l-[3px]"
              style={{
                backgroundColor: 'var(--bg-quote)',
                borderColor: 'var(--accent)',
              }}
            >
              <div className="font-mono-ref text-[11px] mb-0.5" style={{ color: 'var(--accent)' }}>
                {formatCitationLabel(cite.book, cite.chapter, cite.verse)}
              </div>
              <p className="font-serif-bible italic text-[13.5px] leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                “{cite.text}”
              </p>
              {onRemoveCitation && !readOnly && (
                <button
                  type="button"
                  onClick={() => onRemoveCitation(cite.id)}
                  aria-label="Xóa trích dẫn"
                  className="absolute top-2 right-2 p-1 rounded opacity-45 hover:opacity-100 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X size={13} strokeWidth={1.8} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Kind 4: Micro-reflection Input */}
      {question.kind === 'reflection' && (
        <div
          className="rounded-2xl border p-3.5 space-y-2"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <textarea
            value={answer?.text ?? ''}
            readOnly={readOnly}
            onChange={(e) => {
              if (readOnly) return;
              onTextChange?.(e.target.value, e.target.selectionStart ?? e.target.value.length);
            }}
            rows={3}
            placeholder={question.placeholder ?? 'Viết suy ngẫm ngắn (1–3 câu)...'}
            className="w-full resize-none bg-transparent outline-none text-[14.5px] leading-[1.68] placeholder:italic"
            style={{ color: 'var(--text-primary)' }}
          />

          {!readOnly && mentionHint && (
            <button
              type="button"
              onClick={mentionHint.onAccept}
              className="w-full text-left px-3 py-2 rounded-xl border text-[12px] cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--accent)',
                color: 'var(--text-primary)',
              }}
            >
              <span className="font-mono-ref font-medium mr-1.5" style={{ color: 'var(--accent)' }}>
                + {mentionHint.label}
              </span>
              <span className="font-serif-bible italic" style={{ color: 'var(--text-muted)' }}>
                {mentionHint.excerpt}
              </span>
            </button>
          )}

          <div
            className="flex items-center justify-between gap-2 pt-1.5 border-t text-[11.5px]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-subtle)' }}
          >
            <span>{readOnly ? 'Tụi mình sẽ xem và phản hồi sớm' : (mentionGuide ?? '1–3 câu là đủ')}</span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: readOnly ? 'var(--accent)' : savedState === 'saving' ? 'var(--accent)' : 'var(--sage)' }}
              />
              {readOnly ? 'Đã nộp · Chỉ xem' : savedState === 'saving' ? 'Đang lưu' : 'Đã lưu'}
            </span>
          </div>
        </div>
      )}

      {/* Subtle status row for non-reflection cards */}
      {question.kind !== 'reflection' && (
        <div className="flex justify-end text-[11.5px]" style={{ color: 'var(--text-subtle)' }}>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: readOnly ? 'var(--accent)' : savedState === 'saving' ? 'var(--accent)' : answered ? 'var(--sage)' : 'var(--border-subtle)' }}
            />
            {readOnly ? 'Đã nộp · Chỉ xem' : savedState === 'saving' ? 'Đang lưu' : answered ? 'Đã lưu' : 'Chưa trả lời'}
          </span>
        </div>
      )}
    </article>
  );
}
