import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Bookmark, Check, Layers, Lock, Sparkles, X } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { BIBLE_CHAPTERS, ROADMAP_LESSONS, STUDY_QUESTIONS } from '../data/seedData';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../context/AuthContext';
import {
  useAdminStore,
  getAllMergedLessons,
  getEffectiveStudyQuestions,
} from '../store/useAdminStore';
import {
  canBypassLessonLock,
  getCurriculumLessonProgress,
  isQuestionAnswered,
  type LessonViewerContext,
} from '../lib/progress';

interface SnippetItem {
  chapterId: string;
  lessonTitle: string;
  refLabel: string;
  text: string;
  source: 'citation' | 'highlight' | 'curated';
}

const FALLBACK_VERSES: Record<string, number> = {
  'rom-6': 4,
  'heb-8': 10,
  '1co-6': 19,
};

const THREAD_LINKS = [
  {
    from: 'Địa Vị Mới',
    to: 'Giao Ước Mới',
    insight:
      'Được xưng công bình không bởi công đức (Rô-ma 6) → nên ta bước vào Giao Ước với lòng bình an, không còn run sợ (Hê-bơ-rơ 8).',
  },
  {
    from: 'Giao Ước Mới',
    to: 'Sống Đổi Mới',
    insight:
      'Sống trong Giao Ước ân điển và sự bất biến của Đấng Christ → ta mới thật sự có sức yêu thương bền lâu (I Cô-rinh-tô 6).',
  },
];

