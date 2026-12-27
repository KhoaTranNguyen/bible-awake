import { useState } from 'react';
import {
  AlignLeft,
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

  const switchBucket = (nextBucket: 'studyQuestions' | 'videoQuestions') => {
    setBucket(nextBucket);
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
  };

  const removeAt = (idx: number) => {
    const next = questions.filter((_, i) => i !== idx);
    onChange(bucket, next);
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
            const meta = KIND_META[q.kind];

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
                          const clean = tok.replace(/[.,;:!?“”"'()]/g, '');
                          const punct = tok.slice(clean.length);
                          blanks.push(clean || tok);
                          return `{{${blankIdx++}}}${punct}`;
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
        </div>
      )}
    </div>
  );
}
