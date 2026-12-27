import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Bookmark, Check, Sparkles } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { BIBLE_CHAPTERS, ROADMAP_LESSONS, STUDY_QUESTIONS } from '../data/seedData';
import { useAppStore } from '../store/useAppStore';
import { isQuestionAnswered } from '../lib/progress';

interface SnippetItem {
  chapterId: string;
  lessonTitle: string;
  refLabel: string;
  text: string;
  source: 'citation' | 'highlight' | 'curated';
}

const FALLBACK_VERSES: Record<string, number> = {
  'rom-10': 9,
  'heb-13': 8,
  '1co-13': 13,
};

const THREAD_LINKS = [
  {
    from: 'Địa Vị Mới',
    to: 'Giao Ước Mới',
    insight:
      'Được xưng công bình không bởi công đức (Rô-ma 10) → nên ta bước vào Giao Ước với lòng bình an, không còn run sợ (Hê-bơ-rơ 13).',
  },
  {
    from: 'Giao Ước Mới',
    to: 'Sống Đổi Mới',
    insight:
      'Sống trong Giao Ước ân điển và sự bất biến của Đấng Christ → ta mới thật sự có sức yêu thương bền lâu (I Cô-rinh-tô 13).',
  },
];

export function RewindPage() {
  const navigate = useNavigate();
  const {
    profile,
    highlights,
    answers,
    rewindCompleted,
    rewindAnchor,
    completeRewind,
  } = useAppStore();

  // Revisiting completed Rewind opens directly on keepsake Bookmark (Screen 4)
  const [step, setStep] = useState(rewindCompleted && rewindAnchor ? 4 : 0);
  const [woven, setWoven] = useState<[boolean, boolean]>([
    rewindCompleted,
    rewindCompleted,
  ]);
  const [pickedChapterId, setPickedChapterId] = useState<string | null>(
    rewindAnchor?.chapterId ?? null,
  );

  // Pull personalized snippets (citation -> highlight -> curated fallback)
  const snippets: SnippetItem[] = useMemo(() => {
    return ROADMAP_LESSONS.map((lesson) => {
      const ch = BIBLE_CHAPTERS.find((c) => c.id === lesson.chapterId);
      const chapterQs = STUDY_QUESTIONS.filter((q) => q.chapterId === lesson.chapterId);
      const userCitation = chapterQs
        .flatMap((q) => answers[q.id]?.citations ?? [])
        .find((c) => c.chapterId === lesson.chapterId);

      if (userCitation) {
        return {
          chapterId: lesson.chapterId,
          lessonTitle: lesson.title,
          refLabel: `${userCitation.book} ${userCitation.chapter}:${userCitation.verse}`,
          text: userCitation.text,
          source: 'citation' as const,
        };
      }

      const highlightedVerse = ch?.verses.find((v) => highlights[`${ch.id}:${v.verse}`]);
      if (ch && highlightedVerse) {
        return {
          chapterId: ch.id,
          lessonTitle: lesson.title,
          refLabel: `${ch.book} ${ch.chapter}:${highlightedVerse.verse}`,
          text:
            highlightedVerse.vi.length > 130
              ? `${highlightedVerse.vi.slice(0, 130).trim()}…`
              : highlightedVerse.vi,
          source: 'highlight' as const,
        };
      }

      const fallbackNum = FALLBACK_VERSES[lesson.chapterId] ?? ch?.verses[0]?.verse ?? 1;
      const fallbackVerse = ch?.verses.find((v) => v.verse === fallbackNum) ?? ch?.verses[0];
      return {
        chapterId: lesson.chapterId,
        lessonTitle: lesson.title,
        refLabel: ch && fallbackVerse ? `${ch.book} ${ch.chapter}:${fallbackVerse.verse}` : lesson.subtitle,
        text:
          fallbackVerse && fallbackVerse.vi.length > 130
            ? `${fallbackVerse.vi.slice(0, 130).trim()}…`
            : (fallbackVerse?.vi ?? ''),
        source: 'curated' as const,
      };
    });
  }, [answers, highlights]);

  const highlightCount = Object.values(highlights).filter(Boolean).length;
  const citationCount = Object.values(answers).reduce(
    (sum, a) => sum + (a?.citations?.length ?? 0),
    0,
  );
  const answeredCardsCount = STUDY_QUESTIONS.filter((q) =>
    isQuestionAnswered(q, answers[q.id]),
  ).length;

  const pickedSnippet =
    snippets.find((s) => s.chapterId === pickedChapterId) ??
    (rewindAnchor
      ? {
          chapterId: rewindAnchor.chapterId,
          lessonTitle: 'Câu neo',
          refLabel: rewindAnchor.refLabel,
          text: rewindAnchor.text,
          source: 'highlight' as const,
        }
      : snippets[0]);

  const canAdvance =
    step === 2 ? woven[0] && woven[1] : step === 3 ? Boolean(pickedChapterId) : true;

  const handleFinish = () => {
    completeRewind({
      chapterId: pickedSnippet.chapterId,
      refLabel: pickedSnippet.refLabel,
      text: pickedSnippet.text,
    });
    navigate('/');
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          <span
            className="font-mono-ref text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap"
            style={{ color: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
          >
            Nhìn lại · {step + 1}/5
          </span>
        }
      />

      <main className="flex-1 w-full max-w-[560px] mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-24 flex flex-col justify-center">
        {/* Progress Pills */}
        <div className="flex items-center gap-1.5 mb-7" aria-label="Tiến độ Rewind">
          {[0, 1, 2, 3, 4].map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                if (i <= step || rewindCompleted) setStep(i);
              }}
              aria-label={`Bước ${i + 1}`}
              className="h-1.5 flex-1 rounded-full transition-all cursor-pointer"
              style={{
                backgroundColor:
                  i === step
                    ? 'var(--accent)'
                    : i < step
                      ? 'var(--sage)'
                      : 'var(--border-subtle)',
              }}
            />
          ))}
        </div>

        <motion.section
          key={step}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-3xl border-[1.5px] p-6 sm:p-8 space-y-6"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-popover)',
          }}
        >
          {/* SCREEN 0 — Opening Ritual */}
          {step === 0 && (
            <div className="text-center space-y-5 py-3">
              <div className="flex flex-col items-center">
                <div
                  className="px-3.5 py-1.5 rounded-2xl border text-[12.5px] font-medium mb-2"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  Ngồi lại một chút, nhìn lại 3 bài vừa qua nhé!
                </div>
                <PilgrimAvatar outfit={profile.outfit} size={136} />
              </div>

              <div className="space-y-2">
                <p
                  className="font-mono-ref text-[10.5px] uppercase tracking-[0.18em]"
                  style={{ color: 'var(--accent)' }}
                >
                  Nhìn lại · Chặng 1
                </p>
                <h1
                  className="font-serif-bible text-3xl font-semibold leading-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Ba bước đi, một sợi chỉ
                </h1>
                <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Không có câu hỏi đúng hay sai — chỉ dành 1 phút nối lại những gì bạn vừa đọc.
                </p>
              </div>

              <div
                className="flex items-center justify-center gap-4 pt-3 border-t text-[12px] font-mono-ref"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <span>{highlightCount} câu đánh dấu</span>
                <span>·</span>
                <span>{citationCount} trích dẫn</span>
                <span>·</span>
                <span>{answeredCardsCount} thẻ</span>
              </div>
            </div>
          )}

          {/* SCREEN 1 — Wrapped Footprints */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <p
                  className="font-mono-ref text-[10.5px] uppercase tracking-[0.16em]"
                  style={{ color: 'var(--accent)' }}
                >
                  Dấu chân của bạn
                </p>
                <h2
                  className="font-serif-bible text-2xl font-semibold mt-1"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Ba mảnh ghép vừa đi qua
                </h2>
              </div>

              <div className="space-y-3">
                {snippets.map((s) => (
                  <article
                    key={s.chapterId}
                    className="p-4 rounded-2xl border-l-[3px] space-y-1.5"
                    style={{
                      backgroundColor: 'var(--bg-quote)',
                      borderColor: s.source === 'curated' ? 'var(--border-subtle)' : 'var(--accent)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono-ref font-medium" style={{ color: 'var(--accent)' }}>
                        {s.lessonTitle} · {s.refLabel}
                      </span>
                      <span style={{ color: 'var(--text-subtle)' }}>
                        {s.source === 'citation'
                          ? 'Bạn đã trích dẫn'
                          : s.source === 'highlight'
                            ? 'Bạn đã đánh dấu'
                            : 'Câu trọng tâm'}
                      </span>
                    </div>
                    <p
                      className="font-serif-bible italic text-[14.5px] leading-relaxed"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      “{s.text}”
                    </p>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* SCREEN 2 — Interactive Red Thread (Weave 2 connections) */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <p
                  className="font-mono-ref text-[10.5px] uppercase tracking-[0.16em]"
                  style={{ color: 'var(--accent)' }}
                >
                  Sợi chỉ đỏ · Liên kết
                </p>
                <h2
                  className="font-serif-bible text-2xl font-semibold mt-1"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Chạm nối 2 sợi chỉ giữa 3 bài
                </h2>
                <p className="text-[13px] mt-1" style={{ color: 'var(--text-muted)' }}>
                  Nhìn bức tranh lớn khi đặt 3 bài cạnh nhau.
                </p>
              </div>

              <div className="flex flex-col items-center">
                {['Địa Vị Mới · Rô-ma 10', 'Giao Ước Mới · Hê-bơ-rơ 13', 'Sống Đổi Mới · I Cô-rinh-tô 13'].map(
                  (label, i) => (
                    <div key={label} className="w-full flex flex-col items-center">
                      <div
                        className="w-full px-4 py-3 rounded-2xl border text-center font-serif-bible font-semibold text-[15.5px]"
                        style={{
                          backgroundColor: 'var(--bg-panel)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {label}
                      </div>

                      {i < 2 && (
                        <div className="w-full flex flex-col items-center py-2">
                          <button
                            type="button"
                            onClick={() =>
                              setWoven((prev) =>
                                i === 0 ? [true, prev[1]] : [prev[0], true],
                              )
                            }
                            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-[12px] font-semibold cursor-pointer transition-all"
                            style={{
                              backgroundColor: woven[i] ? 'var(--sage-soft)' : 'var(--bg-card)',
                              borderColor: woven[i] ? 'var(--sage)' : 'var(--accent)',
                              color: woven[i] ? 'var(--sage)' : 'var(--accent)',
                            }}
                          >
                            {woven[i] ? (
                              <>
                                <Check size={12} strokeWidth={2.5} />
                                Đã nối sợi chỉ
                              </>
                            ) : (
                              <>
                                <Sparkles size={12} strokeWidth={2} />
                                Chạm để nối mạch
                              </>
                            )}
                          </button>

                          {woven[i] && (
                            <motion.p
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.24 }}
                              className="mt-2 px-4 py-2 rounded-xl text-[12.5px] leading-relaxed text-center max-w-[44ch]"
                              style={{
                                backgroundColor: 'var(--bg-quote)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              {THREAD_LINKS[i].insight}
                            </motion.p>
                          )}
                        </div>
                      )}
                    </div>
                  ),
                )}
              </div>
            </div>
          )}

          {/* SCREEN 3 — Keep 1 Anchor Verse */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <p
                  className="font-mono-ref text-[10.5px] uppercase tracking-[0.16em]"
                  style={{ color: 'var(--accent)' }}
                >
                  Hành trang tuần tới
                </p>
                <h2
                  className="font-serif-bible text-2xl font-semibold mt-1"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Nếu chỉ mang theo 1 câu, bạn giữ câu nào?
                </h2>
              </div>

              <div className="space-y-2.5">
                {snippets.map((s) => {
                  const selected = pickedChapterId === s.chapterId;
                  const dimmed = Boolean(pickedChapterId) && !selected;
                  return (
                    <button
                      key={s.chapterId}
                      type="button"
                      onClick={() => setPickedChapterId(s.chapterId)}
                      className="w-full text-left p-4 rounded-2xl border-[1.5px] transition-all cursor-pointer space-y-1.5"
                      style={{
                        backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                        opacity: dimmed ? 0.55 : 1,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-mono-ref text-[11px] font-medium"
                          style={{ color: 'var(--accent)' }}
                        >
                          {s.refLabel}
                        </span>
                        <span
                          className="w-5 h-5 rounded-full border flex items-center justify-center"
                          style={{
                            borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                            backgroundColor: selected ? 'var(--accent)' : 'transparent',
                            color: '#FAF9F6',
                          }}
                        >
                          {selected && <Bookmark size={11} strokeWidth={2.4} />}
                        </span>
                      </div>
                      <p
                        className="font-serif-bible italic text-[14.5px] leading-relaxed"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        “{s.text}”
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* SCREEN 4 — Keepsake Bookmark Card */}
          {step === 4 && (
            <div className="text-center space-y-5 py-2">
              <div
                className="rounded-2xl border p-6 sm:p-7 space-y-4"
                style={{
                  backgroundColor: 'var(--bg-quote)',
                  borderColor: 'var(--accent)',
                }}
              >
                <p
                  className="font-mono-ref text-[10.5px] uppercase tracking-[0.18em]"
                  style={{ color: 'var(--accent)' }}
                >
                  Câu neo · Chặng 1
                </p>

                <p
                  className="font-serif-bible italic text-[18px] sm:text-[20px] leading-[1.6]"
                  style={{ color: 'var(--text-primary)' }}
                >
                  “{pickedSnippet.text}”
                </p>

                <p
                  className="font-mono-ref text-[11.5px] font-medium"
                  style={{ color: 'var(--accent)' }}
                >
                  — {pickedSnippet.refLabel}
                </p>

                <div className="pt-3 border-t flex flex-col items-center gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <PilgrimAvatar outfit={profile.outfit} size={68} />
                  <p className="text-[11.5px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    {profile.characterName} · Địa Vị Mới → Giao Ước Mới → Sống Đổi Mới
                  </p>
                </div>
              </div>

              {rewindCompleted && (
                <button
                  type="button"
                  onClick={() => {
                    setWoven([false, false]);
                    setStep(0);
                  }}
                  className="text-[12.5px] cursor-pointer hover:opacity-75 underline"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Xem lại hành trình từ đầu
                </button>
              )}
            </div>
          )}

          {/* Footer Navigation */}
          <div
            className="pt-4 border-t flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="tactile-pill inline-flex items-center gap-1.5 text-[13px] font-medium px-4 py-2 rounded-full cursor-pointer"
                style={{ color: 'var(--text-primary)' }}
              >
                <ArrowLeft size={14} strokeWidth={2} />
                Trước
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/')}
                className="text-[13px] cursor-pointer hover:opacity-75"
                style={{ color: 'var(--text-muted)' }}
              >
                ← Lộ trình
              </button>
            )}

            {step < 4 ? (
              <button
                type="button"
                disabled={!canAdvance}
                onClick={() => setStep((s) => s + 1)}
                className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-5 py-2.5 rounded-full cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {step === 0 ? 'Nhìn lại chặng này' : 'Tiếp theo'}
                <ArrowRight size={14} strokeWidth={2} />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-5 py-2.5 rounded-full cursor-pointer"
              >
                <Bookmark size={14} strokeWidth={2} />
                Lưu &amp; về lộ trình
              </button>
            )}
          </div>
        </motion.section>
      </main>
    </div>
  );
}