export function RewindPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const stageParam = Number(searchParams.get('stage'));
  const stage = Number.isFinite(stageParam) && stageParam > 0 ? stageParam : 1;
  const rwOverride = useAdminStore((s) => s.rewindOverrides[stage]);
  const overrides = useAdminStore((s) => s.overrides);
  const customLessons = useAdminStore((s) => s.customLessons);
  const ownerGroupEmails = useAdminStore((s) => s.ownerGroupEmails);
  const mergedLessons = useMemo(
    () => getAllMergedLessons(overrides, customLessons, ownerGroupEmails),
    [overrides, customLessons, ownerGroupEmails],
  );
  const stageLessons = useMemo(
    () => mergedLessons.filter((l) => l.stage === stage),
    [mergedLessons, stage],
  );
  const stageJourneyLabel = useMemo(() => {
    if (stageLessons.length > 0) return stageLessons.map((l) => l.topic).join(' → ');
    return 'Địa Vị Mới → Giao Ước Mới → Sống Đổi Mới';
  }, [stageLessons]);
  const threadStepLabels = useMemo(() => {
    if (stageLessons.length > 0) {
      return stageLessons.map((l) => (l.passageRef ? `${l.topic} · ${l.passageRef}` : `${l.topic} · ${l.book}`));
    }
    return [
      'Địa Vị Mới · Rô-ma 6',
      'Giao Ước Mới · Hê-bơ-rơ 8',
      'Sống Đổi Mới · I Cô-rinh-tô 6',
    ];
  }, [stageLessons]);
  const rewindSubtitle = rwOverride?.subtitle?.trim() || 'Ba bước đi, một sợi chỉ';
  const threadLinks = [
    {
      from: stageLessons[0]?.topic || THREAD_LINKS[0].from,
      to: stageLessons[1]?.topic || THREAD_LINKS[0].to,
      insight: rwOverride?.threadInsight1?.trim() || THREAD_LINKS[0].insight,
    },
    {
      from: stageLessons[1]?.topic || THREAD_LINKS[1].from,
      to: stageLessons[2]?.topic || THREAD_LINKS[1].to,
      insight: rwOverride?.threadInsight2?.trim() || THREAD_LINKS[1].insight,
    },
  ];
  const auth = useAuth();
  const {
    profile,
    highlights,
    answers,
    videoAnswers,
    completedVideoIds,
    rewindCompleted,
    rewindAnchor,
    completedRewindStages,
    rewindAnchorsByStage,
    completeRewind,
  } = useAppStore();

  const viewer: LessonViewerContext = useMemo(
    () => ({
      role:
        (auth.role === 'admin' || auth.role === 'mod') && auth.adminPreviewAsLearner
          ? 'learner'
          : auth.role,
      name: auth.name,
      email: auth.email,
      ownerGroupEmails,
    }),
    [auth.role, auth.adminPreviewAsLearner, auth.name, auth.email, ownerGroupEmails],
  );

  const isStageUnlocked = useMemo(() => {
    if (stageLessons.length === 0) return false;
    return stageLessons.every(
      (lesson) =>
        canBypassLessonLock(lesson, viewer) ||
        getCurriculumLessonProgress(
          lesson,
          answers,
          completedVideoIds,
          undefined,
          viewer,
          overrides,
          mergedLessons,
          videoAnswers,
        ).completed,
    );
  }, [stageLessons, viewer, answers, completedVideoIds, overrides, mergedLessons, videoAnswers]);

  const stageRewindCompleted =
    completedRewindStages.includes(stage) || (stage === 1 && rewindCompleted);
  const stageRewindAnchor =
    rewindAnchorsByStage[stage] ?? (stage === 1 ? rewindAnchor : null);

  const isRepeatVisit = Boolean(stageRewindCompleted && stageRewindAnchor);
  const [viewMode, setViewMode] = useState<'summary' | 'deck'>(
    isRepeatVisit ? 'summary' : 'deck',
  );
  const [step, setStep] = useState(0);
  const [woven, setWoven] = useState<[boolean, boolean]>([
    isRepeatVisit,
    isRepeatVisit,
  ]);
  const [pickedChapterId, setPickedChapterId] = useState<string | null>(
    stageRewindAnchor?.chapterId ?? null,
  );

  // Sync per-stage state when navigating between ?stage=N
  useEffect(() => {
    const done = completedRewindStages.includes(stage) || (stage === 1 && rewindCompleted);
    const anchor = rewindAnchorsByStage[stage] ?? (stage === 1 ? rewindAnchor : null);
    setViewMode(done && anchor ? 'summary' : 'deck');
    setStep(0);
    setWoven([Boolean(done && anchor), Boolean(done && anchor)]);
    setPickedChapterId(anchor?.chapterId ?? null);
  }, [stage, completedRewindStages, rewindAnchorsByStage, rewindCompleted, rewindAnchor]);

  // Escape hatch: pressing Esc from any step/mode exits cleanly to Roadmap
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        navigate('/roadmap');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  // Pull full personalized snippets (citation -> highlight -> curated fallback), no mid-sentence truncation
  const snippets: SnippetItem[] = useMemo(() => {
    if (stage === 1 || stageLessons.length === 0) {
      return ROADMAP_LESSONS.map((lesson) => {
        const ch = BIBLE_CHAPTERS.find((c) => c.id === lesson.chapterId);
        const merged = stageLessons.find((l) => l.chapterId === lesson.chapterId);
        const chapterQs = getEffectiveStudyQuestions(lesson.chapterId, merged?.id, overrides);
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
            text: highlightedVerse.vi,
            source: 'highlight' as const,
          };
        }

        const fallbackNum = FALLBACK_VERSES[lesson.chapterId] ?? ch?.verses[0]?.verse ?? 1;
        const fallbackVerse = ch?.verses.find((v) => v.verse === fallbackNum) ?? ch?.verses[0];
        return {
          chapterId: lesson.chapterId,
          lessonTitle: lesson.title,
          refLabel:
            ch && fallbackVerse
              ? `${ch.book} ${ch.chapter}:${fallbackVerse.verse}`
              : lesson.subtitle,
          text: fallbackVerse?.vi ?? '',
          source: 'curated' as const,
        };
      });
    }

    return stageLessons.map((lesson) => {
      const ch = lesson.chapterId
        ? BIBLE_CHAPTERS.find((c) => c.id === lesson.chapterId)
        : undefined;
      const chapterId = lesson.chapterId || lesson.id;
      const chapterQs = lesson.chapterId
        ? getEffectiveStudyQuestions(lesson.chapterId, lesson.id, overrides)
        : [];
      const userCitation = chapterQs
        .flatMap((q) => answers[q.id]?.citations ?? [])
        .find((c) => c.chapterId === chapterId);
      if (userCitation) {
        return {
          chapterId,
          lessonTitle: lesson.topic,
          refLabel: `${userCitation.book} ${userCitation.chapter}:${userCitation.verse}`,
          text: userCitation.text,
          source: 'citation' as const,
        };
      }
      const highlightedVerse = ch?.verses.find((v) => highlights[`${ch.id}:${v.verse}`]);
      if (ch && highlightedVerse) {
        return {
          chapterId: ch.id,
          lessonTitle: lesson.topic,
          refLabel: `${ch.book} ${ch.chapter}:${highlightedVerse.verse}`,
          text: highlightedVerse.vi,
          source: 'highlight' as const,
        };
      }
      const fallbackVerse = ch?.verses[0];
      return {
        chapterId,
        lessonTitle: lesson.topic,
        refLabel:
          rwOverride?.fallbackAnchorRef?.trim() ||
          lesson.passageRef ||
          `${lesson.book} · ${lesson.principleCode}`,
        text:
          rwOverride?.fallbackAnchorText?.trim() ||
          fallbackVerse?.vi ||
          `${lesson.topic} — ${lesson.book}`,
        source: 'curated' as const,
      };
    });
  }, [stage, stageLessons, answers, highlights, rwOverride, overrides]);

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
    (stageRewindAnchor
      ? {
          chapterId: stageRewindAnchor.chapterId,
          lessonTitle: 'Câu neo',
          refLabel: stageRewindAnchor.refLabel,
          text: stageRewindAnchor.text,
          source: 'highlight' as const,
        }
      : snippets[0]);

  const canAdvance = stageRewindCompleted
    ? true
    : step === 2
      ? woven[0] && woven[1]
      : step === 3
        ? Boolean(pickedChapterId)
        : true;

  const handleSaveAndFinish = () => {
    if (!isStageUnlocked && !stageRewindCompleted) return;
    if (pickedSnippet) {
      completeRewind(
        {
          chapterId: pickedSnippet.chapterId,
          refLabel: pickedSnippet.refLabel,
          text: pickedSnippet.text,
        },
        stage,
      );
    }
    navigate('/roadmap');
  };

  const handleOpenDeckReplay = () => {
    setWoven([true, true]);
    setStep(0);
    setViewMode('deck');
  };

  return (
    <div className="min-h-dvh flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          <div className="flex items-center gap-2">
            <span
              className="font-mono-ref text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap"
              style={{ color: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
            >
              {viewMode === 'summary' ? 'Nhìn lại · Tóm tắt' : `Nhìn lại · ${step + 1}/5`}
            </span>
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              title="Đóng và về lộ trình (Esc)"
              aria-label="Đóng trang Nhìn lại và quay về lộ trình"
              className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <X size={14} strokeWidth={2.2} />
            </button>
          </div>
        }
      />

      <main className="flex-1 w-full max-w-[600px] mx-auto px-4 sm:px-6 py-7 sm:py-10 pb-[calc(6rem+env(safe-area-inset-bottom))] flex flex-col justify-center">
        {!isStageUnlocked && !stageRewindCompleted ? (
          <section
            className="rounded-3xl border-[1.5px] p-6 sm:p-8 text-center space-y-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-popover)',
            }}
          >
            <div
              className="w-11 h-11 rounded-2xl mx-auto flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Lock size={20} />
            </div>
            <h1 className="font-serif-bible text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
              Chặng {stage} chưa mở khóa
            </h1>
            <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Hãy hoàn thành tất cả các bài học trong Chặng {stage} trước khi bước vào phần Nhìn lại.
            </p>
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-5 py-2.5 rounded-full cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: '#FAF9F6' }}
            >
              <ArrowLeft size={14} />
              Quay về lộ trình
            </button>
          </section>
        ) : viewMode === 'summary' ? (
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-3xl border-[1.5px] p-6 sm:p-8 space-y-6"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-popover)',
            }}
          >
            {/* Card header with clear X close */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <p
                  className="font-mono-ref text-[10.5px] uppercase tracking-[0.18em]"
                  style={{ color: 'var(--accent)' }}
                >
                  Nhìn lại · Chặng {stage}
                </p>
                <h1
                  className="font-serif-bible text-2xl sm:text-[28px] font-semibold leading-tight mt-1"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Câu Neo &amp; Sợi Chỉ Đỏ
                </h1>
              </div>

              <button
                type="button"
                onClick={() => navigate('/roadmap')}
                title="Đóng (Esc)"
                aria-label="Đóng"
                className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-opacity hover:opacity-75"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <X size={15} strokeWidth={2.2} />
              </button>
            </div>

            {/* Keepsake Anchor Verse */}
            <div
              className="rounded-2xl border p-5 sm:p-6 space-y-3"
              style={{
                backgroundColor: 'var(--bg-quote)',
                borderColor: 'var(--accent)',
              }}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span
                  className="font-mono-ref font-semibold uppercase tracking-[0.14em]"
                  style={{ color: 'var(--accent)' }}
                >
                  Câu neo bạn giữ lại
                </span>
                <span className="font-mono-ref" style={{ color: 'var(--text-muted)' }}>
                  {pickedSnippet.refLabel}
                </span>
              </div>
              <p
                className="font-serif-bible italic text-[17px] sm:text-[18.5px] leading-[1.6]"
                style={{ color: 'var(--text-primary)' }}
              >
                “{pickedSnippet.text}”
              </p>
              <div
                className="pt-2.5 border-t flex items-center gap-2.5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <PilgrimAvatar outfit={profile.outfit} size={38} compact showShadow={false} />
                <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                  {profile.characterName} · {stageJourneyLabel}
                </span>
              </div>
            </div>

            {/* Red Thread insights (already open, no forced clicks) */}
            <div className="space-y-2.5">
              <p
                className="font-mono-ref text-[10.5px] uppercase tracking-[0.16em]"
                style={{ color: 'var(--text-subtle)' }}
              >
                Mạch nối 3 bài
              </p>
              {threadLinks.map((link) => (
                <div
                  key={link.from}
                  className="rounded-2xl border px-4 py-3 space-y-1"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <p className="text-[12px] font-semibold" style={{ color: 'var(--sage)' }}>
                    {link.from} → {link.to}
                  </p>
                  <p className="text-[13px] leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                    {link.insight}
                  </p>
                </div>
              ))}
            </div>

            {/* 3 Footprint Snippets */}
            <div className="space-y-2.5">
              <p
                className="font-mono-ref text-[10.5px] uppercase tracking-[0.16em]"
                style={{ color: 'var(--text-subtle)' }}
              >
                Ba dấu chân của chặng
              </p>
              <div className="space-y-2">
                {snippets.map((s) => (
                  <article
                    key={s.chapterId}
                    className="px-4 py-3 rounded-xl border-l-[3px] space-y-1"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor:
                        s.chapterId === pickedSnippet.chapterId
                          ? 'var(--accent)'
                          : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono-ref font-medium" style={{ color: 'var(--accent)' }}>
                        {s.lessonTitle} · {s.refLabel}
                      </span>
                      <span style={{ color: 'var(--text-subtle)' }}>
                        {s.source === 'citation'
                          ? 'Đã trích dẫn'
                          : s.source === 'highlight'
                            ? 'Đã đánh dấu'
                            : 'Câu trọng tâm'}
                      </span>
                    </div>
                    <p
                      className="font-serif-bible italic text-[13.5px] leading-relaxed"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      “{s.text}”
                    </p>
                  </article>
                ))}
              </div>
            </div>

            {/* Actions: pure close vs optional replay */}
            <div
              className="pt-4 border-t flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={handleOpenDeckReplay}
                className="tactile-pill inline-flex items-center justify-center gap-1.5 text-[12.5px] font-medium px-4 py-2 rounded-full cursor-pointer"
                style={{ color: 'var(--text-primary)' }}
              >
                <Layers size={14} strokeWidth={2} />
                Đổi câu neo / Xem từng thẻ
              </button>

              <button
                type="button"
                onClick={() => navigate('/roadmap')}
                className="tactile-btn inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold px-5 py-2.5 rounded-full cursor-pointer"
              >
                Về lộ trình
                <ArrowRight size={14} strokeWidth={2} />
              </button>
            </div>
          </motion.section>
        ) : (
          /* FIRST VISIT (or optional voluntary replay): 5-Card Story Ritual */
          <>
            {/* Progress Pills + inline Exit */}
            <div className="flex items-center gap-3 mb-6">
              <div className="flex-1 flex items-center gap-1.5" aria-label="Tiến độ Nhìn lại">
                {[0, 1, 2, 3, 4].map((i) => {
                  const unlocked = i <= step || rewindCompleted;
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        if (unlocked) setStep(i);
                      }}
                      aria-label={`Bước ${i + 1}`}
                      className={`h-1.5 flex-1 rounded-full transition-all ${
                        unlocked ? 'cursor-pointer' : 'cursor-not-allowed opacity-55'
                      }`}
                      style={{
                        backgroundColor:
                          i === step
                            ? 'var(--accent)'
                            : i < step
                              ? 'var(--sage)'
                              : 'var(--border-subtle)',
                      }}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => (isRepeatVisit ? setViewMode('summary') : navigate('/roadmap'))}
                title={isRepeatVisit ? 'Quay lại bản tóm tắt' : 'Thoát về lộ trình (Esc)'}
                aria-label={isRepeatVisit ? 'Quay lại bản tóm tắt' : 'Thoát về lộ trình'}
                className="w-7 h-7 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-opacity hover:opacity-75"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                }}
              >
                <X size={14} strokeWidth={2.2} />
              </button>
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
                      Nhìn lại · Chặng {stage}
                    </p>
                    <h1
                      className="font-serif-bible text-3xl font-semibold leading-tight"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {rewindSubtitle}
                    </h1>
                    <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      Không có câu hỏi làm bài — chỉ dành 1 phút nối lại những gì bạn vừa học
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
                          borderColor:
                            s.source === 'curated' ? 'var(--border-subtle)' : 'var(--accent)',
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

              {/* SCREEN 2 — Interactive Red Thread */}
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
                    {threadStepLabels.map((label, i) => (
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
                                {threadLinks[i].insight}
                              </motion.p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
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
                                color: selected ? 'var(--accent-ink)' : 'var(--text-primary)',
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
                      Câu neo · Chặng {stage}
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

                    <div
                      className="pt-3 border-t flex flex-col items-center gap-2"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <PilgrimAvatar outfit={profile.outfit} size={68} />
                      <p className="text-[11.5px] font-medium" style={{ color: 'var(--text-muted)' }}>
                        {profile.characterName} · {stageJourneyLabel}
                      </p>
                    </div>
                  </div>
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
                    onClick={() => (isRepeatVisit ? setViewMode('summary') : navigate('/roadmap'))}
                    className="text-[13px] cursor-pointer hover:opacity-75"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {isRepeatVisit ? '← Bản tóm tắt' : '← Lộ trình'}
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
                    onClick={handleSaveAndFinish}
                    className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-5 py-2.5 rounded-full cursor-pointer"
                  >
                    <Bookmark size={14} strokeWidth={2} />
                    Lưu &amp; về lộ trình
                  </button>
                )}
              </div>
            </motion.section>
          </>
        )}
      </main>
    </div>
  );
}
