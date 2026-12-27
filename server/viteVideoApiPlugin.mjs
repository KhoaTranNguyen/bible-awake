import { readManifest, resolveVideo, scanChannel } from './videoResolver.mjs';

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) {
        reject(new Error('Request body quá lớn.'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('JSON không hợp lệ.'));
      }
    });
    req.on('error', reject);
  });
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
          try {
            const body = await readJsonBody(req);
            const target = body.youtubeUrl || body.url || body.youtubeId;
            const result = await resolveVideo(target, {
              downloadSubtitles: body.downloadSubtitles !== false,
              allowAutoFallback: body.allowAutoFallback !== false,
            });
            sendJson(res, 200, result);
          } catch (err) {
            sendJson(res, 400, { error: err instanceof Error ? err.message : String(err) });
          }
          return;
        }

        if (req.method === 'POST' && urlPath === '/api/videos/scan') {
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
