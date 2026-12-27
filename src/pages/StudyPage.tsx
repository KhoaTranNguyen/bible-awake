import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { ArrowLeft, ArrowRight, ChevronDown, Lock, Play, Plus } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { InteractiveQuestionCard } from '../components/InteractiveQuestionCard';
import { StudyResultsView } from '../components/StudyResultsView';
import { BIBLE_CHAPTERS, ROADMAP_LESSONS, STUDY_QUESTIONS } from '../data/seedData';
import { useAppStore } from '../store/useAppStore';
import { extractMentionToken, findVerseByMention } from '../lib/bibleRef';
import { isQuestionAnswered } from '../lib/progress';
import type { BibleVerse, StudyQuestion } from '../types';

export function StudyPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    translation,
    setTranslation,
    activeChapterId,
    setActiveChapterId,
    activeQuestionId,
    setActiveQuestionId,
    setActiveVideoId,
    highlights,
    toggleHighlight,
    answers,
    submittedStudyChapterIds,
    submitStudyChapter,
    updateAnswerText,
    setAnswerOptions,
    setAnswerCloze,
    addCitation,
    removeCitation,
  } = useAppStore();

  const [mobileTab, setMobileTab] = useState<'bible' | 'questions'>('bible');
  const [savedState, setSavedState] = useState<'saved' | 'saving'>('saved');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [mentionHint, setMentionHint] = useState<{
    questionId: string;
    verse: number;
    text: string;
    start: number;
    end: number;
  } | null>(null);

  const verseRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const ch = searchParams.get('chapter');
    if (ch && BIBLE_CHAPTERS.some((c) => c.id === ch)) {
      setActiveChapterId(ch);
      const firstQ = STUDY_QUESTIONS.find((q) => q.chapterId === ch);
      if (firstQ) setActiveQuestionId(firstQ.id);
    }
  }, [searchParams, setActiveChapterId, setActiveQuestionId]);

  const chapter =
    BIBLE_CHAPTERS.find((c) => c.id === activeChapterId) ?? BIBLE_CHAPTERS[1];
  const isChapterLocked = submittedStudyChapterIds.includes(chapter.id);
  const chapterQuestions = STUDY_QUESTIONS.filter((q) => q.chapterId === chapter.id);
  const activeIdx = Math.max(
    0,
    chapterQuestions.findIndex((q) => q.id === activeQuestionId),
  );
  const activeQuestion = chapterQuestions[activeIdx] ?? chapterQuestions[0];
  const linkedVerseSet = new Set(activeQuestion?.linkedVerses ?? []);

  const doneCount = chapterQuestions.filter((q) =>
    isQuestionAnswered(q, answers[q.id]),
  ).length;

  const flashSaved = () => {
    setSavedState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSavedState('saved'), 420);
  };

  const goToCard = (idx: number) => {
    const clamped = Math.max(0, Math.min(chapterQuestions.length - 1, idx));
    const q = chapterQuestions[clamped];
    if (!q) return;
    setActiveQuestionId(q.id);
    setMentionHint(null);
    const firstVerse = q.linkedVerses[0];
    if (firstVerse && verseRefs.current[firstVerse]) {
      verseRefs.current[firstVerse]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleCiteVerse = (v: BibleVerse) => {
    if (!activeQuestion || isChapterLocked) return;
    addCitation(activeQuestion.id, {
      id: `${chapter.id}-${v.verse}-${Date.now()}`,
      chapterId: chapter.id,
      book: chapter.book,
      chapter: chapter.chapter,
      verse: v.verse,
      text: v.vi.length > 96 ? `${v.vi.slice(0, 96).trim()}…` : v.vi,
    });
    if (!highlights[`${chapter.id}:${v.verse}`]) {
      toggleHighlight(chapter.id, v.verse);
    }
    flashSaved();
    if (window.innerWidth < 768) {
      setMobileTab('questions');
    }
  };

  const handleAnswerChange = (
    questionId: string,
    nextText: string,
    cursorIndex: number,
  ) => {
    updateAnswerText(questionId, nextText);
    flashSaved();

    const token = extractMentionToken(nextText, cursorIndex);
    if (token) {
      const match = findVerseByMention(token.token, BIBLE_CHAPTERS, chapter.id);
      if (match) {
        setMentionHint({
          questionId,
          verse: match.verse,
          text: match.text,
          start: token.start,
          end: token.end,
        });
        return;
      }
    }
    setMentionHint(null);
  };

  const acceptMentionHint = () => {
    if (!mentionHint) return;
    const match = BIBLE_CHAPTERS.find((c) => c.id === chapter.id)?.verses.find(
      (v) => v.verse === mentionHint.verse,
    );
    const current = answers[mentionHint.questionId]?.text ?? '';
    const cleaned = (current.slice(0, mentionHint.start) + current.slice(mentionHint.end)).trimEnd();
    updateAnswerText(mentionHint.questionId, cleaned);
    if (match) {
      addCitation(mentionHint.questionId, {
        id: `${chapter.id}-${match.verse}-${Date.now()}`,
        chapterId: chapter.id,
        book: chapter.book,
        chapter: chapter.chapter,
        verse: match.verse,
        text: match.vi.length > 96 ? `${match.vi.slice(0, 96).trim()}…` : match.vi,
      });
    }
    setMentionHint(null);
    flashSaved();
  };

  const cycleTranslation = () => {
    setTranslation(
      translation === 'vi' ? 'en' : translation === 'en' ? 'parallel' : 'vi',
    );
  };

  const selectChapter = (id: string) => {
    setActiveChapterId(id);
    setSearchParams({ chapter: id });
    const firstQ = STUDY_QUESTIONS.find((q) => q.chapterId === id);
    if (firstQ) setActiveQuestionId(firstQ.id);
    setShowResults(false);
    setPickerOpen(false);
  };

  const biblePane = (
    <div
      className="h-full overflow-y-auto px-6 sm:px-10 md:px-14 py-10 sm:py-14"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <div className="max-w-[62ch] mx-auto">
        <h1
          className="font-serif-bible text-3xl sm:text-[38px] font-semibold tracking-tight mb-9"
          style={{ color: 'var(--text-primary)' }}
        >
          {chapter.book} {chapter.chapter}
        </h1>

        <div className="space-y-5">
          {chapter.verses.map((v) => {
            const isHighlighted = Boolean(highlights[`${chapter.id}:${v.verse}`]);
            const isLinked = linkedVerseSet.has(v.verse);

            return (
              <div
                key={v.verse}
                ref={(el) => {
                  verseRefs.current[v.verse] = el;
                }}
                className="group relative pl-4 transition-colors duration-200"
              >
                {/* Thin vertical bronze tether connecting active flashcard */}
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1 bottom-1 w-[2px] rounded-full transition-opacity duration-200"
                  style={{
                    backgroundColor: 'var(--accent)',
                    opacity: isLinked ? 1 : 0,
                  }}
                />

                {/* Single subtle + Trích dẫn pill (hidden once submitted read-only) */}
                {!isChapterLocked && (
                  <button
                    type="button"
                    onClick={() => handleCiteVerse(v)}
                    className="absolute -top-6 right-0 z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border opacity-85 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent)',
                      boxShadow: 'var(--shadow-card)',
                    }}
                  >
                    <Plus size={11} strokeWidth={2.2} />
                    Trích dẫn
                  </button>
                )}

                {translation !== 'en' && (
                  <p
                    onClick={() => toggleHighlight(chapter.id, v.verse)}
                    title="Bấm để highlight câu này"
                    className="font-serif-bible text-[19px] leading-[1.75] cursor-pointer transition-colors"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <sup
                      className="font-ui text-[0.65em] mr-1.5 select-none"
                      style={{ color: 'var(--text-subtle)' }}
                    >
                      {v.verse}
                    </sup>
                    <span className={isHighlighted ? 'ink-highlight' : ''}>{v.vi}</span>
                  </p>
                )}

                {translation === 'en' && (
                  <p
                    onClick={() => toggleHighlight(chapter.id, v.verse)}
                    className="font-serif-bible text-[19px] leading-[1.72] cursor-pointer"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <sup
                      className="font-ui text-[0.65em] mr-1.5 select-none"
                      style={{ color: 'var(--text-subtle)' }}
                    >
                      {v.verse}
                    </sup>
                    <span className={isHighlighted ? 'ink-highlight' : ''}>{v.en}</span>
                  </p>
                )}

                {translation === 'parallel' && (
                  <p
                    className="font-serif-bible italic text-[14.5px] leading-[1.6] mt-1.5 pl-4"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {v.en}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const ans = activeQuestion ? answers[activeQuestion.id] : undefined;

  const flashcardPane = (
    <div
      className="h-full overflow-y-auto px-6 sm:px-9 md:px-11 py-10 sm:py-12 flex flex-col justify-center"
      style={{ backgroundColor: 'var(--bg-panel)' }}
    >
      <div className="w-full max-w-[470px] mx-auto space-y-5">
        {/* Progress Header */}
        <div className="flex items-center justify-between gap-3">
          <span
            className="font-mono-ref text-[11px] font-medium tracking-[0.12em] uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Thẻ {activeIdx + 1} / {chapterQuestions.length}
          </span>

          <div className="flex items-center gap-1.5 flex-1 max-w-[140px]">
            {chapterQuestions.map((q, idx) => {
              const answered = isQuestionAnswered(q, answers[q.id]);
              const isCurrent = idx === activeIdx;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => goToCard(idx)}
                  aria-label={`Chuyển tới thẻ ${idx + 1}`}
                  className="h-1.5 flex-1 rounded-full transition-all cursor-pointer"
                  style={{
                    backgroundColor: isCurrent
                      ? 'var(--accent)'
                      : answered
                        ? 'var(--sage)'
                        : 'var(--border-subtle)',
                  }}
                />
              );
            })}
          </div>

          <span
            className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap"
            style={{
              backgroundColor: doneCount === chapterQuestions.length ? 'var(--sage-soft)' : 'var(--bg-card)',
              color: doneCount === chapterQuestions.length ? 'var(--sage)' : 'var(--text-muted)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {doneCount}/{chapterQuestions.length} hoàn thành
          </span>
        </div>

        {/* Stacked Physical Flashcard Deck */}
        {activeQuestion && (
          <div className="relative pt-1 pb-4">
            <div
              aria-hidden="true"
              className="absolute inset-x-4 top-3 bottom-0 rounded-3xl border transition-transform duration-300"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                opacity: 0.45,
                transform: 'rotate(-1.5deg)',
              }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-2 top-2 bottom-2 rounded-3xl border transition-transform duration-300"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                opacity: 0.72,
                transform: 'rotate(1deg)',
              }}
            />

            <InteractiveQuestionCard
              question={activeQuestion}
              answer={ans}
              refPrefix={chapter.book}
              savedState={savedState}
              feedbackMode="deferred"
              readOnly={isChapterLocked}
              mentionGuide={`Gõ @${chapter.chapter}:17 hoặc bấm + Trích dẫn bên trái`}
              mentionHint={
                mentionHint && mentionHint.questionId === activeQuestion.id
                  ? {
                      label: `${chapter.book} ${chapter.chapter}:${mentionHint.verse}`,
                      excerpt: `${mentionHint.text.slice(0, 62)}…`,
                      onAccept: acceptMentionHint,
                    }
                  : null
              }
              onTextChange={(nextText, cursor) =>
                handleAnswerChange(activeQuestion.id, nextText, cursor)
              }
              onOptionsChange={(ids) => {
                setAnswerOptions(activeQuestion.id, ids);
                flashSaved();
              }}
              onClozeChange={(filled) => {
                setAnswerCloze(activeQuestion.id, filled);
                flashSaved();
              }}
              onRemoveCitation={(citeId) => {
                removeCitation(activeQuestion.id, citeId);
                flashSaved();
              }}
            />
          </div>
        )}

        {/* Deck Navigation */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={activeIdx === 0}
            onClick={() => goToCard(activeIdx - 1)}
            className="tactile-pill inline-flex items-center gap-1.5 text-[13px] font-medium px-4 py-2 rounded-full cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            style={{ color: 'var(--text-primary)' }}
          >
            <ArrowLeft size={14} strokeWidth={2} />
            Thẻ trước
          </button>

          <div className="flex items-center gap-2">
            {chapterQuestions.map((q, idx) => {
              const isCurrent = idx === activeIdx;
              const answered = isQuestionAnswered(q, answers[q.id]);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => goToCard(idx)}
                  aria-label={`Thẻ ${idx + 1}`}
                  className="rounded-full transition-all cursor-pointer"
                  style={{
                    width: isCurrent ? 10 : 7,
                    height: isCurrent ? 10 : 7,
                    backgroundColor: isCurrent
                      ? 'var(--accent)'
                      : answered
                        ? 'var(--sage)'
                        : 'var(--border-subtle)',
                  }}
                />
              );
            })}
          </div>

          {activeIdx < chapterQuestions.length - 1 ? (
            <button
              type="button"
              onClick={() => goToCard(activeIdx + 1)}
              className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
            >
              Thẻ tiếp
              <ArrowRight size={14} strokeWidth={2} />
            </button>
          ) : doneCount < chapterQuestions.length ? (
            <button
              type="button"
              onClick={() => {
                const firstMissingIdx = chapterQuestions.findIndex(
                  (q) => !isQuestionAnswered(q, answers[q.id]),
                );
                if (firstMissingIdx !== -1) goToCard(firstMissingIdx);
              }}
              className="tactile-pill inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-4 py-2 rounded-full cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              title="Hoàn thành tất cả thẻ câu hỏi để mở khóa Video"
            >
              <Lock size={12} strokeWidth={2} />
              Còn {chapterQuestions.length - doneCount} thẻ để mở Video
            </button>
          ) : isChapterLocked ? (
            <button
              type="button"
              onClick={() => {
                const lesson = ROADMAP_LESSONS.find((l) => l.chapterId === chapter.id);
                if (lesson) {
                  setActiveVideoId(lesson.videoId);
                  navigate(`/video?id=${lesson.videoId}`);
                } else {
                  navigate('/video');
                }
              }}
              className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
            >
              <Play size={13} strokeWidth={2.2} />
              Tiếp: Xem video
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                submitStudyChapter(chapter.id);
                setShowResults(true);
              }}
              className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
            >
              Xem kết quả
              <ArrowRight size={14} strokeWidth={2} />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const rightPane = showResults ? (
    <StudyResultsView
      title="Tổng kết quan sát"
      refPrefix={chapter.book}
      questions={chapterQuestions}
      answers={answers}
      primaryActionLabel="Tiếp: Xem video"
      primaryActionIcon={<Play size={13} strokeWidth={2.2} />}
      reflectionNote="Câu tự luận Quan sát này sẽ được chấm điểm thủ công và mang sang trang Video làm cầu nối."
      onFocusQuestion={(q) => {
        const verses = (q as StudyQuestion).linkedVerses ?? [];
        const firstVerse = verses[0];
        if (firstVerse && verseRefs.current[firstVerse]) {
          verseRefs.current[firstVerse]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }}
      onPrimaryAction={() => {
        const lesson = ROADMAP_LESSONS.find((l) => l.chapterId === chapter.id);
        if (lesson) {
          setActiveVideoId(lesson.videoId);
          navigate(`/video?id=${lesson.videoId}`);
        } else {
          navigate('/video');
        }
      }}
    />
  ) : (
    flashcardPane
  );

  return (
    <div className="h-screen flex flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Chapter Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setPickerOpen((o) => !o)}
                className="inline-flex items-center gap-1 text-[12.5px] font-medium px-2 py-1 rounded-md cursor-pointer hover:opacity-80 whitespace-nowrap"
                style={{ color: 'var(--text-primary)' }}
              >
                {chapter.book} {chapter.chapter}
                <ChevronDown size={13} strokeWidth={1.8} />
              </button>
              {pickerOpen && (
                <div
                  className="absolute right-0 mt-1.5 w-48 rounded-xl border py-1 z-40"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-subtle)',
                    boxShadow: 'var(--shadow-popover)',
                  }}
                >
                  {BIBLE_CHAPTERS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => selectChapter(c.id)}
                      className="w-full text-left px-3 py-2 text-[13px] cursor-pointer hover:opacity-80 transition-opacity"
                      style={{
                        color: c.id === chapter.id ? 'var(--accent)' : 'var(--text-primary)',
                        fontWeight: c.id === chapter.id ? 600 : 400,
                      }}
                    >
                      {c.book} {c.chapter} — <span style={{ color: 'var(--text-muted)' }}>{c.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Translation Toggle */}
            <button
              type="button"
              onClick={cycleTranslation}
              className="font-mono-ref text-[11px] font-medium px-2 py-0.5 rounded-full cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-panel)' }}
              title="Đổi bản dịch: VI / EN / Song song"
            >
              {translation === 'parallel' ? 'VI/EN' : translation.toUpperCase()}
            </button>
          </div>
        }
      />

      {/* Desktop Resizable Split Pane */}
      <div className="hidden md:flex flex-1 min-h-0">
        <PanelGroup direction="horizontal" autoSaveId="bible-study-split">
          <Panel defaultSize={54} minSize={38} maxSize={70}>
            {biblePane}
          </Panel>
          <PanelResizeHandle
            className="w-[1px] transition-colors hover:w-[3px] cursor-col-resize"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          />
          <Panel defaultSize={46} minSize={30}>
            {rightPane}
          </Panel>
        </PanelGroup>
      </div>

      {/* Mobile Top Segmented Switch + Scrollable Pane (clears MobileBottomNav) */}
      <div className="flex md:hidden flex-1 min-h-0 flex-col pb-14">
        <div
          className="px-4 py-2 border-b shrink-0"
          style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="grid grid-cols-2 p-1 rounded-full text-[12.5px] font-semibold"
            style={{ backgroundColor: 'var(--bg-panel)' }}
          >
            <button
              type="button"
              onClick={() => setMobileTab('bible')}
              className="py-1.5 rounded-full transition-colors cursor-pointer"
              style={{
                backgroundColor: mobileTab === 'bible' ? 'var(--bg-card)' : 'transparent',
                color: mobileTab === 'bible' ? 'var(--text-primary)' : 'var(--text-muted)',
                boxShadow: mobileTab === 'bible' ? 'var(--shadow-card)' : 'none',
              }}
            >
              Kinh Thánh
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('questions')}
              className="py-1.5 rounded-full transition-colors cursor-pointer"
              style={{
                backgroundColor: mobileTab === 'questions' ? 'var(--bg-card)' : 'transparent',
                color: mobileTab === 'questions' ? 'var(--accent)' : 'var(--text-muted)',
                boxShadow: mobileTab === 'questions' ? 'var(--shadow-card)' : 'none',
              }}
            >
              Thẻ hỏi ({doneCount}/{chapterQuestions.length})
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0">{mobileTab === 'bible' ? biblePane : rightPane}</div>
      </div>
    </div>
  );
}
