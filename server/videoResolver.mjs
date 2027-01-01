import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

const DEFAULT_SUBTITLE_DIR = path.resolve(process.cwd(), 'public', 'data', 'subtitles');
const DEFAULT_MANIFEST_PATH = path.join(DEFAULT_SUBTITLE_DIR, 'manifest.json');

/**
 * Resolve yt-dlp executable path (supports PATH and ~/.local/bin/yt-dlp).
 */
export function getYtDlpBin() {
  if (process.env.YTDLP_BIN) return process.env.YTDLP_BIN;
  const localBin = path.join(process.env.HOME || '', '.local', 'bin', 'yt-dlp');
  if (existsSync(localBin)) return localBin;
  return 'yt-dlp';
}

/**
 * Extract and validate an 11-char YouTube video ID from a URL or bare ID.
 */
export function extractYouTubeId(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Thiếu đường dẫn hoặc mã video YouTube.');

  if (YT_ID_RE.test(raw)) return raw;

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`URL YouTube không hợp lệ: ${raw}`);
  }

  if (!ALLOWED_YT_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Chỉ chấp nhận liên kết từ YouTube (nhận: ${parsed.hostname}).`);
  }

  let candidate = '';
  if (parsed.hostname.toLowerCase() === 'youtu.be') {
    candidate = parsed.pathname.replace(/^\/+/, '').split('/')[0];
  } else if (parsed.pathname.startsWith('/shorts/')) {
    candidate = parsed.pathname.split('/')[2] || '';
  } else if (parsed.pathname.startsWith('/embed/')) {
    candidate = parsed.pathname.split('/')[2] || '';
  } else {
    candidate = parsed.searchParams.get('v') || '';
  }

  if (!YT_ID_RE.test(candidate)) {
    throw new Error(`Không tìm thấy mã video YouTube hợp lệ trong: ${raw}`);
  }
  return candidate;
}

/**
 * Validate a YouTube channel URL (e.g. https://www.youtube.com/@KinhThanhUngDung).
 */
export function validateChannelUrl(input) {
  const raw = String(input || '').trim();
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`URL kênh YouTube không hợp lệ: ${raw}`);
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`Chỉ chấp nhận giao thức http/https (nhận: ${parsed.protocol}).`);
  }
  if (!ALLOWED_YT_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Chỉ chấp nhận URL kênh YouTube (nhận: ${parsed.hostname}).`);
  }
  return parsed.toString();
}

/**
 * Default local filesystem storage adapter.
 * When deploying as a full web-app, replace this with an adapter that uploads
 * the VTT buffer to Supabase Storage / Cloudflare R2 / S3 and returns its public URL.
 */
export function createLocalStorageAdapter(subtitleDir = DEFAULT_SUBTITLE_DIR) {
  return {
    name: 'local-public',
    async saveVtt(youtubeId, sourceFilePath) {
      await mkdir(subtitleDir, { recursive: true });
      const targetName = `${youtubeId}.vi.vtt`;
      const targetPath = path.join(subtitleDir, targetName);
      await rename(sourceFilePath, targetPath);
      const info = await stat(targetPath);
      return {
        storedBy: 'local-public',
        vttPath: targetPath,
        vttUrl: `/data/subtitles/${targetName}`,
        bytes: info.size,
      };
    },
  };
}

/**
 * Read the local subtitle manifest JSON.
 */
export async function readManifest(manifestPath = DEFAULT_MANIFEST_PATH) {
  try {
    const raw = await readFile(manifestPath, 'utf-8');
    const data = JSON.parse(raw);
    return typeof data === 'object' && data !== null ? data : { videos: {} };
  } catch {
    return { updatedAt: null, videos: {} };
  }
}

/**
 * Upsert one resolved video record into the local subtitle manifest.
 */
async function upsertManifest(record, manifestPath = DEFAULT_MANIFEST_PATH) {
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const manifest = await readManifest(manifestPath);
  const next = {
    updatedAt: new Date().toISOString(),
    videos: {
      ...(manifest.videos || {}),
      [record.youtubeId]: record,
    },
  };
  await writeFile(manifestPath, JSON.stringify(next, null, 2) + '\n', 'utf-8');
  return next;
}

/**
 * Check if a metadata dictionary contains a Vietnamese subtitle track.
 */
function hasVietnameseTrack(trackMap) {
  if (!trackMap || typeof trackMap !== 'object') return false;
  return Object.keys(trackMap).some((lang) => lang === 'vi' || lang.startsWith('vi-'));
}

async function runYtDlp(args, timeoutMs = 45000) {
  const bin = getYtDlpBin();
  const { stdout } = await execFileAsync(bin, args, {
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
  });
  return stdout;
}

