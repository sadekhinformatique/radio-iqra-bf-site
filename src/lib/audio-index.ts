import { readFile } from 'node:fs/promises';
import path from 'node:path';

/** Index AzuraCast des audios d'apprentissage : clé logique -> [unique_id, file_id]. */

export interface AudioEntry {
  uid: string;
  fileId: number;
}

type Sets = Record<string, Record<string, [string, number]>>;

const KEY_PATTERNS: Record<string, RegExp> = {
  ar: /^(?:\d{6}|bismillah|audhubillah)$/,
  fr: /^\d{6}$/,
  full: /^\d{3}$/,
};

const CACHE_MS = 5 * 60 * 1000;
let cache: { at: number; sets: Sets } | null = null;

function indexPath(): string {
  if (process.env.AUDIO_INDEX_PATH) return process.env.AUDIO_INDEX_PATH;
  return import.meta.env.PROD
    ? path.join(process.cwd(), 'audio-index.json')
    : path.join(process.cwd(), 'src', 'server', 'audio-index.json');
}

async function loadSets(): Promise<Sets> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.sets;
  const raw = await readFile(indexPath(), 'utf8');
  const parsed = JSON.parse(raw) as { sets?: Record<string, Record<string, unknown>> };
  const sets: Sets = {};
  for (const [set, entries] of Object.entries(parsed.sets ?? {})) {
    const clean: Record<string, [string, number]> = {};
    for (const [key, value] of Object.entries(entries)) {
      if (
        Array.isArray(value) &&
        typeof value[0] === 'string' &&
        typeof value[1] === 'number'
      ) {
        clean[key] = [value[0], value[1]];
      }
    }
    sets[set] = clean;
  }
  cache = { at: Date.now(), sets };
  return sets;
}

/** Retourne l'entrée si le couple ensemble/clé est valide et présent dans l'index. */
export async function getAudioEntry(set: string, key: string): Promise<AudioEntry | null> {
  const pattern = KEY_PATTERNS[set];
  if (!pattern || !pattern.test(key)) return null;
  const sets = await loadSets();
  const entry = sets[set]?.[key];
  if (!entry) return null;
  return { uid: entry[0], fileId: entry[1] };
}

/** Réservé aux tests. */
export function resetAudioIndexCache(): void {
  cache = null;
}
