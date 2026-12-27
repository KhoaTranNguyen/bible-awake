import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { ArrowLeft, ArrowRight, Check, Lock, Pause, Play, Plus, X } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { PilgrimAvatar } from '../components/PilgrimAvatar';
import { InteractiveQuestionCard } from '../components/InteractiveQuestionCard';
import { StudyResultsView } from '../components/StudyResultsView';
import { ROADMAP_LESSONS, STUDY_QUESTIONS, VIDEO_LESSONS, VIDEO_QUESTIONS } from '../data/seedData';
import { useAppStore } from '../store/useAppStore';
import { useAuth } from '../context/AuthContext';
import { getLessonProgress, getUnlockedVideos, isQuestionAnswered } from '../lib/progress';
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
    activeVideoQuestionId,
    setActiveVideoQuestionId,
    setActiveChapterId,
    setActiveQuestionId,
    answers,
    completedVideoIds,
    submittedVideoIds,
    submitVideoQuestions,
    profile,
  } = useAppStore();

  const allVideos = useMemo(() => [...customVideos, ...VIDEO_LESSONS], [customVideos]);

  useEffect(() => {
    const id = searchParams.get('id');
    if (id && allVideos.some((v) => v.id === id)) {
      setActiveVideoId(id);
    }
  }, [searchParams, allVideos, setActiveVideoId]);

  const video = allVideos.find((v) => v.id === activeVideoId) ?? allVideos[0];
  const isVideoReadOnly = submittedVideoIds.includes(video.id);
  const isCustomVideo = video.id.startsWith('custom-');
  const auth = useAuth();
  const viewer = {
    role: auth.role === 'admin' && auth.adminPreviewAsLearner ? ('learner' as const) : auth.role,
    name: auth.name,
  };
  const linkedLesson = ROADMAP_LESSONS.find((l) => l.videoId === video.id) ?? ROADMAP_LESSONS[0];
  const linkedProgress = getLessonProgress(linkedLesson, answers, completedVideoIds, viewer);
  const isCurrentVideoLocked = !isCustomVideo && !linkedProgress.videoUnlocked;
  const unlockedVideos = getUnlockedVideos(answers, completedVideoIds);

  const videoQuestions = useMemo(() => {
    const list = VIDEO_QUESTIONS.filter((q) => q.videoId === video.id);
    if (list.length > 0) return list;
    return [
      {
        id: `vq-custom-${video.id}-1`,
        videoId: video.id,
        kind: 'reflection' as const,
        tag: 'Liên kết · Đời sống',
        refLabel: 'Video · 1',
        prompt: 'Điều gì ấn tượng nhất với bạn trong video bài học này?',
      },
    ];
  }, [video.id]);

  const activeQIdx = Math.max(
    0,
    videoQuestions.findIndex((q) => q.id === activeVideoQuestionId),
  );
  const activeQuestion = videoQuestions[activeQIdx] ?? videoQuestions[0];
  const doneCount = videoQuestions.filter((q) =>
    isQuestionAnswered(q, videoAnswers[q.id]),
  ).length;

  // Bridge note pulling the user's Observation question & citation from /study
  const observationQuestion = useMemo(
    () =>
      STUDY_QUESTIONS.find(
        (q) => q.chapterId === video.chapterId && q.kind === 'reflection',
      ),
    [video.chapterId],
  );
  const observationAnswer = observationQuestion
    ? answers[observationQuestion.id]
    : undefined;

  const [loadedCues, setLoadedCues] = useState<SubtitleCue[] | null>(null);

  useEffect(() => {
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
    if (isCurrentVideoLocked) return;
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
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        createPlayer();
      };
    }

    return () => {
      mounted = false;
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
    let lastLocal = performance.now();

    const tick = (now: number) => {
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
      } else {
        const dt = (now - lastLocal) / 1000;
        lastLocal = now;
        setCurrentTime((prev) => (prev + dt > 60 ? 0 : prev + dt));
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
  const currentVideoAnswer = videoAnswers[activeQuestion.id];

  // RIGHT PANE: Tactile Stacked Flashcard Deck (matching /study)
  const flashcardPane = (
    <div
      className="h-full overflow-y-auto px-6 sm:px-9 md:px-11 py-8 sm:py-10 flex flex-col"
      style={{ backgroundColor: 'var(--bg-panel)' }}
    >
      <div className="w-full max-w-[460px] mx-auto my-auto space-y-5">
        {/* Progress Header */}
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

        {/* Stacked Physical Deck */}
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
          />
        </div>

        {/* Deck Navigation */}
        <div className="flex items-center justify-between gap-3">
          {activeQIdx === 0 ? (
            <button
              type="button"
              onClick={() => {
                setActiveChapterId(video.chapterId);
                navigate(`/study?chapter=${video.chapterId}`);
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
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="tactile-btn inline-flex items-center gap-1.5 text-[13px] font-semibold px-4 py-2 rounded-full cursor-pointer"
            >
              Về lộ trình
              <ArrowRight size={14} strokeWidth={2} />
            </button>
          ) : doneCount < videoQuestions.length ? (
            <button
              type="button"
              onClick={() => {
                const firstMissing = videoQuestions.findIndex(
                  (q) => !isQuestionAnswered(q, videoAnswers[q.id]),
                );
                if (firstMissing !== -1) goToCard(firstMissing);
              }}
              className="tactile-pill inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-4 py-2 rounded-full cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <Lock size={12} strokeWidth={2} />
              Còn {videoQuestions.length - doneCount} thẻ
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                submitVideoQuestions(video.id);
                setShowVideoResults(true);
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
          {!playerReady && (
            <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none bg-black/80 text-white/70 text-[12px]">
              Đang tải video...
            </div>
          )}
          <div ref={playerHostRef} className="yt-player-host absolute inset-0 w-full h-full" />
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

          <button
            type="button"
            onClick={() => {
              if (isPlaying) {
                playerRef.current?.pauseVideo();
                setIsPlaying(false);
              } else {
                playerRef.current?.playVideo();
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
          className="cc-edge-mask h-[240px] md:h-[260px] overflow-y-auto px-1 sm:px-3 py-10 space-y-5 scroll-smooth"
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

  const rightPane = showVideoResults ? (
    <StudyResultsView
      title="Tổng kết bài học Video"
      questions={videoQuestions}
      answers={videoAnswers}
      primaryActionLabel="Về lộ trình"
      primaryActionIcon={<ArrowRight size={14} strokeWidth={2} />}
      reflectionNote="Câu trả lời đã lưu. Tụi mình sẽ xem và phản hồi sớm."
      onPrimaryAction={() => navigate('/roadmap')}
    />
  ) : (
    flashcardPane
  );

  return (
    <div className="cinema-surface h-screen flex flex-col overflow-hidden">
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
      {isCurrentVideoLocked ? (
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-10 sm:py-16 pb-24 flex flex-col items-center justify-center">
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
                Đọc xong {linkedLesson.subtitle} đã rồi xem video nha!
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
                {linkedLesson.title}
              </h1>
              <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {linkedProgress.unlocked
                  ? `Bạn đã trả lời ${linkedProgress.studyDone}/${linkedProgress.studyTotal} thẻ câu hỏi đọc. Hoàn thành phần còn lại để mở khóa video này.`
                  : `Hãy hoàn thành Bài ${linkedLesson.index - 1} trước để mở khóa bài học này.`}
              </p>
            </div>

            {/* Thin progress bar */}
            <div
              className="w-full h-2 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg-panel)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${linkedProgress.studyTotal > 0 ? Math.round((linkedProgress.studyDone / linkedProgress.studyTotal) * 100) : 0}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                const targetLesson = linkedProgress.unlocked
                  ? linkedLesson
                  : ROADMAP_LESSONS.find((l) => l.index === linkedLesson.index - 1) ?? ROADMAP_LESSONS[0];
                const targetProgress = getLessonProgress(targetLesson, answers, completedVideoIds, viewer);
                setActiveChapterId(targetLesson.chapterId);
                if (targetProgress.firstUnansweredQuestionId) {
                  setActiveQuestionId(targetProgress.firstUnansweredQuestionId);
                }
                navigate(`/study?chapter=${targetLesson.chapterId}`);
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
        <div className="flex flex-1 min-h-0 flex-col pb-14">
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
