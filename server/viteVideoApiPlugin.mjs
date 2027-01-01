import { readManifest, resolveVideo, scanChannel } from './videoResolver.mjs';

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let raw = '';
    const fail = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };
    req.on('data', (chunk) => {
      if (settled) return;
      raw += chunk;
      if (raw.length > 64 * 1024) {
        fail(new Error('Request body quá lớn.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (settled) return;
      if (!raw.trim()) {
        settled = true;
        resolve({});
        return;
      }
      try {
        settled = true;
        resolve(JSON.parse(raw));
      } catch {
        fail(new Error('JSON không hợp lệ.'));
      }
    });
    req.on('error', fail);
  });
}

function isAllowedDevPost(req) {
  const ct = String(req.headers['content-type'] || '').toLowerCase();
  if (!ct.includes('application/json')) return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsed = new URL(String(origin));
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload, null, 2));
}

/**
 * Vite dev-server plugin exposing the exact backend API contract:
 *   - POST /api/videos/resolve  { youtubeUrl, downloadSubtitles?, allowAutoFallback? }
 *   - POST /api/videos/scan     { channelUrl, limit? }
 *   - GET  /api/videos/manifest
 */
export function viteVideoApiPlugin() {
  return {
    name: 'bible-study-video-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const urlPath = (req.url || '').split('?')[0];

        if (req.method === 'GET' && urlPath === '/api/videos/manifest') {
          try {
            const manifest = await readManifest();
            sendJson(res, 200, manifest);
          } catch (err) {
            sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
          }
          return;
        }

        if (req.method === 'POST' && urlPath === '/api/videos/resolve') {
          if (!isAllowedDevPost(req)) {
            sendJson(res, 403, { error: 'Forbidden: expected local JSON request.' });
            return;
          }
          try {
            const body = await readJsonBody(req);
            const target = body.youtubeUrl || body.url || body.youtubeId;
            const result = await resolveVideo(target, {
              downloadSubtitles: body.downloadSubtitles !== false,
              allowAutoFallback: body.allowAutoFallback !== false,
            });
            sendJson(res, 200, { ...result, vttPath: result.vttUrl });
          } catch (err) {
            sendJson(res, 400, { error: err instanceof Error ? err.message : String(err) });
          }
          return;
        }

        if (req.method === 'POST' && urlPath === '/api/videos/scan') {
          if (!isAllowedDevPost(req)) {
            sendJson(res, 403, { error: 'Forbidden: expected local JSON request.' });
            return;
          }
          try {
            const body = await readJsonBody(req);
            const result = await scanChannel(body.channelUrl || body.url, {
              limit: body.limit ?? 100,
            });
            sendJson(res, 200, result);
          } catch (err) {
            sendJson(res, 400, { error: err instanceof Error ? err.message : String(err) });
          }
          return;
        }

        next();
      });
    },
  };
}
