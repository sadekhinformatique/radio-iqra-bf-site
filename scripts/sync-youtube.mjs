/*
 * Synchronise le catalogue public de la chaîne YouTube RADIO IQRA TV.
 * Usage :
 *   node scripts/sync-youtube.mjs
 *   node scripts/sync-youtube.mjs "https://www.youtube.com/@RADIOIQRA-TV"
 *   node scripts/sync-youtube.mjs "https://www.youtube.com/@RADIOIQRA-TV" --from <fichier-json-yt-dlp>
 *
 * yt-dlp doit être disponible (python -m yt_dlp). Le site est français :
 * les libellés (durée, vues) sont précalculés ici.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, 'src/data/videos.json');

const channelUrl = process.argv[2] ?? 'https://www.youtube.com/@RADIOIQRA-TV';
const fromIndex = process.argv.indexOf('--from');
const fromFile = fromIndex >= 0 ? process.argv[fromIndex + 1] : null;

function loadRaw() {
  if (fromFile) return readFileSync(resolve(fromFile), 'utf8');
  return execFileSync(
    'python',
    ['-m', 'yt_dlp', '--flat-playlist', '--dump-single-json', '--playlist-end', '500', channelUrl],
    { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
  );
}

function collectVideos(node, videos, seen) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const entry of node) collectVideos(entry, videos, seen);
    return;
  }
  if (
    node._type === 'url' &&
    typeof node.id === 'string' &&
    node.id.length === 11 &&
    !seen.has(node.id)
  ) {
    seen.add(node.id);
    videos.push(node);
    return;
  }
  if (Array.isArray(node.entries)) {
    for (const entry of node.entries) collectVideos(entry, videos, seen);
  }
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (value) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(secs)}` : `${minutes}:${pad(secs)}`;
}

const CATEGORY_RULES = [
  ['Binsga', /binsga|basinga/i],
  ['Magal', /magal|touba/i],
  ["Learner's Journal", /learner'?s journal/i],
  ['Conférences', /conf[eé]rence|plateau|sp[ée]cial/i],
  ['Ruqya', /ruq/i],
  ['Culture', /culture|inauguration|mosqu|d[ée]l[ée]gation/i],
];

function categoryFor(title, live) {
  for (const [category, pattern] of CATEGORY_RULES) {
    if (pattern.test(title)) return category;
  }
  return live ? 'Directs' : 'Autres';
}

const raw = loadRaw().replace(/^\uFEFF/, '');
const channel = JSON.parse(raw);
const collected = [];
collectVideos(channel, collected, new Set());

// Conserve les dates déjà récupérées par scripts/fetch-video-dates.mjs.
const previous = new Map();
try {
  const existing = JSON.parse(readFileSync(output, 'utf8'));
  if (Array.isArray(existing)) {
    for (const item of existing) previous.set(item.id, item);
  }
} catch {
  // Premier passage : aucun catalogue existant.
}

if (collected.length === 0) {
  throw new Error('Aucune vidéo trouvée dans la réponse YouTube.');
}

const numberFormat = new Intl.NumberFormat('fr-FR');
const videos = collected.map((video) => {
  const title = String(video.title ?? '').trim();
  const live = video.live_status === 'was_live';
  const views = Number.isFinite(video.view_count) ? video.view_count : 0;
  return {
    id: video.id,
    title,
    category: categoryFor(title, live),
    live,
    duration: Number.isFinite(video.duration) ? video.duration : 0,
    durationLabel: formatDuration(video.duration),
    views,
    viewsLabel: numberFormat.format(views),
    thumbnail: `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
    url: `https://www.youtube.com/watch?v=${video.id}`,
    uploadDate: previous.get(video.id)?.uploadDate ?? null,
    uploadDateLabel: previous.get(video.id)?.uploadDateLabel ?? null,
  };
});

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, `${JSON.stringify(videos, null, 2)}\n`, 'utf8');
console.log(`${videos.length} vidéos écrites dans ${output}`);
