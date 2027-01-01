import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { ArrowLeft, ArrowRight, Check, Lock, Pause, Play, Plus, RotateCcw, Sparkles, X } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { InteractiveQuestionCard } from '../components/InteractiveQuestionCard';
import { StudyResultsView } from '../components/StudyResultsView';
import { BIBLE_CHAPTERS, ROADMAP_LESSONS, VIDEO_LESSONS } from '../data/seedData';
import { fetchBibleChapterVi } from '../lib/bibleCatalog';
import { ensureLessonProgressLoaded } from '../lib/progressSync';
import { useAppStore } from '../store/useAppStore';
import {
  getAllMergedLessons,
  getEffectiveEndingCards,
  getEffectiveStudyQuestions,
  getEffectiveVideoQuestions,
  useAdminStore,
  type LessonDraftOverride,
} from '../store/useAdminStore';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import {
  buildSubmissionSnapshot,
  canBypassLessonLock,
  computeQuestionPoints,
  formatPoints,
  getCurriculumLessonProgress,
  getLessonProgress,
  getUnlockedVideos,
  isAssignedModLesson,
  isLessonStageEnded,
  isOptionalQuestion,
  isQuestionAnswered,
} from '../lib/progress';
import {
  extractYouTubeId,
  formatTimestamp,
  interpolateWords,
  parseSrtOrVtt,
} from '../lib/subtitleParser';
import type { SubtitleCue } from '../types';

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: string | HTMLElement,
        config: {
          width?: string | number;
          height?: string | number;
          videoId: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: () => void;
            onStateChange?: (e: { data: number }) => void;
          };
        },
      ) => YTPlayer;
      PlayerState: { PLAYING: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayer {
  getCurrentTime: () => number;
  getDuration: () => number;
  seekTo: (sec: number, allowSeekAhead?: boolean) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  destroy: () => void;
}

export function VideoPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    subtitleMode,
    setSubtitleMode,
    customVideos,
    activeVideoId,
    setActiveVideoId,
    addCustomVideo,
    markVideoCompleted,
    videoAnswers,
    updateVideoAnswerText,
    setVideoAnswerOptions,
    setVideoAnswerCloze,
    activeVideoQuestionId,
    setActiveVideoQuestionId,
    setActiveChapterId,
    setActiveQuestionId,
    answers,
    completedVideoIds,
    submittedVideoIds,
    submitVideoQuestions,
    resetVideoQuestions,
    submissionSnapshots,
    profile,
  } = useAppStore();

  const allVideos = useMemo(() => [...customVideos, ...VIDEO_LESSONS], [customVideos]);

  const overrides = useAdminStore((s) => s.overrides);
  const customLessons = useAdminStore((s) => s.customLessons);
  const ownerGroupEmails = useAdminStore((s) => s.ownerGroupEmails);
  const stageIntroOverrides = useAdminStore((s) => s.stageIntroOverrides);
  const hydrateOverrides = useAdminStore((s) => s.hydrateOverrides);
  const auth = useAuth();
  const viewer = {
    role:
      (auth.role === 'admin' || auth.role === 'mod') && auth.adminPreviewAsLearner
        ? ('learner' as const)
        : auth.role,
    name: auth.name,
  };

  useEffect(() => {
    const id = searchParams.get('id');
    if (id && allVideos.some((v) => v.id === id)) {
      setActiveVideoId(id);
      setShowVideoResults(false);
    }
  }, [searchParams, allVideos, setActiveVideoId]);

  const mergedLessons = useMemo(
    () => getAllMergedLessons(overrides, customLessons, ownerGroupEmails),
    [overrides, customLessons, ownerGroupEmails],
  );
  const lessonParam = searchParams.get('lesson');
  const videoIdParam = searchParams.get('id');
  const matchedAdminLesson = useMemo(() => {
    if (lessonParam) return mergedLessons.find((l) => l.id === lessonParam);
    if (videoIdParam) return mergedLessons.find((l) => l.videoId === videoIdParam);
    return undefined;
  }, [lessonParam, videoIdParam, mergedLessons]);

  const rawVideo = useMemo(() => {
    const staticHit = allVideos.find((v) => v.id === (videoIdParam || activeVideoId));
    if (staticHit) return staticHit;
    if (matchedAdminLesson) {
      return {
        id: matchedAdminLesson.videoId,
        chapterId: matchedAdminLesson.chapterId || '',
        youtubeId: matchedAdminLesson.youtubeId || '',
        title: matchedAdminLesson.videoTitle || matchedAdminLesson.topic,
        reference: matchedAdminLesson.passageRef
          ? `${matchedAdminLesson.topic} · ${matchedAdminLesson.passageRef}`
          : matchedAdminLesson.topic,
        durationSec: matchedAdminLesson.videoDurationSec || 0,
        cues: [],
      };
    }
    return allVideos[0];
  }, [allVideos, videoIdParam, activeVideoId, matchedAdminLesson]);

  const isCustomVideo = rawVideo.id.startsWith('custom-');
  const linkedLesson = isCustomVideo
    ? undefined
    : ROADMAP_LESSONS.find((l) => l.videoId === rawVideo.id) ??
      (matchedAdminLesson ? ROADMAP_LESSONS.find((l) => l.id === matchedAdminLesson.id) : undefined);
  const effectiveLessonId = matchedAdminLesson?.id ?? linkedLesson?.id;
  const canEditLesson =
    auth.role === 'admin' ||
    isAssignedModLesson(matchedAdminLesson, {
      role: auth.role,
      name: auth.name,
      email: auth.email,
      ownerGroupEmails,
    });
  const lessonOverride = effectiveLessonId ? overrides[effectiveLessonId] : undefined;

  useEffect(() => {
    if (!effectiveLessonId && !rawVideo?.id) return;
    void ensureLessonProgressLoaded({
      lessonId: effectiveLessonId || undefined,
      videoId: rawVideo?.id || undefined,
    });
  }, [effectiveLessonId, rawVideo?.id]);
  const video = useMemo(() => {
    if (!lessonOverride) return rawVideo;
    return {
      ...rawVideo,
      youtubeId:
        lessonOverride.youtubeId !== undefined
          ? lessonOverride.youtubeId || ''
          : rawVideo.youtubeId,
      title: lessonOverride.videoTitle || rawVideo.title,
      durationSec: lessonOverride.videoDurationSec || rawVideo.durationSec,
    };
  }, [rawVideo, lessonOverride]);
  const isStageEnded =
    Boolean(matchedAdminLesson) &&
    !canBypassLessonLock(matchedAdminLesson, viewer) &&
    isLessonStageEnded(matchedAdminLesson?.stage, stageIntroOverrides, mergedLessons);
  const isVideoReadOnly = submittedVideoIds.includes(video.id) || isStageEnded;
  const linkedProgress = linkedLesson
    ? getLessonProgress(linkedLesson, answers, completedVideoIds, viewer, overrides, videoAnswers)
    : null;
  const curriculumProg = matchedAdminLesson
    ? getCurriculumLessonProgress(
        matchedAdminLesson,
        answers,
        completedVideoIds,
        undefined,
        viewer,
        overrides,
        mergedLessons,
        videoAnswers,
      )
    : null;
  const isStaffPreview =
    (viewer.role === 'admin' || viewer.role === 'mod') &&
    searchParams.get('preview') === '1';
  const bypassCurrentLock = canBypassLessonLock(matchedAdminLesson, viewer);
  const isCurrentVideoLocked =
    !isStaffPreview && !bypassCurrentLock && curriculumProg
      ? !curriculumProg.unlocked ||
        curriculumProg.studyTotal === 0 ||
        curriculumProg.studyDone < curriculumProg.studyTotal
      : !isCustomVideo && !isStaffPreview && linkedProgress
        ? !linkedProgress.videoUnlocked
        : false;
  const unlockedVideos = getUnlockedVideos(answers, completedVideoIds, viewer, overrides, videoAnswers);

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

  const videoQuestions = useMemo(
    () => getEffectiveVideoQuestions(video.id, effectiveLessonId, overrides),
    [video.id, effectiveLessonId, overrides],
  );

  const [biblePassage, setBiblePassage] = useState<{
    title: string;
    verses: { verse: number; vi: string }[];
  } | null>(null);
  const [biblePassageLoading, setBiblePassageLoading] = useState(false);

  useEffect(() => {
    setBiblePassage(null);
  }, [effectiveLessonId, video.chapterId]);

  const handleRequestBiblePassage = () => {
    if (biblePassage || biblePassageLoading) return;
    const localChapter = BIBLE_CHAPTERS.find((c) => c.id === video.chapterId);
    if (localChapter && localChapter.verses.length > 0) {
      setBiblePassage({
        title: `${localChapter.book} ${localChapter.chapter}`,
        verses: localChapter.verses.map((v) => ({ verse: v.verse, vi: v.vi })),
      });
      return;
    }
    const mergedLesson = mergedLessons.find((l) => l.id === effectiveLessonId);
    const refText = mergedLesson?.passageRef ?? '';
    const chNum = Number.parseInt(refText.replace(mergedLesson?.book ?? '', '').trim(), 10);
    if (!mergedLesson?.book || !Number.isInteger(chNum) || chNum < 1) return;
    setBiblePassageLoading(true);
    fetchBibleChapterVi(mergedLesson.book, chNum)
      .then((verses) => {
        setBiblePassage({
          title: `${mergedLesson.book} ${chNum}`,
          verses: verses.map((v) => ({ verse: v.verse, vi: v.vi })),
        });
      })
      .catch(() => {})
      .finally(() => setBiblePassageLoading(false));
  };

  const activeQIdx = Math.max(
    0,
    videoQuestions.findIndex((q) => q.id === activeVideoQuestionId),
  );
  const activeQuestion = videoQuestions[activeQIdx] ?? videoQuestions[0];
  const doneCount = videoQuestions.filter((q) =>
    isQuestionAnswered(q, videoAnswers[q.id]),
  ).length;
  const requiredVideoQuestions = useMemo(
    () => videoQuestions.filter((q) => !isOptionalQuestion(q)),
    [videoQuestions],
  );
  const requiredDoneCount = requiredVideoQuestions.filter((q) =>
    isQuestionAnswered(q, videoAnswers[q.id]),
  ).length;
  const videoPointMap = useMemo(
    () => computeQuestionPoints(videoQuestions, 'video'),
    [videoQuestions],
  );
  const endingCards = useMemo(
    () => getEffectiveEndingCards(effectiveLessonId, overrides),
    [effectiveLessonId, overrides],
  );
  const canOpenEnding =
    Boolean(effectiveLessonId) &&
    (canBypassLessonLock(matchedAdminLesson, viewer) ||
      submittedVideoIds.includes(video.id) ||
      (completedVideoIds.includes(video.id) &&
        (requiredVideoQuestions.length === 0 ||
          requiredDoneCount === requiredVideoQuestions.length)));

  // Bridge note pulling the user's Observation question & citation from /study
  const observationQuestion = useMemo(
    () =>
      getEffectiveStudyQuestions(video.chapterId, effectiveLessonId, overrides).find(
        (q) => q.kind === 'reflection',
      ),
    [video.chapterId, effectiveLessonId, overrides],
  );
  const observationAnswer = observationQuestion
    ? answers[observationQuestion.id]
    : undefined;

  const [loadedCues, setLoadedCues] = useState<SubtitleCue[] | null>(null);

  useEffect(() => {
    if (!video.youtubeId) {
      setLoadedCues(null);
      return;
    }
    let cancelled = false;
    setLoadedCues(null);
    fetch(`/data/subtitles/${video.youtubeId}.vi.vtt`)
      .then((res) => {
        if (!res.ok) throw new Error('no local vtt');
        return res.text();
      })
      .then((raw) => {
        if (cancelled) return;
        const parsed = parseSrtOrVtt(raw);
        if (parsed.length > 0) {
          setLoadedCues(parsed);
        }
      })
      .catch(() => {
        // Gracefully fall back to embedded cues for custom videos
      });
    return () => {
      cancelled = true;
    };
  }, [video.youtubeId]);

  const enrichedCues = useMemo(() => {
    const source = loadedCues && loadedCues.length > 0 ? loadedCues : video.cues;
    return source.map((c) => ({
      ...c,
      wordsVi: c.wordsVi ?? interpolateWords(c.vi, c.start, c.end),
    }));
  }, [loadedCues, video.cues]);

  const playerRef = useRef<YTPlayer | null>(null);
  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const ccContainerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const userScrolledAtRef = useRef(0);
  const isAutoScrollingRef = useRef(false);
  const autoScrollTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [hoveringCC, setHoveringCC] = useState(false);
  const [showResumePill, setShowResumePill] = useState(false);
  const [savedState, setSavedState] = useState<'saved' | 'saving'>('saved');
  const [showVideoResults, setShowVideoResults] = useState(false);
  const [mobileTab, setMobileTab] = useState<'video' | 'cards'>('video');
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true,
  );
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [srtInput, setSrtInput] = useState('');
  const [importError, setImportError] = useState('');

  // Load YouTube IFrame API smoothly
  useEffect(() => {
    if (isCurrentVideoLocked || !video.youtubeId) {
      setPlayerReady(false);
      return;
    }
    let mounted = true;
    setPlayerReady(false);

    const createPlayer = () => {
      if (!mounted || !playerHostRef.current || !window.YT?.Player) return;
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
      }
      playerHostRef.current.innerHTML = '';
      const mountNode = document.createElement('div');
      playerHostRef.current.appendChild(mountNode);

      playerRef.current = new window.YT.Player(mountNode, {
        width: '100%',
        height: '100%',
        videoId: video.youtubeId,
        playerVars: {
          controls: 1,
          cc_load_policy: 0,
          modestbranding: 1,
          rel: 0,
        },
        events: {
          onReady: () => {
            if (mounted) setPlayerReady(true);
          },
          onStateChange: (e) => {
            setIsPlaying(e.data === window.YT?.PlayerState.PLAYING);
            if (e.data === 0) {
              markVideoCompleted(video.id);
            }
          },
        },
      });
    };

    let restoredReady: (() => void) | undefined;
    if (window.YT?.Player) {
      createPlayer();
    } else {
      const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
      if (!existing) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
      const prevReady = window.onYouTubeIframeAPIReady;
      restoredReady = prevReady;
      const wrapped = () => {
        prevReady?.();
        if (mounted) createPlayer();
      };
      window.onYouTubeIframeAPIReady = wrapped;
    }

    return () => {
      mounted = false;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      if (restoredReady !== undefined) {
        window.onYouTubeIframeAPIReady = restoredReady;
      }
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
    };
  }, [video.youtubeId, video.id, isCurrentVideoLocked, markVideoCompleted]);

  useEffect(() => {
    if (!isPlaying) return;
    const tick = () => {
      const player = playerRef.current;
      if (player && typeof player.getCurrentTime === 'function') {
        const t = player.getCurrentTime();
        const dur = typeof player.getDuration === 'function' ? player.getDuration() : video.durationSec;
        if (Number.isFinite(t)) {
          setCurrentTime(t);
          if (dur > 0 && t / dur >= 0.92) {
            markVideoCompleted(video.id);
          }
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, video.id, video.durationSec, markVideoCompleted]);

  const activeCueIdx = useMemo(() => {
    const idx = enrichedCues.findIndex((c) => currentTime >= c.start && currentTime <= c.end);
    if (idx !== -1) return idx;
    const next = enrichedCues.findIndex((c) => c.start > currentTime);
    return next === -1 ? enrichedCues.length - 1 : Math.max(0, next - 1);
  }, [enrichedCues, currentTime]);

  useEffect(() => {
    const container = ccContainerRef.current;
    const activeCue = enrichedCues[activeCueIdx];
    const lineEl = activeCue ? lineRefs.current[activeCue.id] : null;
    if (!container || !lineEl) return;
    if (Date.now() - userScrolledAtRef.current < 5000) return;

    const targetTop = lineEl.offsetTop - container.clientHeight * 0.34;
    isAutoScrollingRef.current = true;
    if (autoScrollTimerRef.current) window.clearTimeout(autoScrollTimerRef.current);
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
    autoScrollTimerRef.current = window.setTimeout(() => {
      isAutoScrollingRef.current = false;
    }, 700);
  }, [activeCueIdx, enrichedCues]);

  const handleSeek = (cue: SubtitleCue) => {
    setCurrentTime(cue.start + 0.05);
    playerRef.current?.seekTo(cue.start, true);
    userScrolledAtRef.current = 0;
    setShowResumePill(false);
  };

  const handleUserScroll = () => {
    if (isAutoScrollingRef.current) return;
    userScrolledAtRef.current = Date.now();
    setShowResumePill(true);
  };

  const markManualScrollIntent = () => {
    isAutoScrollingRef.current = false;
    userScrolledAtRef.current = Date.now();
    setShowResumePill(true);
  };

  const resumeSync = () => {
    userScrolledAtRef.current = 0;
    setShowResumePill(false);
    const activeCue = enrichedCues[activeCueIdx];
    const lineEl = activeCue ? lineRefs.current[activeCue.id] : null;
    const container = ccContainerRef.current;
    if (container && lineEl) {
      container.scrollTo({
        top: Math.max(0, lineEl.offsetTop - container.clientHeight * 0.34),
        behavior: 'smooth',
      });
    }
  };

  const cycleSubtitleMode = () => {
    setSubtitleMode(
      subtitleMode === 'bilingual' ? 'vi' : subtitleMode === 'vi' ? 'en' : 'bilingual',
    );
  };

  const handleAnswerChange = (id: string, value: string) => {
    updateVideoAnswerText(id, value);
    setSavedState('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSavedState('saved'), 420);
  };

  const goToCard = (idx: number) => {
    const clamped = Math.max(0, Math.min(videoQuestions.length - 1, idx));
    const q = videoQuestions[clamped];
    if (q) setActiveVideoQuestionId(q.id);
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ytId = extractYouTubeId(urlInput);
    if (!ytId) {
      setImportError('Vui lòng dán đường dẫn YouTube hợp lệ.');
      return;
    }
    const parsed = srtInput.trim() ? parseSrtOrVtt(srtInput) : [];
    addCustomVideo({
      id: `custom-${Date.now()}`,
      youtubeId: ytId,
      title: titleInput.trim() || 'Video học Kinh Thánh',
      reference: 'Tự nhập',
      chapterId: video.chapterId,
      durationSec: 420,
      cues: parsed.length > 0 ? parsed : VIDEO_LESSONS[0].cues,
    });
    setImportOpen(false);
    setUrlInput('');
    setTitleInput('');
    setSrtInput('');
    setImportError('');
  };

  const progressRatio = Math.min(
    100,
    (currentTime / Math.max(1, enrichedCues[enrichedCues.length - 1]?.end ?? 60)) * 100,
  );
  const currentVideoAnswer = activeQuestion ? videoAnswers[activeQuestion.id] : undefined;

  const handleResetVideo = () => {
    if (
      !window.confirm(
        'Khôi phục phần Suy ngẫm & Áp dụng của bài này để làm lại từ đầu? Câu trả lời hiện tại của bạn sẽ bị xóa.',
      )
    ) {
      return;
    }
    resetVideoQuestions(
      video.id,
      videoQuestions.map((q) => q.id),
    );
    setShowVideoResults(false);
    if (videoQuestions[0]?.id) setActiveVideoQuestionId(videoQuestions[0].id);
    setSavedState('saved');
  };

  // RIGHT PANE: Tactile Stacked Flashcard Deck (matching /study)
  const flashcardPane = (
    <div
      className="h-full overflow-y-auto px-6 sm:px-9 md:px-11 py-8 sm:py-10 flex flex-col"
      style={{ backgroundColor: 'var(--bg-panel)' }}
    >
      <div className="w-full max-w-[460px] mx-auto my-auto space-y-5">
        {/* Progress Header */}
        {videoQuestions.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <span
            className="font-mono-ref text-[11px] font-medium tracking-[0.12em] uppercase"
            style={{ color: 'var(--text-muted)' }}
          >
            Thẻ {activeQIdx + 1} / {videoQuestions.length}
          </span>

          <div className="flex items-center gap-1.5 flex-1 max-w-[120px]">
            {videoQuestions.map((q, idx) => {
              const answered = isQuestionAnswered(q, videoAnswers[q.id]);
              const isCurrent = idx === activeQIdx;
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
              backgroundColor:
                doneCount === videoQuestions.length ? 'var(--sage-soft)' : 'var(--bg-card)',
              color: doneCount === videoQuestions.length ? 'var(--sage)' : 'var(--text-muted)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {doneCount}/{videoQuestions.length} hoàn thành
          </span>
        </div>
        )}

        {/* Staff-only quick reset */}
        {auth.isStaff &&
          (completedVideoIds.includes(video.id) ||
            submittedVideoIds.includes(video.id) ||
            doneCount > 0) && (
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleResetVideo}
                className="tactile-pill inline-flex items-center gap-1.5 text-[11.5px] font-medium px-3 py-1 rounded-full cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--text-muted)' }}
                title="Chỉ Admin/Mod thấy nút này để làm lại bài thử nghiệm"
              >
                <RotateCcw size={12} strokeWidth={2.1} />
                Làm lại từ đầu
              </button>
            </div>
          )}

        {/* Stacked Physical Deck */}
        {videoQuestions.length === 0 ? (
          <div
            className="rounded-3xl border border-dashed p-8 text-center space-y-3"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            <p className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              Chưa có câu hỏi nào cho video này
            </p>
            <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
              Nội dung phần này hiện chưa được biên soạn.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {endingCards.length > 0 && effectiveLessonId && canOpenEnding && (
                <button
                  type="button"
                  onClick={() => navigate(`/ending?lesson=${effectiveLessonId}`)}
                  className="tactile-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold cursor-pointer"
                >
                  <Sparkles size={13} strokeWidth={2.2} />
                  Xem Kết bài
                  <ArrowRight size={13} strokeWidth={2} />
                </button>
              )}
              {canEditLesson && effectiveLessonId && (
                <button
                  type="button"
                  onClick={() => navigate(`/admin?view=editor&lesson=${effectiveLessonId}&tab=questions`)}
                  className={
                    endingCards.length > 0 && canOpenEnding
                      ? 'tactile-pill inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium cursor-pointer'
                      : 'tactile-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold cursor-pointer'
                  }
                  style={endingCards.length > 0 && canOpenEnding ? { color: 'var(--text-primary)' } : undefined}
                >
                  Mở trình biên soạn
                </button>
              )}
            </div>
          </div>
        ) : activeQuestion ? (
        <div className="relative pt-1 pb-4">
          <div
            aria-hidden="true"
            className="absolute inset-x-4 top-3 bottom-0 rounded-3xl border"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              opacity: 0.45,
              transform: 'rotate(-1.5deg)',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-2 top-2 bottom-2 rounded-3xl border"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              opacity: 0.72,
              transform: 'rotate(1deg)',
            }}
          />

          <InteractiveQuestionCard
            question={activeQuestion}
            answer={currentVideoAnswer}
            savedState={savedState}
            feedbackMode="deferred"
            readOnly={isVideoReadOnly}
            pointsLabel={
              videoPointMap[activeQuestion.id]
                ? videoPointMap[activeQuestion.id].isBonus
                  ? `+${formatPoints(videoPointMap[activeQuestion.id].points)}đ thưởng`
                  : `${formatPoints(videoPointMap[activeQuestion.id].points)}đ`
                : undefined
            }
            bridgeNote={
              activeQIdx === 0 && observationAnswer
                ? {
                    promptLabel: 'Câu hỏi bạn viết ở bước Quan sát',
                    text: observationAnswer.text,
                    citations: observationAnswer.citations,
                  }
                : undefined
            }
            onTextChange={(nextText) => handleAnswerChange(activeQuestion.id, nextText)}
            onOptionsChange={(ids) => {
              setVideoAnswerOptions(activeQuestion.id, ids);
              setSavedState('saving');
              if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
              saveTimerRef.current = window.setTimeout(() => setSavedState('saved'), 420);
            }}
            onClozeChange={(filled) => {
              setVideoAnswerCloze(activeQuestion.id, filled);
              setSavedState('saving');
              if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
              saveTimerRef.current = window.setTimeout(() => setSavedState('saved'), 420);
            }}
            onSeekTimestamp={(sec) => {
              setCurrentTime(sec);
              playerRef.current?.seekTo(sec, true);
              playerRef.current?.playVideo();
              setIsPlaying(true);
            }}
            biblePassage={biblePassage}
            biblePassageLoading={biblePassageLoading}
            onRequestBiblePassage={handleRequestBiblePassage}
          />
        </div>
        ) : null}

        {/* Deck Navigation */}
        {videoQuestions.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          {activeQIdx === 0 ? (
            <button
              type="button"
              onClick={() => {
                setActiveChapterId(video.chapterId);
                navigate(
                  effectiveLessonId
                    ? `/study?lesson=${effectiveLessonId}&chapter=${video.chapterId}`
                    : `/study?chapter=${video.chapterId}`,
                );
              }}
              className="tactile-pill inline-flex items-center gap-1.5 text-[13px] font-medium px-4 py-2 rounded-full cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <ArrowLeft size={14} strokeWidth={2} />
              Đọc lại đoạn
            </button>
          ) : (
            <button
              type="button"
              onClick={() => goToCard(activeQIdx - 1)}
              className="tactile-pill inline-flex items-center gap-1.5 text-[13px] font-medium px-4 py-2 rounded-full cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <ArrowLeft size={14} strokeWidth={2} />
              Thẻ trước
            </button>
          )}

          {activeQIdx < videoQuestions.length - 1 ? (
            <button
              type="button"
              onClick={() => goToCard(activeQIdx + 1)}
              className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
            >
              Thẻ tiếp
              <ArrowRight size={14} strokeWidth={2} />
            </button>
          ) : isVideoReadOnly ? (
            endingCards.length > 0 && effectiveLessonId ? (
              <button
                type="button"
                onClick={() => navigate(`/ending?lesson=${effectiveLessonId}`)}
                className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
              >
                <Sparkles size={13} strokeWidth={2.2} />
                Xem Kết bài
                <ArrowRight size={14} strokeWidth={2} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/roadmap')}
                className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
              >
                Về lộ trình
                <ArrowRight size={14} strokeWidth={2} />
              </button>
            )
          ) : requiredDoneCount < requiredVideoQuestions.length ? (
            <button
              type="button"
              onClick={() => {
                const firstMissing = videoQuestions.findIndex(
                  (q) => !isOptionalQuestion(q) && !isQuestionAnswered(q, videoAnswers[q.id]),
                );
                if (firstMissing !== -1) goToCard(firstMissing);
              }}
              className="tactile-pill inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-4 py-2 rounded-full cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <Lock size={12} strokeWidth={2} />
              Còn {requiredVideoQuestions.length - requiredDoneCount} thẻ
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                const snapshot = buildSubmissionSnapshot({
                  kind: 'video',
                  targetId: video.id,
                  lessonId: effectiveLessonId,
                  questions: videoQuestions,
                  answers: videoAnswers,
                });
                submitVideoQuestions(video.id, snapshot);
                setShowVideoResults(true);
              }}
              className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
            >
              Xem tổng kết
              <ArrowRight size={14} strokeWidth={2} />
            </button>
          )}
        </div>
        )}
      </div>
    </div>
  );

  // RIGHT PANE: Full-bleed 16:9 YouTube Player + Animated CC
  const videoPane = (
    <div
      className="h-full overflow-y-auto px-4 sm:px-7 md:px-9 py-5 sm:py-7 flex flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      <section className="shrink-0">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveChapterId(video.chapterId);
              navigate(`/study?chapter=${video.chapterId}`);
            }}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium cursor-pointer hover:opacity-75 transition-opacity"
            style={{ color: 'var(--text-muted)' }}
          >
            <ArrowLeft size={14} strokeWidth={1.9} />
            {video.reference.split('·')[1]?.trim() || 'Đọc lại đoạn'}
          </button>
        </div>

        <div
          className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {!video.youtubeId ? (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center"
              style={{ backgroundColor: 'var(--bg-panel)' }}
            >
              <p className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                Chưa gắn video cho bài này
              </p>
              <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
                Nội dung phần này hiện chưa được biên soạn.
              </p>
              {canEditLesson && effectiveLessonId && (
                <button
                  type="button"
                  onClick={() => navigate(`/admin?view=editor&lesson=${effectiveLessonId}&tab=video`)}
                  className="tactile-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold cursor-pointer"
                >
                  Mở trình biên soạn
                </button>
              )}
            </div>
          ) : (
            <>
              {!playerReady && (
                <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none bg-black/80 text-white/70 text-[12px]">
                  Đang tải video...
                </div>
              )}
              <div ref={playerHostRef} className="yt-player-host absolute inset-0 w-full h-full" />
            </>
          )}
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono-ref text-[10.5px] uppercase tracking-[0.14em]" style={{ color: 'var(--accent)' }}>
              {video.reference}
            </p>
            <h1
              className="font-serif-bible text-lg sm:text-xl font-semibold tracking-tight leading-snug"
              style={{ color: 'var(--text-primary)' }}
            >
              {video.title}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {endingCards.length > 0 && effectiveLessonId && canOpenEnding && (
              <button
                type="button"
                onClick={() => navigate(`/ending?lesson=${effectiveLessonId}`)}
                className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-85 transition-opacity whitespace-nowrap"
                style={{
                  borderColor: 'color-mix(in srgb, var(--accent) 36%, var(--border-subtle))',
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <Sparkles size={12} strokeWidth={2.2} />
                Kết bài
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (!playerRef.current) return;
                if (isPlaying) {
                  playerRef.current.pauseVideo();
                  setIsPlaying(false);
                } else {
                  playerRef.current.playVideo();
                  setIsPlaying(true);
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border cursor-pointer shrink-0 hover:opacity-80"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
                backgroundColor: 'var(--bg-card)',
              }}
            >
              {isPlaying ? <Pause size={12} /> : <Play size={12} />}
              <span className="font-mono-ref">{formatTimestamp(currentTime)}</span>
            </button>
          </div>
        </div>

        <div className="mt-3 h-[2px] w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border-subtle)' }}>
          <div
            className="h-full transition-all duration-150"
            style={{ width: `${progressRatio}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>
      </section>

      {/* Animated CC Stage below video */}
      <section className="relative mt-4 flex-1 min-h-[210px]">
        <div
          ref={ccContainerRef}
          onScroll={handleUserScroll}
          onWheel={markManualScrollIntent}
          onTouchMove={markManualScrollIntent}
          onPointerDown={markManualScrollIntent}
          onMouseEnter={() => setHoveringCC(true)}
          onMouseLeave={() => setHoveringCC(false)}
          className="cc-edge-mask h-[220px] sm:h-[250px] md:h-[260px] overflow-y-auto overscroll-contain px-1 sm:px-3 py-10 space-y-5 scroll-smooth"
          style={{ scrollbarWidth: 'none' }}
        >
          {enrichedCues.map((cue, idx) => {
            const dist = Math.abs(idx - activeCueIdx);
            const isActive = dist === 0;
            const blurPx = hoveringCC ? 0 : dist === 0 ? 0 : dist === 1 ? 1.2 : dist === 2 ? 2.4 : 3.6;
            const opacity = hoveringCC ? (isActive ? 1 : 0.62) : dist === 0 ? 1 : dist === 1 ? 0.44 : dist === 2 ? 0.24 : 0.14;

            return (
              <button
                key={cue.id}
                ref={(el) => {
                  lineRefs.current[cue.id] = el;
                }}
                type="button"
                onClick={() => handleSeek(cue)}
                className="cc-blur-line w-full text-left flex items-baseline gap-3 cursor-pointer transition-all duration-300"
                style={{
                  opacity,
                  filter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
                  transform: isActive ? 'scale(1.01)' : 'scale(0.99)',
                  transformOrigin: 'left center',
                }}
              >
                <span
                  className="font-mono-ref text-[11px] shrink-0 hidden sm:inline-block w-10"
                  style={{ color: isActive ? 'var(--accent)' : 'var(--text-subtle)' }}
                >
                  {formatTimestamp(cue.start)}
                </span>

                <div className="flex-1">
                  {subtitleMode !== 'en' && (
                    <p
                      className="text-[18px] sm:text-[20px] leading-[1.42] font-semibold tracking-tight"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {isActive && cue.wordsVi
                        ? cue.wordsVi.map((w, wi) => {
                            const isPast = currentTime >= w.end;
                            const isFuture = currentTime <= w.start;
                            const pct = isPast
                              ? 100
                              : isFuture
                                ? 0
                                : ((currentTime - w.start) / Math.max(0.05, w.end - w.start)) * 100;
                            return (
                              <span
                                key={wi}
                                className={`karaoke-word mr-[0.26em] ${isPast ? 'is-past' : isFuture ? 'is-future' : ''}`}
                                style={
                                  !isPast && !isFuture
                                    ? ({ '--word-progress': `${pct.toFixed(1)}%` } as React.CSSProperties)
                                    : undefined
                                }
                              >
                                {w.text}
                              </span>
                            );
                          })
                        : cue.vi}
                    </p>
                  )}

                  {subtitleMode === 'en' && (
                    <p
                      className="text-[18px] sm:text-[20px] leading-[1.42] font-semibold tracking-tight"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {cue.en ?? cue.vi}
                    </p>
                  )}

                  {subtitleMode === 'bilingual' && cue.en && (
                    <p
                      className="text-[13px] italic mt-1 leading-relaxed"
                      style={{ color: isActive ? 'var(--text-muted)' : 'var(--text-subtle)' }}
                    >
                      {cue.en}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {showResumePill && (
          <button
            type="button"
            onClick={resumeSync}
            className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[12px] px-3.5 py-1.5 rounded-full border cursor-pointer backdrop-blur-md"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            ↓ Quay lại đoạn đang phát
          </button>
        )}
      </section>
    </div>
  );

  const videoSnapshot = submissionSnapshots[`video:${video.id}`];
  const rightPane = showVideoResults ? (
    <StudyResultsView
      title="Tổng kết bài học Video"
      questions={videoSnapshot?.questions ?? videoQuestions}
      answers={videoSnapshot?.answers ?? videoAnswers}
      submittedAt={videoSnapshot?.submittedAt}
      scoringKind="video"
      primaryActionLabel={endingCards.length > 0 && effectiveLessonId ? 'Xem Kết bài' : 'Về lộ trình'}
      onResetSubmission={auth.isStaff ? handleResetVideo : undefined}
      primaryActionIcon={
        endingCards.length > 0 && effectiveLessonId ? (
          <Sparkles size={14} strokeWidth={2} />
        ) : (
          <ArrowRight size={14} strokeWidth={2} />
        )
      }
      reflectionNote="Câu trả lời đã lưu. Tụi mình sẽ xem và phản hồi sớm."
      onPrimaryAction={() =>
        navigate(
          endingCards.length > 0 && effectiveLessonId
            ? `/ending?lesson=${effectiveLessonId}`
            : '/roadmap',
        )
      }
    />
  ) : (
    flashcardPane
  );

  return (
    <div className="cinema-surface h-dvh flex flex-col overflow-hidden">
      <TopNav
        rightSlot={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              title="Dán link YouTube + phụ đề SRT/VTT"
              aria-label="Thêm video mới"
              className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:opacity-75"
              style={{ color: 'var(--text-muted)' }}
            >
              <Plus size={15} strokeWidth={1.9} />
            </button>

            <button
              type="button"
              onClick={cycleSubtitleMode}
              className="inline-flex items-center gap-1.5 text-[11.5px] font-medium px-2.5 py-1 rounded-full border cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
              {loadedCues ? 'CC gốc (VI)' : subtitleMode === 'bilingual' ? 'Song ngữ' : subtitleMode.toUpperCase()}
            </button>
          </div>
        }
      />

      {/* Friendly inline Lock Gate when video is locked (still lets user review previously unlocked videos) */}
      {isCurrentVideoLocked && (curriculumProg || (linkedLesson && linkedProgress)) ? (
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
                Đọc xong {matchedAdminLesson?.passageRef || linkedLesson?.subtitle || 'bài học'} đã rồi xem video nha!
              </div>
              <PilgrimAvatar outfit={profile.outfit} size={118} />
            </div>

            <div className="space-y-1.5">
              <p
                className="inline-flex items-center gap-1.5 font-mono-ref text-[11px] uppercase tracking-[0.14em]"
                style={{ color: 'var(--accent)' }}
              >
                <Lock size={12} strokeWidth={2.2} />
                Video đang tạm khóa
              </p>
              <h1
                className="font-serif-bible text-2xl font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                {matchedAdminLesson?.topic ?? linkedLesson?.title ?? video.title}
              </h1>
              {(() => {
                const lockUnlocked = curriculumProg?.unlocked ?? linkedProgress?.unlocked ?? false;
                const lockStudyDone = curriculumProg?.studyDone ?? linkedProgress?.studyDone ?? 0;
                const lockStudyTotal = curriculumProg?.studyTotal ?? linkedProgress?.studyTotal ?? 0;
                const lockIndex = matchedAdminLesson?.index ?? linkedLesson?.index ?? 1;
                const lockLabel = curriculumProg?.label ?? linkedProgress?.label ?? '';
                const pct = lockStudyTotal > 0 ? Math.round((lockStudyDone / lockStudyTotal) * 100) : 0;
                return (
                  <>
                    <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      {lockUnlocked
                        ? `Bạn đã trả lời ${lockStudyDone}/${lockStudyTotal} thẻ câu hỏi đọc. Hoàn thành phần còn lại để mở khóa video này.`
                        : lockIndex <= 1
                          ? `Bài học này chưa đến ngày mở khóa (${lockLabel}).`
                          : `Hãy hoàn thành Bài ${lockIndex - 1} trước để mở khóa bài học này.`}
                    </p>
                    <div
                      className="w-full h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--bg-panel)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: 'var(--accent)',
                        }}
                      />
                    </div>
                  </>
                );
              })()}
            </div>

            <button
              type="button"
              onClick={() => {
                if (curriculumProg && matchedAdminLesson) {
                  const targetLesson = curriculumProg.unlocked
                    ? matchedAdminLesson
                    : mergedLessons.find((l) => l.index === matchedAdminLesson.index - 1) ??
                      matchedAdminLesson;
                  if (targetLesson.chapterId) {
                    setActiveChapterId(targetLesson.chapterId);
                  }
                  const qs = new URLSearchParams({ lesson: targetLesson.id });
                  if (targetLesson.chapterId) qs.set('chapter', targetLesson.chapterId);
                  navigate(`/study?${qs.toString()}`);
                  return;
                }
                if (linkedLesson && linkedProgress) {
                  const targetLesson = linkedProgress.unlocked
                    ? linkedLesson
                    : ROADMAP_LESSONS.find((l) => l.index === linkedLesson.index - 1) ?? ROADMAP_LESSONS[0];
                  const targetProgress = getLessonProgress(
                    targetLesson,
                    answers,
                    completedVideoIds,
                    viewer,
                    overrides,
                  );
                  setActiveChapterId(targetLesson.chapterId);
                  if (targetProgress.firstUnansweredQuestionId) {
                    setActiveQuestionId(targetProgress.firstUnansweredQuestionId);
                  }
                  navigate(`/study?lesson=${targetLesson.id}&chapter=${targetLesson.chapterId}`);
                }
              }}
              className="tactile-btn w-full inline-flex items-center justify-center gap-1.5 text-[13.5px] font-semibold px-5 py-2.5 rounded-full cursor-pointer"
            >
              Quay lại thẻ câu hỏi còn thiếu
              <ArrowRight size={15} strokeWidth={2} />
            </button>

            {unlockedVideos.length > 0 && (
              <div
                className="pt-4 mt-2 border-t text-left space-y-2"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <p
                  className="font-mono-ref text-[10.5px] uppercase tracking-[0.14em]"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  Video đã mở (Ôn tập)
                </p>
                {unlockedVideos.map((uv) => (
                  <button
                    key={uv.id}
                    type="button"
                    onClick={() => {
                      setActiveVideoId(uv.videoId);
                      navigate(`/video?id=${uv.videoId}`);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl border text-[13px] cursor-pointer hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Play size={13} style={{ color: 'var(--sage)' }} />
                      {uv.title} — <span style={{ color: 'var(--text-muted)' }}>{uv.subtitle}</span>
                    </span>
                    <Check size={13} style={{ color: 'var(--sage)' }} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </main>
      ) : isDesktop ? (
        <div className="flex flex-1 min-h-0">
          <PanelGroup direction="horizontal" autoSaveId="bible-video-split">
            <Panel defaultSize={56} minSize={38}>
              {videoPane}
            </Panel>
            <PanelResizeHandle
              className="w-[1px] transition-colors hover:w-[3px] cursor-col-resize"
              style={{ backgroundColor: 'var(--border-subtle)' }}
            />
            <Panel defaultSize={44} minSize={30}>
              {rightPane}
            </Panel>
          </PanelGroup>
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))]">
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
                onClick={() => setMobileTab('video')}
                className="py-1.5 rounded-full transition-colors cursor-pointer"
                style={{
                  backgroundColor: mobileTab === 'video' ? 'var(--bg-card)' : 'transparent',
                  color: mobileTab === 'video' ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: mobileTab === 'video' ? 'var(--shadow-card)' : 'none',
                }}
              >
                Video &amp; CC
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('cards')}
                className="py-1.5 rounded-full transition-colors cursor-pointer"
                style={{
                  backgroundColor: mobileTab === 'cards' ? 'var(--bg-card)' : 'transparent',
                  color: mobileTab === 'cards' ? 'var(--accent)' : 'var(--text-muted)',
                  boxShadow: mobileTab === 'cards' ? 'var(--shadow-card)' : 'none',
                }}
              >
                Thẻ hỏi ({doneCount}/{videoQuestions.length})
              </button>
            </div>
          </div>
          <div className="flex-1 min-h-0 relative">
            <div className={mobileTab === 'video' ? 'h-full block' : 'hidden'}>
              {videoPane}
            </div>
            <div className={mobileTab === 'cards' ? 'h-full block' : 'hidden'}>
              {rightPane}
            </div>
          </div>
        </div>
      )}

      {/* Minimal Import YouTube + SRT Modal */}
      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(10, 10, 8, 0.72)', backdropFilter: 'blur(6px)' }}
        >
          <form
            onSubmit={handleImportSubmit}
            className="w-full max-w-md rounded-2xl border p-6 space-y-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif-bible text-lg font-semibold">Thêm video &amp; phụ đề</h2>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
                aria-label="Đóng"
              >
                <X size={16} />
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Link YouTube hoặc mã video</span>
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://youtube.com/watch?v=..."
                className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Tiêu đề bài học</span>
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Ví dụ: Tổng quan Rô-ma 10"
                className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Dán nội dung .SRT hoặc .VTT (tùy chọn)</span>
              <textarea
                rows={4}
                value={srtInput}
                onChange={(e) => setSrtInput(e.target.value)}
                placeholder="00:00:01,000 --> 00:00:04,000&#10;Nội dung phụ đề..."
                className="w-full px-3 py-2 text-xs font-mono-ref rounded-xl border outline-none resize-none"
                style={{
                  backgroundColor: 'var(--bg-panel)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>

            {importError && <p className="text-xs text-red-500">{importError}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="text-xs px-3.5 py-2 rounded-xl cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="tactile-btn text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer"
              >
                Mở video
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
