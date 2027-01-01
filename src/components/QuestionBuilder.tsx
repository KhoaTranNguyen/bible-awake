import { useState } from 'react';
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  CheckSquare,
  CircleDot,
  Clapperboard,
  Copy,
  GripVertical,
  Lightbulb,
  Link2,
  Plus,
  Sparkles,
  TextCursorInput,
  Trash2,
} from 'lucide-react';
import type { EditableQuestionDraft } from '../store/useAdminStore';
import {
  APPLICATION_BONUS_POINTS,
  OBSERVATION_TOTAL_POINTS,
  REFLECTION_TOTAL_POINTS,
  formatPoints,
} from '../lib/progress';
import type { EndingCard, EndingCardKind, QuestionKind } from '../types';

interface QuestionBuilderProps {
  lessonId: string;
  studyQuestions: EditableQuestionDraft[];
  videoQuestions: EditableQuestionDraft[];
  endingCards?: EndingCard[];
  onChange: (
    bucket: 'studyQuestions' | 'videoQuestions',
    next: EditableQuestionDraft[],
  ) => void;
  onEndingCardsChange?: (next: EndingCard[]) => void;
  readOnly?: boolean;
}

function formatSecToMmSs(sec?: number): string {
  if (sec === undefined || !Number.isFinite(sec) || sec < 0) return '';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function parseMmSsToSec(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parts = trimmed.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined;
  if (parts.length === 1) return Math.floor(parts[0]);
  if (parts.length === 2) return Math.floor(parts[0] * 60 + parts[1]);
  if (parts.length === 3) return Math.floor(parts[0] * 3600 + parts[1] * 60 + parts[2]);
  return undefined;
}

const ENDING_KIND_OPTIONS: {
  value: EndingCardKind;
  label: string;
  title: string;
  icon: typeof Lightbulb;
}[] = [
  { value: 'funfact', label: 'Fun fact', title: 'Fun fact / Bối cảnh gốc', icon: Lightbulb },
  { value: 'crossref', label: 'Liên kết KT', title: 'Liên kết Kinh Thánh quen thuộc', icon: Link2 },
  { value: 'aftercredit', label: 'Good to know', title: 'Good to know / After-credit', icon: Clapperboard },
];

const KIND_META: Record<
  QuestionKind,
  {
    label: string;
    hint: string;
    autoTagStudy: string;
    autoTagVideo: string;
    icon: typeof CircleDot;
  }
> = {
  choice: {
    label: 'Trắc nghiệm (1)',
    hint: 'Chọn 1 đáp án đúng nhất — kiểm tra nắm bắt nhanh ý chính.',
    autoTagStudy: 'Quan sát · Tóm ý',
    autoTagVideo: 'Giải nghĩa · Bối cảnh',
    icon: CircleDot,
  },
  multi: {
    label: 'Chọn nhiều',
    hint: 'Chọn nhiều ý đúng cùng lúc — hợp với câu tương phản, liệt kê.',
    autoTagStudy: 'Quan sát · Cấu trúc',
    autoTagVideo: 'Giải nghĩa · Liên kết',
    icon: CheckSquare,
  },
  cloze: {
    label: 'Điền từ khóa',
    hint: 'Dán câu Kinh Thánh bên trên, rồi chạm trực tiếp vào từ muốn ẩn để tạo chỗ trống.',
    autoTagStudy: 'Quan sát · Neo câu gốc',
    autoTagVideo: 'Giải nghĩa · Từ khóa',
    icon: TextCursorInput,
  },
  reflection: {
    label: 'Tự luận mở',
    hint: 'Viết 1–3 câu suy ngẫm & trích dẫn câu KT — chấm/phản hồi thủ công.',
    autoTagStudy: 'Quan sát · Đặt câu hỏi',
    autoTagVideo: 'Áp dụng · Đời sống',
    icon: AlignLeft,
  },
};

const KIND_ORDER: QuestionKind[] = ['choice', 'multi', 'cloze', 'reflection'];

function makeNewQuestion(
  lessonId: string,
  bucket: 'studyQuestions' | 'reflectionQuestions' | 'applicationQuestions',
  kind: QuestionKind,
): EditableQuestionDraft {
  const meta = KIND_META[kind];
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const isStudy = bucket === 'studyQuestions';
  const isApp = bucket === 'applicationQuestions';
  return {
    id: `${lessonId}-${isStudy ? 'sq' : 'vq'}-${uid}`,
    kind,
    section: isStudy ? 'observation' : isApp ? 'application' : 'reflection',
    optional: isApp ? true : false,
    tag: isStudy ? meta.autoTagStudy : isApp ? 'Áp dụng · Đời sống' : meta.autoTagVideo,
    refLabel: isStudy ? 'Đọc KT' : isApp ? 'Áp dụng' : 'Video',
    prompt: '',
    insight: '',
    options:
      kind === 'choice' || kind === 'multi'
        ? [
            { id: `opt-${uid}-a`, label: '', isCorrect: true },
            { id: `opt-${uid}-b`, label: '', isCorrect: false },
          ]
        : [],
  };
}

export function QuestionBuilder({
  lessonId,
  studyQuestions,
  videoQuestions,
  endingCards = [],
  onChange,
  onEndingCardsChange,
  readOnly = false,
}: QuestionBuilderProps) {
  const [bucket, setBucket] = useState<
    'studyQuestions' | 'reflectionQuestions' | 'applicationQuestions' | 'endingCards'
  >('studyQuestions');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [dragAllowedIdx, setDragAllowedIdx] = useState<number | null>(null);
  const reflectionQuestions = videoQuestions.filter(
    (q) => q.section !== 'application' && !q.optional,
  );
  const applicationQuestions = videoQuestions.filter(
    (q) => q.section === 'application' || q.optional,
  );
  const questions =
    bucket === 'studyQuestions'
      ? studyQuestions
      : bucket === 'reflectionQuestions'
        ? reflectionQuestions
        : applicationQuestions;

  const commitBucket = (
    target: 'studyQuestions' | 'reflectionQuestions' | 'applicationQuestions',
    next: EditableQuestionDraft[],
  ) => {
    if (target === 'studyQuestions') {
      onChange('studyQuestions', next);
    } else if (target === 'reflectionQuestions') {
      onChange('videoQuestions', [...next, ...applicationQuestions]);
    } else {
      onChange('videoQuestions', [...reflectionQuestions, ...next]);
    }
  };

  const resetDrag = () => {
    setDragIdx(null);
    setDragOverIdx(null);
    setDragAllowedIdx(null);
  };

  const switchBucket = (
    nextBucket: 'studyQuestions' | 'reflectionQuestions' | 'applicationQuestions' | 'endingCards',
  ) => {
    resetDrag();
    setBucket(nextBucket);
  };

  const moveEndingCard = (fromIdx: number, toIdx: number) => {
    if (!onEndingCardsChange) return;
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= endingCards.length || toIdx >= endingCards.length) {
      return;
    }
    const next = [...endingCards];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onEndingCardsChange(next);
  };

  const moveQuestion = (fromIdx: number, toIdx: number) => {
    if (bucket === 'endingCards') return;
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= questions.length || toIdx >= questions.length) {
      return;
    }
    const next = [...questions];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    commitBucket(bucket, next);
  };

  const addEndingCard = () => {
    if (!onEndingCardsChange) return;
    const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    onEndingCardsChange([
      ...endingCards,
      { id: `${lessonId}-ec-${uid}`, kind: 'funfact', title: '', body: '' },
    ]);
  };

  const updateEndingAt = (idx: number, patch: Partial<EndingCard>) => {
    if (!onEndingCardsChange) return;
    const next = [...endingCards];
    next[idx] = { ...next[idx], ...patch };
    onEndingCardsChange(next);
  };

  const removeEndingAt = (idx: number) => {
    if (!onEndingCardsChange) return;
    onEndingCardsChange(endingCards.filter((_, i) => i !== idx));
  };

  const updateAt = (idx: number, patch: Partial<EditableQuestionDraft>) => {
    if (bucket === 'endingCards') return;
    const next = [...questions];
    const current = next[idx];
    const merged: EditableQuestionDraft = { ...current, ...patch };
    if (patch.kind) {
      const meta = KIND_META[patch.kind];
      merged.tag =
        bucket === 'studyQuestions'
          ? meta.autoTagStudy
          : bucket === 'applicationQuestions'
            ? 'Áp dụng · Đời sống'
            : meta.autoTagVideo;
      if ((patch.kind === 'choice' || patch.kind === 'multi') && merged.options.length === 0) {
        const uid = `${Date.now()}`;
        merged.options = [
          { id: `opt-${uid}-a`, label: '', isCorrect: true },
          { id: `opt-${uid}-b`, label: '', isCorrect: false },
        ];
      } else if (patch.kind === 'choice' && merged.options.filter((o) => o.isCorrect).length > 1) {
        let keptFirst = false;
        merged.options = merged.options.map((o) => {
          if (o.isCorrect && !keptFirst) {
            keptFirst = true;
            return o;
          }
          return { ...o, isCorrect: false };
        });
      }
    }
    next[idx] = merged;
    commitBucket(bucket, next);
  };

  const addQuestion = (kind: QuestionKind = bucket === 'studyQuestions' ? 'choice' : 'reflection') => {
    if (bucket === 'endingCards') return;
    const created = makeNewQuestion(lessonId, bucket, kind);
    commitBucket(bucket, [...questions, created]);
  };

  const duplicateAt = (idx: number) => {
    const src = questions[idx];
    const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const copy: EditableQuestionDraft = {
      ...src,
      id: `${src.id}-copy-${uid}`,
      options: src.options.map((o, i) => ({ ...o, id: `opt-${uid}-${i}` })),
    };
    if (bucket === 'endingCards') return;
    const next = [...questions];
    next.splice(idx + 1, 0, copy);
    commitBucket(bucket, next);
  };

  const removeAt = (idx: number) => {
    if (bucket === 'endingCards') return;
    const next = questions.filter((_, i) => i !== idx);
    commitBucket(bucket, next);
  };

  return (
    <div className="space-y-4">
      {/* Section Switcher (flexible count — no forced 3-2 ratio) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex flex-wrap items-center p-1 rounded-full border gap-1"
          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
        >
          {(
            [
              { key: 'studyQuestions' as const, label: `Quan sát (${studyQuestions.length})` },
              { key: 'reflectionQuestions' as const, label: `Suy ngẫm (${reflectionQuestions.length})` },
              { key: 'applicationQuestions' as const, label: `Áp dụng (${applicationQuestions.length})` },
              { key: 'endingCards' as const, label: `Kết bài (${endingCards.length})`, icon: Sparkles },
            ] as const
          ).map((s) => {
            const active = bucket === s.key;
            const Icon = 'icon' in s ? s.icon : null;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => switchBucket(s.key)}
                className="inline-flex items-center gap-1 text-[12px] font-medium px-3 py-1.5 rounded-full cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: active ? 'var(--shadow-card)' : 'none',
                }}
              >
                {Icon && <Icon size={12} style={{ color: 'var(--accent)' }} />}
                {s.label}
              </button>
            );
          })}
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={() => (bucket === 'endingCards' ? addEndingCard() : addQuestion())}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            <Plus size={13} />
            {bucket === 'endingCards' ? 'Thêm thẻ Kết bài' : 'Thêm câu hỏi'}
          </button>
        )}
      </div>

      {/* Tab 3: Optional After-Credit / Lesson Ending Cards */}
      {bucket === 'endingCards' ? (
        <div className="space-y-3">
          <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
            Không phải câu hỏi, không tính điểm hoàn thành — nếu để trống, học viên sẽ đi thẳng về Lộ trình.
          </p>

          {endingCards.length === 0 ? (
            <div
              className="rounded-2xl border border-dashed p-7 text-center space-y-3"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-panel)' }}
            >
              <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
                Chưa có thẻ Kết bài (After-Credit) nào cho bài này.
              </p>
              {!readOnly && (
                <button
                  type="button"
                  onClick={addEndingCard}
                  className="tactile-btn inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-4 py-2 rounded-full cursor-pointer"
                >
                  <Plus size={13} />
                  Thêm thẻ đầu tiên
                </button>
              )}
            </div>
          ) : (
            <fieldset
              disabled={readOnly}
              className="space-y-3 disabled:opacity-85"
              style={{ pointerEvents: readOnly ? 'none' : 'auto' }}
            >
              {endingCards.map((card, ci) => {
                const isDragTarget = dragOverIdx === ci && dragIdx !== null && dragIdx !== ci;
                return (
                <div
                  key={card.id}
                  draggable={!readOnly && endingCards.length > 1 && dragAllowedIdx === ci}
                  onDragStart={(e) => {
                    if (dragAllowedIdx !== ci) {
                      e.preventDefault();
                      return;
                    }
                    setDragIdx(ci);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(ci));
                  }}
                  onDragOver={(e) => {
                    if (dragIdx === null || dragIdx === ci) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverIdx !== ci) setDragOverIdx(ci);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIdx !== null && dragIdx !== ci) moveEndingCard(dragIdx, ci);
                    resetDrag();
                  }}
                  onDragEnd={resetDrag}
                  onPointerUp={() => {
                    if (dragIdx === null) setDragAllowedIdx(null);
                  }}
                  className="rounded-2xl border p-4 space-y-3 transition-all"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: isDragTarget ? 'var(--accent)' : 'var(--border-subtle)',
                    borderLeftWidth: '4px',
                    borderLeftColor: card.kind === 'crossref' ? 'var(--sage)' : 'var(--accent)',
                    opacity: dragIdx === ci ? 0.55 : 1,
                    boxShadow: isDragTarget
                      ? '0 0 0 2px color-mix(in srgb, var(--accent) 22%, transparent)'
                      : 'var(--shadow-card)',
                  }}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5">
                        {!readOnly && endingCards.length > 1 && (
                          <button
                            type="button"
                            onPointerDown={() => setDragAllowedIdx(ci)}
                            title="Kéo để đổi thứ tự"
                            aria-label={`Kéo để đổi thứ tự thẻ ${ci + 1}`}
                            className="p-0.5 rounded cursor-grab active:cursor-grabbing hover:opacity-80"
                            style={{ color: 'var(--text-subtle)' }}
                          >
                            <GripVertical size={15} />
                          </button>
                        )}
                        <span
                          className="font-mono-ref text-[11px] font-semibold uppercase tracking-[0.12em]"
                          style={{ color: card.kind === 'crossref' ? 'var(--sage)' : 'var(--accent)' }}
                        >
                          Thẻ {ci + 1}
                        </span>
                      </div>
                      {!readOnly && endingCards.length > 1 && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={ci === 0}
                            onClick={() => moveEndingCard(ci, ci - 1)}
                            title="Đưa lên trên"
                            aria-label={`Đưa thẻ ${ci + 1} lên trên`}
                            className="w-7 h-7 rounded-lg border inline-flex items-center justify-center cursor-pointer hover:opacity-80 disabled:opacity-35 disabled:cursor-not-allowed"
                            style={{
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-canvas)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            disabled={ci === endingCards.length - 1}
                            onClick={() => moveEndingCard(ci, ci + 1)}
                            title="Đưa xuống dưới"
                            aria-label={`Đưa thẻ ${ci + 1} xuống dưới`}
                            className="w-7 h-7 rounded-lg border inline-flex items-center justify-center cursor-pointer hover:opacity-80 disabled:opacity-35 disabled:cursor-not-allowed"
                            style={{
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-canvas)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            <ArrowDown size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Loại thẻ
                      </span>
                      <div className="inline-flex flex-wrap gap-1.5" role="group" aria-label="Loại thẻ Kết bài">
                        {ENDING_KIND_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const active = card.kind === opt.value;
                          const activeBg =
                            opt.value === 'crossref'
                              ? 'var(--sage-soft)'
                              : opt.value === 'aftercredit'
                                ? '#ECEFF6'
                                : '#FEF3C7';
                          const activeColor =
                            opt.value === 'crossref'
                              ? 'var(--sage)'
                              : opt.value === 'aftercredit'
                                ? '#3B4E76'
                                : '#B45309';
                          const activeBorder =
                            opt.value === 'crossref'
                              ? 'var(--sage)'
                              : opt.value === 'aftercredit'
                                ? '#3B4E76'
                                : '#D97706';
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              title={opt.title}
                              onClick={() => updateEndingAt(ci, { kind: opt.value })}
                              className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer transition-colors"
                              style={{
                                backgroundColor: active ? activeBg : 'var(--bg-panel)',
                                borderColor: active ? activeBorder : 'var(--border-subtle)',
                                color: active ? activeColor : 'var(--text-muted)',
                              }}
                            >
                              <Icon size={13} strokeWidth={2.1} />
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Tiêu đề ngắn
                      </span>
                      <input
                        type="text"
                        value={card.title}
                        onChange={(e) => updateEndingAt(ci, { title: e.target.value })}
                        placeholder="vd: Chữ “cuối cùng” (telos) trong tiếng Hy-lạp"
                        className="w-full px-3 py-1.5 rounded-lg border text-[12.5px] outline-none"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                      Nội dung ngắn gọn (2–4 câu)
                    </span>
                    <textarea
                      rows={3}
                      value={card.body}
                      onChange={(e) => updateEndingAt(ci, { body: e.target.value })}
                      placeholder="Chia sẻ một fact thú vị, bối cảnh lịch sử hoặc liên kết gần gũi..."
                      className="w-full px-3 py-2 rounded-lg border text-[12.5px] outline-none resize-y"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Tham chiếu câu KT (tùy chọn)
                      </span>
                      <input
                        type="text"
                        value={card.verseRef ?? ''}
                        onChange={(e) => updateEndingAt(ci, { verseRef: e.target.value })}
                        placeholder="vd: Ma-thi-ơ 5:17"
                        className="w-full px-3 py-1.5 rounded-lg border text-[12px] font-mono-ref outline-none"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </label>
                    <label className="block space-y-1 sm:col-span-2">
                      <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                        Trích dẫn ngắn (tùy chọn)
                      </span>
                      <input
                        type="text"
                        value={card.verseText ?? ''}
                        onChange={(e) => updateEndingAt(ci, { verseText: e.target.value })}
                        placeholder="Nội dung câu Kinh Thánh liên kết..."
                        className="w-full px-3 py-1.5 rounded-lg border text-[12px] outline-none"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </label>
                  </div>

                  <div className="pt-2 border-t flex justify-end" style={{ borderColor: 'var(--border-subtle)' }}>
                    <button
                      type="button"
                      onClick={() => removeEndingAt(ci)}
                      className="inline-flex items-center gap-1 text-[11.5px] px-2.5 py-1 rounded-lg border cursor-pointer hover:opacity-80"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                    >
                      <Trash2 size={12} />
                      Xóa
                    </button>
                  </div>
                </div>
                );
              })}
            </fieldset>
          )}
        </div>
      ) : questions.length === 0 ? (
        <div
          className="rounded-2xl border border-dashed p-7 text-center space-y-3"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-panel)' }}
        >
          <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
            Chưa có câu hỏi nào ở mục{' '}
            {bucket === 'studyQuestions'
              ? 'Quan sát'
              : bucket === 'reflectionQuestions'
                ? 'Suy ngẫm'
                : 'Áp dụng'}
            .
          </p>
          {bucket === 'applicationQuestions' && (
            <p className="text-[12px]" style={{ color: 'var(--text-subtle)' }}>
              Câu Áp dụng không bắt buộc để hoàn thành bài — học viên phản hồi sẽ nhận +{APPLICATION_BONUS_POINTS}đ thưởng/câu.
            </p>
          )}
          {!readOnly && (
            <button
              type="button"
              onClick={() => addQuestion()}
              className="tactile-btn inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-4 py-2 rounded-full cursor-pointer"
            >
              <Plus size={13} />
              Tạo câu hỏi đầu tiên
            </button>
          )}
        </div>
      ) : (
        <fieldset
          disabled={readOnly}
          className="space-y-3 disabled:opacity-85"
          style={{ pointerEvents: readOnly ? 'none' : 'auto' }}
        >
          {bucket === 'applicationQuestions' && (
            <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
              Không bắt buộc để hoàn thành bài — hiển thị ở cuối phần Suy ngẫm &amp; Áp dụng cho học viên. Mỗi câu phản hồi: +{APPLICATION_BONUS_POINTS}đ thưởng.
            </p>
          )}
          {questions.map((q, qi) => {
            const meta = KIND_META[q.kind];
            const isDragTarget = dragOverIdx === qi && dragIdx !== null && dragIdx !== qi;
            const perQPoints =
              bucket === 'studyQuestions'
                ? OBSERVATION_TOTAL_POINTS
                : bucket === 'reflectionQuestions'
                  ? REFLECTION_TOTAL_POINTS
                  : APPLICATION_BONUS_POINTS;
            const pointsBadge =
              bucket === 'applicationQuestions'
                ? `+${formatPoints(perQPoints)}đ thưởng · Không bắt buộc`
                : `${formatPoints(perQPoints)}đ`;

            return (
              <div
                key={q.id}
                draggable={!readOnly && questions.length > 1 && dragAllowedIdx === qi}
                onDragStart={(e) => {
                  if (dragAllowedIdx !== qi) {
                    e.preventDefault();
                    return;
                  }
                  setDragIdx(qi);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(qi));
                }}
                onDragOver={(e) => {
                  if (dragIdx === null || dragIdx === qi) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverIdx !== qi) setDragOverIdx(qi);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIdx !== null && dragIdx !== qi) moveQuestion(dragIdx, qi);
                  resetDrag();
                }}
                onDragEnd={resetDrag}
                onPointerUp={() => {
                  if (dragIdx === null) setDragAllowedIdx(null);
                }}
                className="rounded-2xl border p-4 sm:p-5 space-y-4 transition-all"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: isDragTarget ? 'var(--accent)' : 'var(--border-subtle)',
                  borderLeftWidth: '4px',
                  borderLeftColor: 'var(--accent)',
                  opacity: dragIdx === qi ? 0.55 : 1,
                  boxShadow: isDragTarget
                    ? '0 0 0 2px color-mix(in srgb, var(--accent) 22%, transparent)'
                    : 'var(--shadow-card)',
                }}
              >
                {/* Prompt + Kind Selector (Google Forms top row) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5">
                      {!readOnly && questions.length > 1 && (
                        <button
                          type="button"
                          onPointerDown={() => setDragAllowedIdx(qi)}
                          title="Kéo để đổi thứ tự"
                          aria-label={`Kéo để đổi thứ tự câu ${qi + 1}`}
                          className="p-0.5 rounded cursor-grab active:cursor-grabbing hover:opacity-80"
                          style={{ color: 'var(--text-subtle)' }}
                        >
                          <GripVertical size={15} />
                        </button>
                      )}
                      <span
                        className="font-mono-ref text-[11px] font-semibold uppercase tracking-[0.12em]"
                        style={{ color: 'var(--accent)' }}
                      >
                        Câu {qi + 1}
                      </span>
                      <span
                        className="font-mono-ref text-[10.5px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap"
                        style={{
                          backgroundColor:
                            bucket === 'applicationQuestions'
                              ? 'var(--sage-soft)'
                              : 'var(--accent-soft)',
                          color:
                            bucket === 'applicationQuestions'
                              ? 'var(--sage)'
                              : 'var(--accent)',
                        }}
                      >
                        {pointsBadge}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-2">
                      <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                        {meta.label}
                      </span>
                      {!readOnly && questions.length > 1 && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={qi === 0}
                            onClick={() => moveQuestion(qi, qi - 1)}
                            title="Đưa lên trên"
                            aria-label={`Đưa câu ${qi + 1} lên trên`}
                            className="w-7 h-7 rounded-lg border inline-flex items-center justify-center cursor-pointer hover:opacity-80 disabled:opacity-35 disabled:cursor-not-allowed"
                            style={{
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-canvas)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            disabled={qi === questions.length - 1}
                            onClick={() => moveQuestion(qi, qi + 1)}
                            title="Đưa xuống dưới"
                            aria-label={`Đưa câu ${qi + 1} xuống dưới`}
                            className="w-7 h-7 rounded-lg border inline-flex items-center justify-center cursor-pointer hover:opacity-80 disabled:opacity-35 disabled:cursor-not-allowed"
                            style={{
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-canvas)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            <ArrowDown size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={q.prompt}
                    onChange={(e) => {
                      const nextPrompt = e.target.value;
                      if (q.kind === 'cloze') {
                        // Reset tapped blank indices if the sentence text changes
                        updateAt(qi, {
                          prompt: nextPrompt,
                          clozeSelectedIndices: [],
                          clozeTemplate: nextPrompt,
                          clozeBlanks: [],
                        });
                      } else {
                        updateAt(qi, { prompt: nextPrompt });
                      }
                    }}
                    placeholder={
                      q.kind === 'cloze'
                        ? 'Dán nguyên câu Kinh Thánh vào đây (vd: Đức Chúa Jêsus Christ hôm qua, ngày nay...)'
                        : 'Nhập câu hỏi tại đây...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border text-[13.5px] font-medium outline-none resize-none"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />

                  {/* Visual Kind Picker with built-in guidance */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {KIND_ORDER.map((k) => {
                      const km = KIND_META[k];
                      const Icon = km.icon;
                      const selected = q.kind === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => updateAt(qi, { kind: k })}
                          className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-[11.5px] font-medium cursor-pointer transition-colors"
                          style={{
                            backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-panel)',
                            borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                            color: selected ? 'var(--accent)' : 'var(--text-muted)',
                          }}
                        >
                          <Icon size={13} className="shrink-0" />
                          <span className="truncate">{km.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <p
                    className="text-[11.5px] leading-relaxed px-3 py-2 rounded-xl"
                    style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--text-muted)' }}
                  >
                    {meta.hint}
                  </p>
                </div>

                {/* Type-specific Answer Area */}
                {(q.kind === 'choice' || q.kind === 'multi') && (
                  <div className="space-y-2">
                    {q.options.map((opt, oi) => (
                      <div key={opt.id} className="flex items-center gap-2">
                        <input
                          type={q.kind === 'choice' ? 'radio' : 'checkbox'}
                          name={`${q.id}-correct`}
                          checked={Boolean(opt.isCorrect)}
                          onChange={() => {
                            const nextOpts = q.options.map((o, idx) =>
                              q.kind === 'choice'
                                ? { ...o, isCorrect: idx === oi }
                                : idx === oi
                                  ? { ...o, isCorrect: !o.isCorrect }
                                  : o,
                            );
                            updateAt(qi, { options: nextOpts });
                          }}
                          title="Đánh dấu là đáp án đúng"
                          className="cursor-pointer accent-[var(--sage)] w-4 h-4"
                        />
                        <input
                          type="text"
                          value={opt.label}
                          onChange={(e) => {
                            const nextOpts = q.options.map((o, idx) =>
                              idx === oi ? { ...o, label: e.target.value } : o,
                            );
                            updateAt(qi, { options: nextOpts });
                          }}
                          placeholder={`Lựa chọn ${oi + 1}`}
                          className="flex-1 px-3 py-1.5 rounded-lg border text-[12.5px] outline-none"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: opt.isCorrect ? 'var(--sage)' : 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        />
                        {q.options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextOpts = q.options.filter((_, idx) => idx !== oi);
                              updateAt(qi, { options: nextOpts });
                            }}
                            aria-label="Xóa lựa chọn"
                            className="p-1.5 cursor-pointer opacity-55 hover:opacity-100"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateAt(qi, {
                          options: [
                            ...q.options,
                            { id: `opt-${Date.now()}`, label: '', isCorrect: false },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 text-[12px] font-medium cursor-pointer hover:opacity-80 pt-1"
                      style={{ color: 'var(--accent)' }}
                    >
                      <Plus size={13} />
                      Thêm lựa chọn
                    </button>
                  </div>
                )}

                {q.kind === 'cloze' && (() => {
                  const tokens = q.prompt.trim() ? q.prompt.trim().split(/\s+/) : [];
                  const selected = [...(q.clozeSelectedIndices ?? [])].sort((a, b) => a - b);
                  const selectedSet = new Set(selected);

                  const toggleToken = (ti: number) => {
                    const nextSet = new Set(selectedSet);
                    if (nextSet.has(ti)) {
                      nextSet.delete(ti);
                    } else {
                      nextSet.add(ti);
                    }
                    const nextIndices = Array.from(nextSet).sort((a, b) => a - b);
                    let blankIdx = 0;
                    const blanks: string[] = [];
                    const template = tokens
                      .map((tok, i) => {
                        if (nextSet.has(i)) {
                          const m = /^([.,;:!?“”"'()[\]]*)(.+?)([.,;:!?“”"'()[\]]*)$/.exec(tok);
                          const leadPunct = m ? m[1] : '';
                          const coreWord = m ? m[2] : tok;
                          const trailPunct = m ? m[3] : '';
                          blanks.push(coreWord || tok);
                          return `${leadPunct}{{${blankIdx++}}}${trailPunct}`;
                        }
                        return tok;
                      })
                      .join(' ');
                    updateAt(qi, {
                      clozeSelectedIndices: nextIndices,
                      clozeTemplate: template,
                      clozeBlanks: blanks,
                    });
                  };

                  return (
                    <div className="space-y-3">
                      {tokens.length === 0 ? (
                        <p className="text-[12px] italic px-1" style={{ color: 'var(--text-subtle)' }}>
                          Gõ hoặc dán câu Kinh Thánh vào ô trên để bắt đầu chọn từ cần ẩn.
                        </p>
                      ) : (
                        <>
                          <div className="space-y-1.5">
                            <span
                              className="text-[11px] font-semibold block"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              Chạm vào từ muốn ẩn (bấm lại để bỏ chọn):
                            </span>
                            <div
                              className="flex flex-wrap gap-1.5 p-3 rounded-xl border"
                              style={{
                                backgroundColor: 'var(--bg-canvas)',
                                borderColor: 'var(--border-subtle)',
                              }}
                            >
                              {tokens.map((tok, ti) => {
                                const isBlank = selectedSet.has(ti);
                                return (
                                  <button
                                    key={`${ti}-${tok}`}
                                    type="button"
                                    onClick={() => toggleToken(ti)}
                                    className="px-2 py-1 rounded-lg border text-[12.5px] cursor-pointer transition-colors"
                                    style={{
                                      backgroundColor: isBlank ? 'var(--accent)' : 'var(--bg-panel)',
                                      borderColor: isBlank ? 'var(--accent)' : 'var(--border-subtle)',
                                      color: isBlank ? '#FAF9F6' : 'var(--text-primary)',
                                      fontWeight: isBlank ? 600 : 400,
                                    }}
                                  >
                                    {tok}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Live Learner Preview */}
                          <div
                            className="px-3.5 py-2.5 rounded-xl border-l-[3px] text-[12.5px] leading-relaxed"
                            style={{
                              backgroundColor: 'var(--bg-quote)',
                              borderColor: 'var(--accent)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <span
                              className="text-[10px] font-mono-ref uppercase tracking-[0.14em] block mb-1"
                              style={{ color: 'var(--accent)' }}
                            >
                              Xem trước giao diện học viên
                            </span>
                            {tokens.map((tok, ti) =>
                              selectedSet.has(ti) ? (
                                <span
                                  key={`pv-${ti}`}
                                  className="inline-block mx-0.5 px-2.5 border-b-2 border-dashed font-mono-ref text-[11px]"
                                  style={{
                                    borderColor: 'var(--accent)',
                                    color: 'var(--accent)',
                                  }}
                                >
                                  ____
                                </span>
                              ) : (
                                <span key={`pv-${ti}`}>{tok} </span>
                              ),
                            )}
                          </div>

                          {/* Optional Distractor Words */}
                          <label className="block space-y-1">
                            <span
                              className="text-[11px] font-semibold"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              Từ nhiễu gợi ý thêm (ngăn cách bằng dấu phẩy, tùy chọn)
                            </span>
                            <input
                              type="text"
                              value={q.clozeDistractors ?? ''}
                              onChange={(e) =>
                                updateAt(qi, { clozeDistractors: e.target.value })
                              }
                              placeholder="vd: cầu, mắt, tri thức"
                              className="w-full px-3 py-1.5 rounded-lg border text-[12px] outline-none"
                              style={{
                                backgroundColor: 'var(--bg-canvas)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          </label>
                        </>
                      )}
                    </div>
                  );
                })()}

                {/* Optional Berean sermon anchor for Video questions */}
                {(bucket === 'reflectionQuestions' || bucket === 'applicationQuestions') && (
                  <div
                    className="rounded-xl border p-3 space-y-2.5"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <p
                      className="font-mono-ref text-[10px] font-semibold uppercase tracking-[0.12em]"
                      style={{ color: 'var(--accent)' }}
                    >
                      Neo bài giảng &amp; đối chiếu (tùy chọn)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                          Mốc video (MM:SS)
                        </span>
                        <input
                          type="text"
                          defaultValue={formatSecToMmSs(q.timestampSec)}
                          key={`${q.id}-ts`}
                          onBlur={(e) =>
                            updateAt(qi, { timestampSec: parseMmSsToSec(e.target.value) })
                          }
                          placeholder="vd: 04:15"
                          className="w-full px-2.5 py-1.5 rounded-lg border text-[12px] font-mono-ref outline-none"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                          Câu KT đối chiếu
                        </span>
                        <input
                          type="text"
                          value={q.verseRef ?? ''}
                          onChange={(e) => updateAt(qi, { verseRef: e.target.value })}
                          placeholder="vd: Rô-ma 10:3–4"
                          className="w-full px-2.5 py-1.5 rounded-lg border text-[12px] outline-none"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </label>
                    </div>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                        Ý Mục sư chia sẻ trong video
                      </span>
                      <textarea
                        rows={2}
                        value={q.sermonQuote ?? ''}
                        onChange={(e) => updateAt(qi, { sermonQuote: e.target.value })}
                        placeholder="Trích ngắn câu/ý đang bàn để học viên đối chiếu lại với Kinh Thánh..."
                        className="w-full px-2.5 py-1.5 rounded-lg border text-[12px] outline-none resize-y"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </label>
                  </div>
                )}

                {/* Optional explanation / insight */}
                <input
                  type="text"
                  value={q.insight}
                  onChange={(e) => updateAt(qi, { insight: e.target.value })}
                  placeholder="Ghi chú giải thích sau khi người học nộp bài (tùy chọn)..."
                  className="w-full px-3 py-1.5 rounded-lg border text-[12px] outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)',
                  }}
                />

                {/* Card Footer Actions */}
                <div
                  className="pt-2.5 border-t flex items-center justify-end gap-1.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <button
                    type="button"
                    onClick={() => duplicateAt(qi)}
                    title="Nhân bản câu hỏi"
                    className="inline-flex items-center gap-1 text-[11.5px] px-2.5 py-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    <Copy size={12} />
                    Nhân bản
                  </button>
                  <button
                    type="button"
                    onClick={() => removeAt(qi)}
                    title="Xóa câu hỏi"
                    className="inline-flex items-center gap-1 text-[11.5px] px-2.5 py-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                  >
                    <Trash2 size={12} />
                    Xóa
                  </button>
                </div>
              </div>
            );
          })}
        </fieldset>
      )}
    </div>
  );
}
