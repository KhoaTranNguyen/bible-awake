import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { ChevronDown, Plus, X } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { BIBLE_CHAPTERS, STUDY_QUESTIONS } from '../data/seedData';
import { useAppStore } from '../store/useAppStore';
import {
  extractMentionToken,
  findVerseByMention,
  formatCitationLabel,
} from '../lib/bibleRef';
import type { BibleVerse } from '../types';

export function StudyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    translation,
    setTranslation,
    activeChapterId,
    setActiveChapterId,
    activeQuestionId,
    setActiveQuestionId,
    highlights,
    toggleHighlight,
    answers,
    updateAnswerText,
    addCitation,
    removeCitation,
  } = useAppStore();

  const [mobileTab, setMobileTab] = useState<'bible' | 'questions'>('bible');
  const [savedState, setSavedState] = useState<'saved' | 'saving'>('saved');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [mentionHint, setMentionHint] = useState<{
    questionId: string;
    verse: number;
    text: string;
    start: number;
    end: number;
  } | null>(null);

  const verseRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const saveTimerRef = useRef<number | null>(null);

  // Sync URL ?chapter= param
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
  const chapterQuestions = STUDY_QUESTIONS.filter((q) => q.chapterId === chapter.id);
  const activeQuestion =
    chapterQuestions.find((q) => q.id === activeQuestionId) ?? chapterQuestions[0];

  const linkedVerseSet = new Set(activeQuestion?.linkedVerses ?? []);

  const flashSaved = () => {
    setSavedState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSavedState('saved'), 420);
  };

  const handleSelectQuestion = (questionId: string, verses: number[]) => {
    setActiveQuestionId(questionId);
    const firstVerse = verses[0];
    if (firstVerse && verseRefs.current[firstVerse]) {
      verseRefs.current[firstVerse]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleCiteVerse = (v: BibleVerse) => {
    if (!activeQuestion) return;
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
                {/* Thin vertical bronze tether connecting active question */}
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1 bottom-1 w-[2px] rounded-full transition-opacity duration-200"
                  style={{
                    backgroundColor: 'var(--accent)',
                    opacity: isLinked ? 1 : 0,
                  }}
                />

                {/* Single subtle + Trích dẫn pill pushed cleanly above the line */}
                <button
                  type="button"
                  onClick={() => handleCiteVerse(v)}
                  className="absolute -top-6 right-0 z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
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

  const questionsPane = (
    <div
      className="h-full overflow-y-auto px-6 sm:px-9 md:px-12 py-10 sm:py-14"
      style={{ backgroundColor: 'var(--bg-panel)' }}
    >
      <div className="max-w-[52ch] mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>
            Câu hỏi
          </h2>
          <span
            className="inline-flex items-center gap-1.5 text-[12px]"
            style={{ color: 'var(--text-muted)' }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{
                backgroundColor: savedState === 'saving' ? 'var(--accent)' : 'var(--sage)',
              }}
            />
            {savedState === 'saving' ? 'Đang lưu...' : 'Đã lưu'}
          </span>
        </div>

        <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {chapterQuestions.map((q) => {
            const isOpen = activeQuestion?.id === q.id;
            const ans = answers[q.id];

            return (
              <article
                key={q.id}
                onClick={() => handleSelectQuestion(q.id, q.linkedVerses)}
                className="relative py-6 first:pt-0 pl-4 cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {/* Thin vertical bronze bar on active question */}
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-6 bottom-6 first:top-0 w-[2px] rounded-full transition-opacity duration-200"
                  style={{
                    backgroundColor: 'var(--accent)',
                    opacity: isOpen ? 1 : 0,
                  }}
                />

                <p
                  className="font-mono-ref text-[11px] mb-1.5"
                  style={{ color: isOpen ? 'var(--accent)' : 'var(--text-subtle)' }}
                >
                  {q.refLabel}
                </p>

                <h3
                  className="text-[15px] leading-relaxed font-medium"
                  style={{
                    color: isOpen ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  {q.prompt}
                </h3>

                {/* Embedded Bible Verse Citations */}
                {isOpen && ans?.citations?.length > 0 && (
                  <div className="mt-3.5 space-y-2">
                    {ans.citations.map((cite) => (
                      <div
                        key={cite.id}
                        className="relative pl-3.5 pr-7 py-2.5 rounded-r-md border-l-2"
                        style={{
                          backgroundColor: 'var(--bg-quote)',
                          borderColor: 'var(--accent)',
                        }}
                      >
                        <div
                          className="font-mono-ref text-[11px] mb-0.5"
                          style={{ color: 'var(--accent)' }}
                        >
                          {formatCitationLabel(cite.book, cite.chapter, cite.verse)}
                        </div>
                        <p
                          className="font-serif-bible italic text-[13.5px] leading-relaxed"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          “{cite.text}”
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeCitation(q.id, cite.id);
                            flashSaved();
                          }}
                          aria-label="Xóa trích dẫn"
                          className="absolute top-2 right-2 p-1 rounded opacity-45 hover:opacity-100 cursor-pointer"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <X size={13} strokeWidth={1.8} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {isOpen && (
                  <div className="mt-3 relative">
                    <textarea
                      value={ans?.text ?? ''}
                      onChange={(e) =>
                        handleAnswerChange(
                          q.id,
                          e.target.value,
                          e.target.selectionStart ?? e.target.value.length,
                        )
                      }
                      onClick={(e) => e.stopPropagation()}
                      rows={Math.max(3, Math.ceil((ans?.text?.length ?? 0) / 56))}
                      placeholder="Viết suy ngẫm..."
                      className="w-full resize-none bg-transparent outline-none text-[14.5px] leading-[1.7] placeholder:italic"
                      style={{ color: 'var(--text-primary)' }}
                    />

                    {/* Inline @3:17 mention picker */}
                    {mentionHint && mentionHint.questionId === q.id && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          acceptMentionHint();
                        }}
                        className="mt-1 w-full text-left px-3 py-2 rounded-xl border text-[12.5px] transition-colors cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--accent)',
                          color: 'var(--text-primary)',
                          boxShadow: 'var(--shadow-card)',
                        }}
                      >
                        <span className="font-mono-ref font-medium mr-2" style={{ color: 'var(--accent)' }}>
                          + {chapter.book} {chapter.chapter}:{mentionHint.verse}
                        </span>
                        <span className="font-serif-bible italic" style={{ color: 'var(--text-muted)' }}>
                          {mentionHint.text.slice(0, 68)}…
                        </span>
                      </button>
                    )}

                    <p
                      className="mt-2 text-[12px]"
                      style={{ color: 'var(--text-subtle)' }}
                    >
                      + Trích câu khác (bấm câu bên trái hoặc gõ <span className="font-mono-ref">@{chapter.chapter}:17</span>)
                    </p>
                  </div>
                )}

                {!isOpen && ans?.text && (
                  <p
                    className="mt-1.5 text-[13px] line-clamp-1"
                    style={{ color: 'var(--text-subtle)' }}
                  >
                    {ans.text}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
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
          <Panel defaultSize={56} minSize={38} maxSize={72}>
            {biblePane}
          </Panel>
          <PanelResizeHandle
            className="w-[1px] transition-colors hover:w-[3px] cursor-col-resize"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          />
          <Panel defaultSize={44} minSize={28}>
            {questionsPane}
          </Panel>
        </PanelGroup>
      </div>

      {/* Mobile Tabbed View */}
      <div className="flex md:hidden flex-1 min-h-0 flex-col">
        <div className="flex-1 min-h-0">{mobileTab === 'bible' ? biblePane : questionsPane}</div>
        <div
          className="h-12 border-t grid grid-cols-2 text-[13px] font-medium"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => setMobileTab('bible')}
            style={{
              color: mobileTab === 'bible' ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            Kinh Thánh
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('questions')}
            style={{
              color: mobileTab === 'questions' ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            Câu hỏi
          </button>
        </div>
      </div>
    </div>
  );
}