async function downloadBestVietnameseVtt(videoUrl, youtubeId, subtitleDir, preferManual) {
  const tmpDir = path.join(subtitleDir, '.tmp-' + youtubeId + '-' + Date.now());
  await mkdir(tmpDir, { recursive: true });

  const subFlag = preferManual ? '--write-subs' : '--write-auto-subs';
  const args = [
    '--skip-download',
    '--no-playlist',
    subFlag,
    '--sub-langs',
    'vi,vi-VN',
    '--sub-format',
    'vtt',
    '-o',
    path.join(tmpDir, '%(id)s.%(ext)s'),
    videoUrl,
  ];

  try {
    await runYtDlp(args, 60000);
    const files = await readdir(tmpDir);
    const vttFile = files.find((f) => f.endsWith('.vtt'));
    if (!vttFile) {
      await rm(tmpDir, { recursive: true, force: true });
      return null;
    }
    return { tmpDir, filePath: path.join(tmpDir, vttFile) };
  } catch {
    await rm(tmpDir, { recursive: true, force: true });
    return null;
  }
}

/**
 * Resolve a single YouTube video URL/ID: extract metadata + download best Vietnamese VTT subtitle.
 */
export async function resolveVideo(youtubeUrlOrId, options = {}) {
  const {
    downloadSubtitles = true,
    allowAutoFallback = true,
    subtitleDir = DEFAULT_SUBTITLE_DIR,
    manifestPath = DEFAULT_MANIFEST_PATH,
    storage = createLocalStorageAdapter(subtitleDir),
    updateManifest = true,
  } = options;

  const youtubeId = extractYouTubeId(youtubeUrlOrId);
  const canonicalUrl = `https://www.youtube.com/watch?v=${youtubeId}`;

  const rawJson = await runYtDlp([
    '--dump-single-json',
    '--skip-download',
    '--no-playlist',
    canonicalUrl,
  ]);
  const meta = JSON.parse(rawJson);

  const hasManualViSub = hasVietnameseTrack(meta.subtitles);
  const hasAutoViSub = hasVietnameseTrack(meta.automatic_captions);

  let subtitleSource = 'none';
  let vttUrl = null;
  let vttPath = null;
  let storedBy = null;
  let vttBytes = 0;

  if (downloadSubtitles && (hasManualViSub || (allowAutoFallback && hasAutoViSub))) {
    let downloaded = null;
    if (hasManualViSub) {
      downloaded = await downloadBestVietnameseVtt(canonicalUrl, youtubeId, subtitleDir, true);
      if (downloaded) subtitleSource = 'manual';
    }
    if (!downloaded && allowAutoFallback && hasAutoViSub) {
      downloaded = await downloadBestVietnameseVtt(canonicalUrl, youtubeId, subtitleDir, false);
      if (downloaded) subtitleSource = 'auto';
    }
    if (downloaded) {
      try {
        const saved = await storage.saveVtt(youtubeId, downloaded.filePath);
        vttUrl = saved.vttUrl;
        vttPath = saved.vttPath;
        storedBy = saved.storedBy;
        vttBytes = saved.bytes;
      } finally {
        await rm(downloaded.tmpDir, { recursive: true, force: true });
      }
    }
  } else if (hasManualViSub) {
    subtitleSource = 'manual';
  } else if (hasAutoViSub) {
    subtitleSource = 'auto';
  }

  const record = {
    youtubeId,
    youtubeUrl: `https://youtu.be/${youtubeId}`,
    title: meta.title || '',
    channel: meta.channel || meta.uploader || '',
    durationSec: Number(meta.duration || 0),
    uploadDate: meta.upload_date || null,
    thumbnailUrl: meta.thumbnail || `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
    hasManualViSub,
    hasAutoViSub,
    subtitleSource,
    vttUrl,
    vttPath,
    vttBytes,
    storedBy,
    resolvedAt: new Date().toISOString(),
  };

  if (updateManifest) {
    await upsertManifest(record, manifestPath);
  }

  return record;
}

/**
 * Index videos from a YouTube channel (flat playlist metadata — fast & lightweight).
 */
export async function scanChannel(channelUrl, options = {}) {
  const { limit = 100 } = options;
  const safeUrl = validateChannelUrl(channelUrl);
  const parsedChannel = new URL(safeUrl);
  if (!parsedChannel.pathname.includes('/videos')) {
    parsedChannel.pathname = parsedChannel.pathname.replace(/\/+$/, '') + '/videos';
  }
  const targetUrl = parsedChannel.toString();

  const args = [
    '--flat-playlist',
    '--dump-json',
    '--playlist-end',
    String(Math.max(1, Math.min(1000, Number(limit) || 100))),
    targetUrl,
  ];

  const stdout = await runYtDlp(args, 60000);
  const videos = stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const item = JSON.parse(line);
      return {
        youtubeId: item.id,
        youtubeUrl: `https://youtu.be/${item.id}`,
        title: item.title || '',
        durationSec: Number(item.duration || 0),
      };
    });

  return {
    channelUrl: safeUrl,
    scannedAt: new Date().toISOString(),
    count: videos.length,
    videos,
  };
}
