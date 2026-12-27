import { useState } from 'react';
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  CheckSquare,
  CircleDot,
  Copy,
  Plus,
  TextCursorInput,
  Trash2,
} from 'lucide-react';
import type { EditableQuestionDraft } from '../store/useAdminStore';
import type { QuestionKind } from '../types';

interface QuestionBuilderProps {
  lessonId: string;
  studyQuestions: EditableQuestionDraft[];
  videoQuestions: EditableQuestionDraft[];
  onChange: (
    bucket: 'studyQuestions' | 'videoQuestions',
    next: EditableQuestionDraft[],
  ) => void;
}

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
    hint: 'Người học chạm từ khóa điền vào chỗ trống {{0}}, {{1}} trong câu KT.',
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
  bucket: 'studyQuestions' | 'videoQuestions',
  kind: QuestionKind,
): EditableQuestionDraft {
  const meta = KIND_META[kind];
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id: `${lessonId}-${bucket === 'studyQuestions' ? 'sq' : 'vq'}-${uid}`,
    kind,
    tag: bucket === 'studyQuestions' ? meta.autoTagStudy : meta.autoTagVideo,
    refLabel: bucket === 'studyQuestions' ? 'Đọc KT' : 'Video',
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
  onChange,
}: QuestionBuilderProps) {
  const [bucket, setBucket] = useState<'studyQuestions' | 'videoQuestions'>('studyQuestions');
  const questions = bucket === 'studyQuestions' ? studyQuestions : videoQuestions;
  const [activeId, setActiveId] = useState<string | null>(questions[0]?.id ?? null);

  const switchBucket = (nextBucket: 'studyQuestions' | 'videoQuestions') => {
    setBucket(nextBucket);
    const list = nextBucket === 'studyQuestions' ? studyQuestions : videoQuestions;
    setActiveId(list[0]?.id ?? null);
  };

  const updateAt = (idx: number, patch: Partial<EditableQuestionDraft>) => {
    const next = [...questions];
    const current = next[idx];
    const merged: EditableQuestionDraft = { ...current, ...patch };
    if (patch.kind) {
      const meta = KIND_META[patch.kind];
      merged.tag = bucket === 'studyQuestions' ? meta.autoTagStudy : meta.autoTagVideo;
      if ((patch.kind === 'choice' || patch.kind === 'multi') && merged.options.length === 0) {
        const uid = `${Date.now()}`;
        merged.options = [
          { id: `opt-${uid}-a`, label: '', isCorrect: true },
          { id: `opt-${uid}-b`, label: '', isCorrect: false },
        ];
      }
    }
    next[idx] = merged;
    onChange(bucket, next);
  };

  const addQuestion = (kind: QuestionKind = bucket === 'studyQuestions' ? 'choice' : 'reflection') => {
    const created = makeNewQuestion(lessonId, bucket, kind);
    onChange(bucket, [...questions, created]);
    setActiveId(created.id);
  };

  const duplicateAt = (idx: number) => {
    const src = questions[idx];
    const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const copy: EditableQuestionDraft = {
      ...src,
      id: `${src.id}-copy-${uid}`,
      options: src.options.map((o, i) => ({ ...o, id: `opt-${uid}-${i}` })),
    };
    const next = [...questions];
    next.splice(idx + 1, 0, copy);
    onChange(bucket, next);
    setActiveId(copy.id);
  };

  const moveAt = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    onChange(bucket, next);
    setActiveId(item.id);
  };

  const removeAt = (idx: number) => {
    const removed = questions[idx];
    const next = questions.filter((_, i) => i !== idx);
    onChange(bucket, next);
    if (activeId === removed.id) {
      setActiveId(next[Math.max(0, idx - 1)]?.id ?? null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Section Switcher (flexible count — no forced 3-2 ratio) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex items-center p-1 rounded-full border gap-1"
          style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
        >
          {(
            [
              { key: 'studyQuestions' as const, label: `Phần Đọc KT (${studyQuestions.length})` },
              { key: 'videoQuestions' as const, label: `Phần Video (${videoQuestions.length})` },
            ] as const
          ).map((s) => {
            const active = bucket === s.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => switchBucket(s.key)}
                className="text-[12px] font-medium px-3 py-1.5 rounded-full cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--bg-card)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: active ? 'var(--shadow-card)' : 'none',
                }}
              >
                {s.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => addQuestion()}
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-85"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
          }}
        >
          <Plus size={13} />
          Thêm câu hỏi
        </button>
      </div>

      {/* Google-Forms-style Card Stack (natural page scroll, click to focus/expand) */}
      {questions.length === 0 ? (
        <div
          className="rounded-2xl border border-dashed p-7 text-center space-y-3"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-panel)' }}
        >
          <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
            Chưa có câu hỏi nào ở {bucket === 'studyQuestions' ? 'phần Đọc KT' : 'phần Video'}.
          </p>
          <button
            type="button"
            onClick={() => addQuestion()}
            className="tactile-btn inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-4 py-2 rounded-full cursor-pointer"
          >
            <Plus size={13} />
            Tạo câu hỏi đầu tiên
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q, qi) => {
            const isExpanded = activeId === q.id || (activeId === null && qi === 0);
            const meta = KIND_META[q.kind];
            const KindIcon = meta.icon;

            if (!isExpanded) {
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setActiveId(q.id)}
                  className="w-full text-left rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--bg-card)', color: 'var(--accent)' }}
                    >
                      <KindIcon size={13} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                        {qi + 1}. {q.prompt.trim() || '(Chưa nhập nội dung câu hỏi)'}
                      </p>
                      <p className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                        {meta.label}
                        {(q.kind === 'choice' || q.kind === 'multi') && ` · ${q.options.length} lựa chọn`}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] shrink-0" style={{ color: 'var(--accent)' }}>
                    Chỉnh sửa
                  </span>
                </button>
              );
            }

            return (
              <div
                key={q.id}
                className="rounded-2xl border p-4 sm:p-5 space-y-4 transition-all"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  borderLeftWidth: '4px',
                  borderLeftColor: 'var(--accent)',
                  boxShadow: 'var(--shadow-card)',
                }}
              >
                {/* Prompt + Kind Selector (Google Forms top row) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-mono-ref text-[11px] font-semibold uppercase tracking-[0.12em]"
                      style={{ color: 'var(--accent)' }}
                    >
                      Câu {qi + 1}
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                      {meta.label}
                    </span>
                  </div>

                  <textarea
                    rows={2}
                    value={q.prompt}
                    onChange={(e) => updateAt(qi, { prompt: e.target.value })}
                    placeholder="Nhập câu hỏi tại đây..."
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

                {q.kind === 'cloze' && (
                  <p className="text-[12px] italic px-1" style={{ color: 'var(--text-muted)' }}>
                    Mẹo: viết câu Kinh Thánh với <code>{'{{0}}'}</code>, <code>{'{{1}}'}</code> ngay trong ô câu hỏi trên (hoặc ghi đáp án từ khóa ở ô ghi chú bên dưới).
                  </p>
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

                {/* Google-Forms-style Card Footer Actions */}
                <div
                  className="pt-2.5 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={qi === 0}
                      onClick={() => moveAt(qi, -1)}
                      title="Đưa lên trên"
                      aria-label="Đưa câu hỏi lên trên"
                      className="p-1.5 rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={qi === questions.length - 1}
                      onClick={() => moveAt(qi, 1)}
                      title="Đưa xuống dưới"
                      aria-label="Đưa câu hỏi xuống dưới"
                      className="p-1.5 rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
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
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
