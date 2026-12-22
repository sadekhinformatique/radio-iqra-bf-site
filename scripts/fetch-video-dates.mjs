/*
 * Complète src/data/videos.json avec la date de publication YouTube.
 * yt-dlp est requis (python -m yt_dlp). Concurrence limitée pour ne pas
 * déclencher de limitation côté YouTube.
 *
 * Usage : node scripts/fetch-video-dates.mjs [--force]
 */
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataPath = resolve(root, 'src/data/videos.json');
const force = process.argv.includes('--force');
const CONCURRENCY = 4;

const videos = JSON.parse(readFileSync(dataPath, 'utf8'));
const pending = videos.filter((video) => force || !video.uploadDate);

function label(isoDate) {
  if (!isoDate) return null;
  const date = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}

async function fetchDate(video) {
  try {
    const { stdout } = await execFileAsync(
      'python',
      [
        '-m',
        'yt_dlp',
        '--skip-download',
        '--no-warnings',
        '--print',
        '%(upload_date)s',
        `https://www.youtube.com/watch?v=${video.id}`,
      ],
      { timeout: 120_000, windowsHide: true },
    );
    const raw = stdout.trim();
    if (!/^\d{8}$/.test(raw)) return false;
    video.uploadDate = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
    video.uploadDateLabel = label(video.uploadDate);
    return true;
  } catch {
    return false;
  }
}

let cursor = 0;
let updated = 0;

async function worker() {
  while (cursor < pending.length) {
    const index = cursor;
    cursor += 1;
    const video = pending[index];
    if (await fetchDate(video)) updated += 1;
    process.stdout.write(`\r${updated}/${pending.length} dates récupérées`);
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
writeFileSync(dataPath, `${JSON.stringify(videos, null, 2)}\n`, 'utf8');
console.log(`\n${updated} date(s) ajoutée(s) dans ${dataPath}`);
