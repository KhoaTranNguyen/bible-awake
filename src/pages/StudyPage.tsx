import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { ArrowLeft, ArrowRight, ChevronDown, Lock, Play, Plus, RotateCcw } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { InteractiveQuestionCard } from '../components/InteractiveQuestionCard';
import { StudyResultsView } from '../components/StudyResultsView';
import { BIBLE_CHAPTERS, ROADMAP_LESSONS, STUDY_QUESTIONS } from '../data/seedData';
import { useAppStore } from '../store/useAppStore';
import {
  getAllMergedLessons,
  getEffectiveStudyQuestions,
  useAdminStore,
  type LessonDraftOverride,
} from '../store/useAdminStore';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import {
  fetchPassageSegments,
  normalizePassages,
  type PassageSegment,
} from '../lib/bibleCatalog';
import { ensureLessonProgressLoaded } from '../lib/progressSync';
import { extractMentionToken, findVerseByMention } from '../lib/bibleRef';
import {
  buildSubmissionSnapshot,
  canBypassLessonLock,
  computeQuestionPoints,
  formatPoints,
  getCurriculumLessonProgress,
  isAssignedModLesson,
  isLessonStageEnded,
  isQuestionAnswered,
} from '../lib/progress';
import type { BibleChapter, BibleVerse, StudyQuestion } from '../types';

function extractChapterNumber(passageRef: string | null | undefined, book: string): number {
  if (!passageRef) return 0;
  const raw = passageRef.replace(book, '').trim();
  const num = Number.parseInt(raw, 10);
  return Number.isInteger(num) && num > 0 ? num : 0;
}

