import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pause, Play, Plus, X } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { VIDEO_LESSONS } from '../data/seedData';
import { useAppStore } from '../store/useAppStore';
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
  const [searchParams] = useSearchParams();
  const {
    subtitleMode,
    setSubtitleMode,
    customVideos,
    activeVideoId,
    setActiveVideoId,
    addCustomVideo,
    markVideoCompleted,
  } = useAppStore();

  const allVideos = useMemo(() => [...customVideos, ...VIDEO_LESSONS], [customVideos]);

  useEffect(() => {
    const id = searchParams.get('id');
    if (id && allVideos.some((v) => v.id === id)) {
      setActiveVideoId(id);
    }
  }, [searchParams, allVideos, setActiveVideoId]);

  const video = allVideos.find((v) => v.id === activeVideoId) ?? allVideos[0];

  const enrichedCues = useMemo(
    () =>
      video.cues.map((c) => ({
        ...c,
        wordsVi: c.wordsVi ?? interpolateWords(c.vi, c.start, c.end),
      })),
    [video],
  );

  const playerRef = useRef<YTPlayer | null>(null);
  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const ccContainerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const userScrolledAtRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const [currentTime, setCurrentTime] = useState(16.2);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hoveringCC, setHoveringCC] = useState(false);
  const [showResumePill, setShowResumePill] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  // Import form state
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [srtInput, setSrtInput] = useState('');
  const [importError, setImportError] = useState('');

  // Load YouTube IFrame API smoothly
  useEffect(() => {
    let mounted = true;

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
          onStateChange: (e) => {
            setIsPlaying(e.data === window.YT?.PlayerState.PLAYING);
            // YT.PlayerState.ENDED === 0 -> auto-mark video completed!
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
  }, [video.youtubeId]);

  // Real-time rAF sync loop (falls back cleanly when user previews caption animation)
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
  }, [isPlaying]);

  // Determine active cue index
  const activeIdx = useMemo(() => {
    const idx = enrichedCues.findIndex((c) => currentTime >= c.start && currentTime <= c.end);
    if (idx !== -1) return idx;
    const next = enrichedCues.findIndex((c) => c.start > currentTime);
    return next === -1 ? enrichedCues.length - 1 : Math.max(0, next - 1);
  }, [enrichedCues, currentTime]);

  // Smart auto-scroll respecting user scrolling
  useEffect(() => {
    const container = ccContainerRef.current;
    const activeCue = enrichedCues[activeIdx];
    const lineEl = activeCue ? lineRefs.current[activeCue.id] : null;
    if (!container || !lineEl) return;
    if (Date.now() - userScrolledAtRef.current < 5000) return;

    const targetTop = lineEl.offsetTop - container.clientHeight * 0.34;
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, [activeIdx, enrichedCues]);

  const handleSeek = (cue: SubtitleCue) => {
    setCurrentTime(cue.start + 0.05);
    playerRef.current?.seekTo(cue.start, true);
    userScrolledAtRef.current = 0;
    setShowResumePill(false);
  };

  const handleUserScroll = () => {
    userScrolledAtRef.current = Date.now();
    setShowResumePill(true);
  };

  const resumeSync = () => {
    userScrolledAtRef.current = 0;
    setShowResumePill(false);
    const activeCue = enrichedCues[activeIdx];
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

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ytId = extractYouTubeId(urlInput);
    if (!ytId) {
      setImportError('Vui lòng dán đường dẫn YouTube hợp lệ.');
      return;
    }
    const parsed = srtInput.trim() ? parseSrtOrVtt(srtInput) : [];
    const fallbackCues = VIDEO_LESSONS[0].cues;
    addCustomVideo({
      id: `custom-${Date.now()}`,
      youtubeId: ytId,
      title: titleInput.trim() || 'Video học Kinh Thánh',
      reference: 'Tự nhập',
      durationSec: 420,
      cues: parsed.length > 0 ? parsed : fallbackCues,
    });
    setImportOpen(false);
    setUrlInput('');
    setTitleInput('');
    setSrtInput('');
    setImportError('');
  };

  const progressRatio = Math.min(100, (currentTime / Math.max(1, enrichedCues[enrichedCues.length - 1]?.end ?? 60)) * 100);

  return (
    <div className="cinema-surface min-h-screen flex flex-col relative overflow-x-hidden">
      {/* Ultra-subtle Ambient Cinema Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-24 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full blur-[110px]"
          style={{ background: 'radial-gradient(circle, rgba(201,164,107,0.16), transparent 70%)' }}
        />
        <div
          className="absolute top-32 right-10 w-[440px] h-[340px] rounded-full blur-[110px]"
          style={{ background: 'radial-gradient(circle, rgba(76,101,123,0.14), transparent 70%)' }}
        />
      </div>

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
              className="inline-flex items-center gap-1.5 text-[11.5px] font-medium px-2.5 py-1 rounded-full border cursor-pointer whitespace-nowrap transition-colors"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
              {subtitleMode === 'bilingual' ? 'Song ngữ' : subtitleMode.toUpperCase()}
            </button>
          </div>
        }
      />

      <main className="relative z-10 flex-1 w-full max-w-[920px] mx-auto px-3 sm:px-6 pt-3 sm:pt-6 pb-20 md:pb-10 flex flex-col">
        {/* 16:9 YouTube Player Frame (sticky on phone while thumb-scrolling CC) */}
        <section
          className="sticky top-12 z-20 md:static pt-1 pb-2 md:p-0"
          style={{ backgroundColor: 'var(--bg-canvas)' }}
        >
          <div
            className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div ref={playerHostRef} className="yt-player-host absolute inset-0 w-full h-full" />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <h1
              className="font-serif-bible text-xl sm:text-2xl font-medium tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {video.title}
            </h1>

            <div className="flex items-center gap-3">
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
                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border cursor-pointer transition-colors hover:opacity-80"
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

          {/* Ultra-thin accent scrub preview bar */}
          <div className="mt-3 h-[2px] w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border-subtle)' }}>
            <div
              className="h-full transition-all duration-150"
              style={{ width: `${progressRatio}%`, backgroundColor: 'var(--accent)' }}
            />
          </div>
        </section>

        {/* Apple Music-grade Animated CC Stage */}
        <section className="relative mt-6 flex-1 min-h-[280px]">
          <div
            ref={ccContainerRef}
            onScroll={handleUserScroll}
            onMouseEnter={() => setHoveringCC(true)}
            onMouseLeave={() => setHoveringCC(false)}
            className="cc-edge-mask h-[52vh] min-h-[260px] md:h-[330px] overflow-y-auto px-2 sm:px-6 py-12 sm:py-16 space-y-5 sm:space-y-6 scroll-smooth"
            style={{ scrollbarWidth: 'none' }}
          >
            {enrichedCues.map((cue, idx) => {
              const dist = Math.abs(idx - activeIdx);
              const isActive = dist === 0;
              const blurPx = hoveringCC
                ? 0
                : dist === 0
                  ? 0
                  : dist === 1
                    ? 1.2
                    : dist === 2
                      ? 2.6
                      : 4;
              const opacity = hoveringCC
                ? isActive
                  ? 1
                  : 0.62
                : dist === 0
                  ? 1
                  : dist === 1
                    ? 0.42
                    : dist === 2
                      ? 0.22
                      : 0.14;

              return (
                <button
                  key={cue.id}
                  ref={(el) => {
                    lineRefs.current[cue.id] = el;
                  }}
                  type="button"
                  onClick={() => handleSeek(cue)}
                  className="cc-blur-line w-full text-left flex items-baseline gap-4 cursor-pointer transition-all duration-300"
                  style={{
                    opacity,
                    filter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
                    transform: isActive ? 'scale(1.015)' : 'scale(0.99)',
                    transformOrigin: 'left center',
                  }}
                >
                  <span
                    className="font-mono-ref text-[11px] shrink-0 hidden sm:inline-block w-11"
                    style={{ color: isActive ? 'var(--accent)' : 'var(--text-subtle)' }}
                  >
                    {formatTimestamp(cue.start)}
                  </span>

                  <div className="flex-1 max-w-[46ch]">
                    {subtitleMode !== 'en' && (
                      <p
                        className="text-[21px] sm:text-[25px] leading-[1.42] font-semibold tracking-tight"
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
                                  className={`karaoke-word mr-[0.28em] ${isPast ? 'is-past' : isFuture ? 'is-future' : ''}`}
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
                        className="text-[21px] sm:text-[24px] leading-[1.42] font-semibold tracking-tight"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {cue.en ?? cue.vi}
                      </p>
                    )}

                    {subtitleMode === 'bilingual' && cue.en && (
                      <p
                        className="text-[14px] sm:text-[15px] italic mt-1.5 leading-relaxed"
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
              className="absolute bottom-3 left-1/2 -translate-x-1/2 text-[12px] px-3.5 py-1.5 rounded-full border cursor-pointer backdrop-blur-md transition-opacity"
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
      </main>

      {/* Minimal Import YouTube + SRT Modal */}
      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(10, 10, 8, 0.72)', backdropFilter: 'blur(6px)' }}
        >
          <form
            onSubmit={handleImportSubmit}
            className="w-full max-w-md rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: '#1A1916', borderColor: '#2C2A25', color: '#E8E3D9' }}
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
              <span className="text-xs" style={{ color: '#9E978B' }}>Đường dẫn YouTube hoặc Video ID</span>
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://youtube.com/watch?v=..."
                className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                style={{ backgroundColor: '#121210', borderColor: '#2C2A25', color: '#E8E3D9' }}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs" style={{ color: '#9E978B' }}>Tiêu đề bài học</span>
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Ví dụ: Tổng quan Giăng 4"
                className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                style={{ backgroundColor: '#121210', borderColor: '#2C2A25', color: '#E8E3D9' }}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs" style={{ color: '#9E978B' }}>Dán nội dung .SRT hoặc .VTT (tùy chọn)</span>
              <textarea
                rows={4}
                value={srtInput}
                onChange={(e) => setSrtInput(e.target.value)}
                placeholder="00:00:01,000 --> 00:00:04,000&#10;Nội dung phụ đề..."
                className="w-full px-3 py-2 text-xs font-mono-ref rounded-xl border outline-none resize-none"
                style={{ backgroundColor: '#121210', borderColor: '#2C2A25', color: '#E8E3D9' }}
              />
            </label>

            {importError && <p className="text-xs text-red-400">{importError}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="text-xs px-3.5 py-2 rounded-xl cursor-pointer"
                style={{ color: '#9E978B' }}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer"
                style={{ backgroundColor: '#C9A46B', color: '#121210' }}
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
