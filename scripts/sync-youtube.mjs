#!/usr/bin/env node
import { resolveVideo, scanChannel } from '../server/videoResolver.mjs';

const [, , command, target, ...rest] = process.argv;

function parseFlagValue(flag, fallback) {
  const idx = rest.indexOf(flag);
  if (idx === -1 || idx + 1 >= rest.length) return fallback;
  return rest[idx + 1];
}

async function main() {
  if (!command || !target) {
    console.error(
      [
        'Cách dùng:',
        '  node scripts/sync-youtube.mjs resolve <youtubeUrlOrId> [--no-sub]',
        '  node scripts/sync-youtube.mjs scan <channelUrl> [--limit 50]',
      ].join('\n'),
    );
    process.exit(1);
  }

  if (command === 'resolve') {
    const downloadSubtitles = !rest.includes('--no-sub');
    const result = await resolveVideo(target, { downloadSubtitles });
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (command === 'scan') {
    const limit = Number(parseFlagValue('--limit', '100'));
    const result = await scanChannel(target, { limit });
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  console.error(`Lệnh không hợp lệ: ${command}`);
  process.exit(1);
}

main().catch((err) => {
  console.error('Lỗi:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
