import { useState, type FormEvent } from 'react';
import { CheckCircle2, Film, Loader2, AlertCircle, Link2 } from 'lucide-react';
import { TopNav } from '../components/TopNav';
import { CurriculumStageList } from '../components/CurriculumStageList';

interface ResolvedVideoResult {
  youtubeId: string;
  youtubeUrl: string;
  title: string;
  channel: string;
  durationSec: number;
  thumbnailUrl: string;
  hasManualViSub: boolean;
  hasAutoViSub: boolean;
  subtitleSource: 'manual' | 'auto' | 'none';
  vttUrl: string | null;
  vttBytes: number;
  storedBy: string | null;
}

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function AdminPage() {
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ResolvedVideoResult | null>(null);

  const handleResolve = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch('/api/videos/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ youtubeUrl: trimmed, downloadSubtitles: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Không thể xử lý video (HTTP ${res.status}).`);
      }
      setResult(data as ResolvedVideoResult);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không kết nối được API `/api/videos/resolve`. Hãy đảm bảo bạn đang chạy `npm run dev`.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      <TopNav
        rightSlot={
          <span
            className="font-mono-ref text-[11px] px-2 py-0.5 rounded-full whitespace-nowrap"
            style={{ color: 'var(--accent)', backgroundColor: 'var(--bg-panel)' }}
          >
            Quản trị
          </span>
        }
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 pb-24">
        <header className="mb-8">
          <p
            className="font-mono-ref text-[11px] tracking-[0.2em] uppercase mb-1.5"
            style={{ color: 'var(--text-subtle)' }}
          >
            Trang soạn bài &amp; quản trị
          </p>
          <h1
            className="font-serif-bible text-3xl sm:text-4xl font-semibold tracking-tight mb-2"
            style={{ color: 'var(--text-primary)' }}
          >
            Quản Lý Lộ Trình &amp; Video
          </h1>
          <p className="text-[13.5px]" style={{ color: 'var(--text-muted)' }}>
            Dán link YouTube để tự động bóc thông tin video + tải phụ đề tiếng Việt (.vi.vtt), và
            theo dõi tiến độ biên soạn toàn bộ 78 bài học.
          </p>
        </header>

        {/* Auto YouTube Video & Subtitle Resolver */}
        <section
          className="rounded-2xl border p-5 sm:p-6 mb-4"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-center gap-2 mb-3">
            <Film size={16} style={{ color: 'var(--accent)' }} />
            <h2
              className="font-serif-bible text-lg font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              Tự động thêm video &amp; phụ đề CC
            </h2>
          </div>

          <form onSubmit={handleResolve} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-subtle)' }}
              />
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Dán link YouTube (vd: https://youtu.be/9RU98lyPmSQ)..."
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border text-[13.5px] outline-none focus:ring-1"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <button
              type="submit"
              disabled={loading || !urlInput.trim()}
              className="tactile-btn inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Đang lấy dữ liệu...
                </>
              ) : (
                'Lấy thông tin & phụ đề'
              )}
            </button>
          </form>

          {error && (
            <div
              className="mt-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[12.5px]"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <AlertCircle size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div
              className="mt-4 rounded-xl border p-3.5 flex flex-col sm:flex-row gap-4"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--sage)',
              }}
            >
              <img
                src={result.thumbnailUrl}
                alt={result.title}
                className="w-full sm:w-40 aspect-video object-cover rounded-lg shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1.5 text-[12.5px]">
                <div className="flex items-start gap-1.5">
                  <CheckCircle2 size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--sage)' }} />
                  <p className="font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {result.title}
                  </p>
                </div>
                <p style={{ color: 'var(--text-muted)' }}>
                  ID: <span className="font-mono-ref">{result.youtubeId}</span> · Thời lượng:{' '}
                  <span className="font-mono-ref">{formatDuration(result.durationSec)}</span> · Kênh:{' '}
                  {result.channel}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor:
                        result.subtitleSource === 'manual' ? 'var(--sage-soft)' : 'var(--bg-panel)',
                      color:
                        result.subtitleSource === 'manual' ? 'var(--sage)' : 'var(--text-primary)',
                    }}
                  >
                    {result.subtitleSource === 'manual'
                      ? 'Phụ đề tay tiếng Việt ✓'
                      : result.subtitleSource === 'auto'
                        ? 'Phụ đề tự động (vi)'
                        : 'Chưa có phụ đề vi'}
                  </span>
                  {result.vttUrl && (
                    <span className="font-mono-ref text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                      {result.vttUrl} ({Math.round(result.vttBytes / 1024)} KB)
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Full 26-stage / 78-lesson editorial tracker */}
        <CurriculumStageList />
      </main>
    </div>
  );
}