export function StudyPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    translation,
    setTranslation,
    activeLessonId,
    setActiveLessonId,
    activeChapterId,
    setActiveChapterId,
    activeQuestionId,
    setActiveQuestionId,
    setActiveVideoId,
    highlights,
    toggleHighlight,
    answers,
    videoAnswers,
    completedVideoIds,
    submittedStudyChapterIds,
    submitStudyChapter,
    resetStudyChapter,
    submissionSnapshots,
    updateAnswerText,
    setAnswerOptions,
    setAnswerCloze,
    addCitation,
    removeCitation,
    profile,
  } = useAppStore();

  const [mobileTab, setMobileTab] = useState<'bible' | 'questions'>('bible');
  const [savedState, setSavedState] = useState<'saved' | 'saving'>('saved');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [focusedVerse, setFocusedVerse] = useState<number | null>(null);
  const [citeToast, setCiteToast] = useState<string | null>(null);
  const citeToastTimerRef = useRef<number | null>(null);
  const [mentionHint, setMentionHint] = useState<{
    questionId: string;
    chapter: (typeof BIBLE_CHAPTERS)[number];
    verse: number;
    text: string;
    start: number;
    end: number;
  } | null>(null);

  const verseRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const bibleScrollRef = useRef<HTMLDivElement | null>(null);
  const bibleScrollTopRef = useRef(0);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (citeToastTimerRef.current) window.clearTimeout(citeToastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const lessonParam = searchParams.get('lesson');
    const ch = searchParams.get('chapter');
    if (lessonParam) {
      setActiveLessonId(lessonParam);
    }
    if (ch && BIBLE_CHAPTERS.some((c) => c.id === ch)) {
      setActiveChapterId(ch);
      const firstQ = STUDY_QUESTIONS.find((q) => q.chapterId === ch);
      if (firstQ) setActiveQuestionId(firstQ.id);
    }
    if (lessonParam || ch) {
      setShowResults(false);
      setMentionHint(null);
      setFocusedVerse(null);
    }
  }, [searchParams, setActiveLessonId, setActiveChapterId, setActiveQuestionId]);

  useEffect(() => {
    if (mobileTab !== 'bible') return;
    const saved = bibleScrollTopRef.current;
    if (saved <= 0) return;
    requestAnimationFrame(() => {
      if (bibleScrollRef.current) {
        bibleScrollRef.current.scrollTop = saved;
      }
    });
  }, [mobileTab]);

  const overrides = useAdminStore((s) => s.overrides);
  const customLessons = useAdminStore((s) => s.customLessons);
  const ownerGroupEmails = useAdminStore((s) => s.ownerGroupEmails);
  const stageIntroOverrides = useAdminStore((s) => s.stageIntroOverrides);
  const hydrateOverrides = useAdminStore((s) => s.hydrateOverrides);

  useEffect(() => {
    if (!isAwsApiConfigured) return;
    let cancelled = false;
    const req = auth.isStaff ? awsApi.listAdminLessons() : awsApi.listLessons();
    req
      .then((res) => {
        if (cancelled) return;
        const map: Record<string, LessonDraftOverride> = {};
        for (const raw of (res.lessons ?? []) as Array<Record<string, unknown>>) {
          const id = typeof raw.id === 'string' ? raw.id : null;
          if (!id) continue;
          const updatedAt =
            typeof raw.updatedAt === 'string'
              ? Date.parse(raw.updatedAt) || 0
              : typeof raw.updatedAt === 'number'
                ? raw.updatedAt
                : 0;
          map[id] = { ...(raw as LessonDraftOverride), updatedAt };
        }
        if (Object.keys(map).length > 0) hydrateOverrides(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [auth.isStaff, hydrateOverrides]);

  const mergedLessons = useMemo(
    () => getAllMergedLessons(overrides, customLessons, ownerGroupEmails),
    [overrides, customLessons, ownerGroupEmails],
  );
  const lessonParam = searchParams.get('lesson');
  const activeLesson = useMemo(() => {
    if (lessonParam) {
      return mergedLessons.find((l) => l.id === lessonParam);
    }
    return (
      mergedLessons.find((l) => l.id === activeLessonId) ??
      mergedLessons.find((l) => l.chapterId === activeChapterId)
    );
  }, [lessonParam, mergedLessons, activeLessonId, activeChapterId]);

  useEffect(() => {
    if (!activeLesson?.id) return;
    void ensureLessonProgressLoaded({
      lessonId: activeLesson.id,
      chapterId: activeLesson.chapterId || undefined,
    });
  }, [activeLesson?.id, activeLesson?.chapterId]);

  const staticChapter = useMemo(() => {
    const targetChId = activeLesson?.chapterId ?? (lessonParam ? null : activeChapterId);
    if (!targetChId) return undefined;
    return BIBLE_CHAPTERS.find((c) => c.id === targetChId);
  }, [activeLesson?.chapterId, lessonParam, activeChapterId]);

  const effectivePassages = useMemo(
    () => (activeLesson ? normalizePassages(activeLesson) : []),
    [activeLesson],
  );
  const hasExplicitPassages = Boolean(
    activeLesson?.passages && activeLesson.passages.length > 0,
  );
  const dynamicBook = !staticChapter ? activeLesson?.book : undefined;
  const dynamicPassageRef = !staticChapter ? activeLesson?.passageRef : undefined;
  const dynamicChapterNum = useMemo(
    () => (dynamicBook && dynamicPassageRef ? extractChapterNumber(dynamicPassageRef, dynamicBook) : 0),
    [dynamicBook, dynamicPassageRef],
  );

  const [dynamicChapter, setDynamicChapter] = useState<BibleChapter | null>(null);
  const [dynamicSegments, setDynamicSegments] = useState<PassageSegment[]>([]);
  const [dynamicLoading, setDynamicLoading] = useState(false);
  const [dynamicError, setDynamicError] = useState<string | null>(null);

  const passagesKey = useMemo(() => JSON.stringify(effectivePassages), [effectivePassages]);

  useEffect(() => {
    if (!hasExplicitPassages && (staticChapter || effectivePassages.length === 0)) {
      setDynamicChapter(null);
      setDynamicSegments([]);
      setDynamicError(null);
      setDynamicLoading(false);
      return;
    }
    if (effectivePassages.length === 0) {
      setDynamicChapter(null);
      setDynamicSegments([]);
      setDynamicError(null);
      setDynamicLoading(false);
      return;
    }
    let cancelled = false;
    setDynamicLoading(true);
    setDynamicError(null);
    fetchPassageSegments(effectivePassages)
      .then((segments) => {
        if (cancelled) return;
        setDynamicSegments(segments);
        const first = segments[0];
        if (first) {
          setDynamicChapter({
            id: first.segmentKey,
            book: first.book,
            chapter: first.chapter,
            title: activeLesson?.topic || first.label,
            verses: first.verses.map((v) => ({ verse: v.verse, vi: v.vi, en: v.en || '' })),
          });
        } else {
          setDynamicChapter(null);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setDynamicChapter(null);
        setDynamicSegments([]);
        setDynamicError(err instanceof Error ? err.message : 'Không tải được văn bản Kinh Thánh.');
      })
      .finally(() => {
        if (!cancelled) setDynamicLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasExplicitPassages, staticChapter, passagesKey, activeLesson?.topic]);

  const passageSegments: PassageSegment[] = useMemo(() => {
    if (dynamicSegments.length > 0) return dynamicSegments;
    if (staticChapter) {
      return [
        {
          id: staticChapter.id,
          book: staticChapter.book,
          apiCode: staticChapter.id.split('-')[0]?.toUpperCase() || staticChapter.book,
          chapter: staticChapter.chapter,
          segmentKey: staticChapter.id,
          label: `${staticChapter.book} ${staticChapter.chapter}`,
          verses: staticChapter.verses,
        },
      ];
    }
    return [];
  }, [dynamicSegments, staticChapter]);

  const hasNoPassageSelected = Boolean(
    activeLesson &&
      !hasExplicitPassages &&
      !staticChapter &&
      (!dynamicBook || !dynamicPassageRef || dynamicChapterNum < 1),
  );
  const chapter: BibleChapter =
    staticChapter ??
    dynamicChapter ?? {
      id: activeLesson?.chapterId || activeLesson?.id || 'empty',
      book: activeLesson?.book || 'Chưa chọn sách',
      chapter: dynamicChapterNum > 0 ? dynamicChapterNum : 0,
      title: activeLesson?.topic || 'Chưa chọn đoạn Kinh Thánh',
      verses: [],
    };
  const viewer = {
    role:
      (auth.role === 'admin' || auth.role === 'mod') && auth.adminPreviewAsLearner
        ? ('learner' as const)
        : auth.role,
    name: auth.name,
  };
  const isStageEnded =
    Boolean(activeLesson) &&
    !canBypassLessonLock(activeLesson, viewer) &&
    isLessonStageEnded(activeLesson?.stage, stageIntroOverrides, mergedLessons);
  const isChapterLocked = submittedStudyChapterIds.includes(chapter.id) || isStageEnded;
  const isStaffPreview =
    (viewer.role === 'admin' || viewer.role === 'mod') &&
    searchParams.get('preview') === '1';
  const activeLessonProgress = activeLesson
    ? getCurriculumLessonProgress(
        activeLesson,
        answers,
        completedVideoIds,
        undefined,
        viewer,
        overrides,
        mergedLessons,
        videoAnswers,
      )
    : null;
  const isCurrentStudyLocked = Boolean(
    activeLesson && activeLessonProgress && !activeLessonProgress.unlocked && !isStaffPreview,
  );
  const linkedLesson =
    activeLesson ??
    mergedLessons.find((l) => l.chapterId === chapter.id) ??
    ROADMAP_LESSONS.find((l) => l.chapterId === chapter.id);
  const canEditLesson =
    auth.role === 'admin' ||
    isAssignedModLesson(activeLesson, {
      role: auth.role,
      name: auth.name,
      email: auth.email,
      ownerGroupEmails,
    });
  const chapterQuestions = useMemo(
    () => getEffectiveStudyQuestions(chapter.id, linkedLesson?.id, overrides),
    [chapter.id, linkedLesson?.id, overrides],
  );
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
    if (citeToastTimerRef.current) window.clearTimeout(citeToastTimerRef.current);
    setCiteToast(`Đã trích dẫn ${chapter.book} ${chapter.chapter}:${v.verse}`);
    citeToastTimerRef.current = window.setTimeout(() => setCiteToast(null), 1800);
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
          chapter: match.chapter,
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
    const targetChapter = mentionHint.chapter;
    const match = targetChapter.verses.find((v) => v.verse === mentionHint.verse);
    const current = answers[mentionHint.questionId]?.text ?? '';
    const cleaned = (current.slice(0, mentionHint.start) + current.slice(mentionHint.end)).trimEnd();
    updateAnswerText(mentionHint.questionId, cleaned);
    if (match) {
      addCitation(mentionHint.questionId, {
        id: `${targetChapter.id}-${match.verse}-${Date.now()}`,
        chapterId: targetChapter.id,
        book: targetChapter.book,
        chapter: targetChapter.chapter,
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

  const biblePane = (
    <div
      ref={bibleScrollRef}
      onScroll={(e) => {
        if (mobileTab === 'bible') {
          bibleScrollTopRef.current = e.currentTarget.scrollTop;
        }
      }}
      className="h-full overflow-y-auto px-6 sm:px-10 md:px-14 py-10 sm:py-14"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <div className="max-w-[62ch] mx-auto">
        <h1
          className="font-serif-bible text-3xl sm:text-[38px] font-semibold tracking-tight mb-9"
          style={{ color: 'var(--text-primary)' }}
        >
          {hasNoPassageSelected
            ? activeLesson?.topic || 'Chưa chọn đoạn Kinh Thánh'
            : chapter.chapter > 0
              ? `${chapter.book} ${chapter.chapter}`
              : chapter.book}
        </h1>

        {citeToast && (
          <div
            className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 md:bottom-6 z-40 px-3.5 py-1.5 rounded-full text-[12px] font-medium border pointer-events-none"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
              boxShadow: 'var(--shadow-popover)',
            }}
          >
            {citeToast}
          </div>
        )}

        {hasNoPassageSelected ? (
          <div
            className="rounded-3xl border border-dashed p-8 text-center space-y-3"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              Chưa chọn đoạn Kinh Thánh cho bài này
            </p>
            <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
              Nội dung phần này hiện chưa được biên soạn.
            </p>
            {canEditLesson && activeLesson && (
              <button
                type="button"
                onClick={() => navigate(`/admin?view=editor&lesson=${activeLesson.id}&tab=info`)}
                className="tactile-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold cursor-pointer"
              >
                Mở trình biên soạn
              </button>
            )}
          </div>
        ) : dynamicLoading ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Đang tải văn bản Kinh Thánh...
          </p>
        ) : dynamicError ? (
          <div
            className="rounded-2xl border p-5 text-[13px]"
            style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)', color: 'var(--accent)' }}
          >
            {dynamicError}
          </div>
        ) : (
        <div className="space-y-6">
          {passageSegments.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 pb-1">
              {passageSegments.map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => {
                    const el = document.getElementById(`seg-${seg.id}`);
                    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="text-[11.5px] font-semibold px-2.5 py-1 rounded-full border cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent)',
                  }}
                >
                  {seg.label}
                </button>
              ))}
            </div>
          )}

          {passageSegments.map((seg, segIdx) => (
            <div
              key={seg.id}
              id={`seg-${seg.id}`}
              className={segIdx > 0 ? 'pt-5 border-t space-y-5' : 'space-y-5'}
              style={segIdx > 0 ? { borderColor: 'var(--border-subtle)' } : undefined}
            >
              {passageSegments.length > 1 && (
                <div className="flex items-center gap-2">
                  <span
                    className="font-mono-ref text-[11px] font-semibold uppercase tracking-[0.12em] px-2.5 py-1 rounded-full border"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent)',
                    }}
                  >
                    {seg.label}
                  </span>
                </div>
              )}

              {seg.verses.map((v) => {
                const isHighlighted = Boolean(highlights[`${seg.segmentKey}:${v.verse}`]);
                const isLinked = segIdx === 0 && linkedVerseSet.has(v.verse);
                const focusKey = `${seg.segmentKey}:${v.verse}`;
                const isFocused = focusedVerse === v.verse && segIdx === 0;

                return (
                  <div
                    key={focusKey}
                    ref={
                      segIdx === 0
                        ? (el) => {
                            verseRefs.current[v.verse] = el;
                          }
                        : undefined
                    }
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

                    {translation !== 'en' && (
                      <p
                        onClick={() => {
                          toggleHighlight(seg.segmentKey, v.verse);
                          setFocusedVerse((prev) => (prev === v.verse ? null : v.verse));
                        }}
                        title="Bấm để đánh dấu câu này"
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
                        onClick={() => {
                          toggleHighlight(seg.segmentKey, v.verse);
                          setFocusedVerse((prev) => (prev === v.verse ? null : v.verse));
                        }}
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

                    {/* Contextual inline + Trích dẫn pill (desktop hover or active mobile tap; never overlaps previous verse) */}
                    {!isChapterLocked && (
                      <div
                        className={`mt-1 flex justify-end transition-opacity ${
                          isFocused
                            ? 'opacity-100'
                            : 'hidden md:flex md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCiteVerse(v);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer hover:opacity-85"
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
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        )}
      </div>
    </div>
  );

  const ans = activeQuestion ? answers[activeQuestion.id] : undefined;

  const handleResetStudy = () => {
    if (
      !window.confirm(
        'Khôi phục phần Quan sát của bài này để làm lại từ đầu? Câu trả lời hiện tại của bạn sẽ bị xóa.',
      )
    ) {
      return;
    }
    resetStudyChapter(
      chapter.id,
      chapterQuestions.map((q) => q.id),
    );
    setShowResults(false);
    if (chapterQuestions[0]?.id) setActiveQuestionId(chapterQuestions[0].id);
    setSavedState('saved');
  };

  const flashcardPane = chapterQuestions.length === 0 ? (
    <div
      className="h-full overflow-y-auto px-6 sm:px-9 md:px-11 py-10 sm:py-12 flex items-center justify-center"
      style={{ backgroundColor: 'var(--bg-panel)' }}
    >
      <div
        className="w-full max-w-[440px] rounded-3xl border border-dashed p-8 text-center space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <p className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
          Chưa có câu hỏi cho bài này
        </p>
        <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
          Nội dung phần này hiện chưa được biên soạn.
        </p>
        {canEditLesson && linkedLesson && (
          <button
            type="button"
            onClick={() => navigate(`/admin?view=editor&lesson=${linkedLesson.id}&tab=questions`)}
            className="tactile-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold cursor-pointer"
          >
            Mở trình biên soạn
          </button>
        )}
      </div>
    </div>
  ) : (
    <div
      className="h-full overflow-y-auto px-6 sm:px-9 md:px-11 py-10 sm:py-12 flex flex-col"
      style={{ backgroundColor: 'var(--bg-panel)' }}
    >
      <div className="w-full max-w-[470px] mx-auto my-auto space-y-5">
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

        {/* Staff-only quick reset */}
        {auth.isStaff && (submittedStudyChapterIds.includes(chapter.id) || doneCount > 0) && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={handleResetStudy}
              className="tactile-pill inline-flex items-center gap-1.5 text-[11.5px] font-medium px-3 py-1 rounded-full cursor-pointer whitespace-nowrap"
              style={{ color: 'var(--text-muted)' }}
              title="Chỉ Admin/Mod thấy nút này để làm lại bài thử nghiệm"
            >
              <RotateCcw size={12} strokeWidth={2.1} />
              Làm lại từ đầu
            </button>
          </div>
        )}

        {/* Stage-ended read-only banner */}
        {isStageEnded && (
          <div
            className="rounded-2xl border px-3.5 py-2.5 text-[12px] font-medium flex items-center gap-2"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
            }}
          >
            <Lock size={13} strokeWidth={2.2} style={{ color: 'var(--accent)' }} />
            <span>
              Chặng {activeLesson?.stage} đã kết thúc — chế độ <strong>chỉ xem lại</strong> (không điền/sửa câu trả lời).
            </span>
          </div>
        )}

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
              pointsLabel={
                activeQuestion
                  ? `${formatPoints(computeQuestionPoints(chapterQuestions, 'study')[activeQuestion.id]?.points ?? 0)}đ`
                  : undefined
              }
              mentionGuide={`Gõ @${chapter.chapter}:17 hoặc bấm + Trích dẫn bên trái`}
              mentionHint={
                mentionHint && mentionHint.questionId === activeQuestion.id
                  ? {
                      label: `${mentionHint.chapter.book} ${mentionHint.chapter.chapter}:${mentionHint.verse}`,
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
          ) : isChapterLocked ? (
            <button
              type="button"
              onClick={() => {
                if (linkedLesson) {
                  setActiveVideoId(linkedLesson.videoId);
                  navigate(`/video?lesson=${linkedLesson.id}&id=${linkedLesson.videoId}`);
                } else {
                  navigate('/video');
                }
              }}
              className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
            >
              <Play size={13} strokeWidth={2.2} />
              Xem video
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
              Còn {chapterQuestions.length - doneCount} thẻ nữa
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                const snapshot = buildSubmissionSnapshot({
                  kind: 'study',
                  targetId: chapter.id,
                  lessonId: linkedLesson?.id,
                  questions: chapterQuestions,
                  answers,
                });
                submitStudyChapter(chapter.id, snapshot);
                setShowResults(true);
              }}
              className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
            >
              Xem tổng kết
              <ArrowRight size={14} strokeWidth={2} />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const studySnapshot = submissionSnapshots[`study:${chapter.id}`];
  const rightPane = showResults ? (
    <StudyResultsView
      title="Tổng kết quan sát"
      refPrefix={chapter.book}
      questions={studySnapshot?.questions ?? chapterQuestions}
      answers={studySnapshot?.answers ?? answers}
      submittedAt={studySnapshot?.submittedAt}
      scoringKind="study"
      primaryActionLabel="Xem video"
      primaryActionIcon={<Play size={13} strokeWidth={2.2} />}
      reflectionNote="Câu trả lời đã lưu. Tụi mình sẽ xem và phản hồi sớm — bạn cũng sẽ gặp lại ý này ở phần Video."
      onResetSubmission={auth.isStaff ? handleResetStudy : undefined}
      onFocusQuestion={(q) => {
        const verses = (q as StudyQuestion).linkedVerses ?? [];
        const firstVerse = verses[0];
        if (firstVerse && verseRefs.current[firstVerse]) {
          verseRefs.current[firstVerse]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }}
      onPrimaryAction={() => {
        if (linkedLesson) {
          setActiveVideoId(linkedLesson.videoId);
          navigate(`/video?lesson=${linkedLesson.id}&id=${linkedLesson.videoId}`);
        } else {
          navigate('/video');
        }
      }}
    />
  ) : (
    flashcardPane
  );

  return (
    <div className="h-dvh flex flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          isCurrentStudyLocked ? undefined : (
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
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setPickerOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    className="fixed top-14 left-3 right-3 md:absolute md:top-auto md:left-auto md:right-0 md:mt-1.5 md:w-[290px] max-h-[60dvh] overflow-y-auto rounded-xl border py-1 z-40"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-subtle)',
                      boxShadow: 'var(--shadow-popover)',
                    }}
                  >
                    {mergedLessons
                      .filter((l) => {
                        const prog = getCurriculumLessonProgress(
                          l,
                          answers,
                          completedVideoIds,
                          undefined,
                          viewer,
                          overrides,
                          mergedLessons,
                          videoAnswers,
                        );
                        return prog.unlocked;
                      })
                      .map((l) => {
                        const isCurrent = l.id === activeLesson?.id;
                        const labelRef = l.passageRef || l.book || `Bài ${l.index}`;
                        return (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => {
                              setPickerOpen(false);
                              setShowResults(false);
                              setActiveLessonId(l.id);
                              if (l.chapterId) setActiveChapterId(l.chapterId);
                              setSearchParams({ lesson: l.id });
                            }}
                            className="w-full text-left px-3.5 py-2.5 text-[13px] cursor-pointer hover:opacity-80 transition-opacity flex items-center justify-between gap-2"
                            style={{
                              color: isCurrent ? 'var(--accent)' : 'var(--text-primary)',
                              fontWeight: isCurrent ? 600 : 400,
                              backgroundColor: isCurrent ? 'var(--accent-soft)' : 'transparent',
                            }}
                          >
                            <span className="truncate">
                              {labelRef} —{' '}
                              <span style={{ color: 'var(--text-muted)' }}>{l.topic}</span>
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </>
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
          )
        }
      />

      {/* Friendly Lock Gate when learner tries to open a locked lesson directly */}
      {isCurrentStudyLocked && activeLesson && activeLessonProgress ? (
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-10 sm:py-16 pb-[calc(6rem+env(safe-area-inset-bottom))] flex flex-col items-center justify-center">
          <div
            className="w-full max-w-[460px] rounded-3xl border-[1.5px] p-7 sm:p-9 text-center space-y-5"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-popover)',
            }}
          >
            <div className="flex flex-col items-center gap-2">
              <div
                className="px-3.5 py-1.5 rounded-2xl border text-[12.5px] font-medium"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {activeLessonProgress.isDraft
                  ? 'Bài học này đang được biên soạn.'
                  : !activeLessonProgress.dateUnlocked
                    ? `Bài này sẽ mở sau: ${activeLessonProgress.label}`
                    : `Hoàn thành Bài ${activeLesson.index - 1} trước nha!`}
              </div>
              <PilgrimAvatar outfit={profile.outfit} size={118} />
            </div>

            <div className="space-y-1.5">
              <p
                className="inline-flex items-center gap-1.5 font-mono-ref text-[11px] uppercase tracking-[0.14em]"
                style={{ color: 'var(--accent)' }}
              >
                <Lock size={12} strokeWidth={2.2} />
                Bài học đang tạm khóa
              </p>
              <h1
                className="font-serif-bible text-2xl font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                Bài {activeLesson.index}: {activeLesson.topic}
              </h1>
              <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {activeLessonProgress.isDraft
                  ? 'Nội dung phần này hiện chưa được hoàn tất.'
                  : !activeLessonProgress.dateUnlocked
                    ? `Ngày mở khóa dự kiến: ${activeLesson.unlockDateDisplay}.`
                    : `Hãy hoàn thành cả phần Quan sát và Suy ngẫm & Áp dụng của Bài ${activeLesson.index - 1} để mở khóa bài này.`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="tactile-btn w-full inline-flex items-center justify-center gap-1.5 text-[13.5px] font-semibold px-5 py-2.5 rounded-full cursor-pointer"
            >
              Về lộ trình
              <ArrowRight size={15} strokeWidth={2} />
            </button>
          </div>
        </main>
      ) : (
      <>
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
      <div className="flex md:hidden flex-1 min-h-0 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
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
        <div className="flex-1 min-h-0 relative">
          <div className={mobileTab === 'bible' ? 'h-full block' : 'hidden'}>
            {biblePane}
          </div>
          <div className={mobileTab === 'questions' ? 'h-full block' : 'hidden'}>
            {rightPane}
          </div>
        </div>
      </div>
      </>
      )}
    </div>
  );
}
