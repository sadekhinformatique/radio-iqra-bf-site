import { z } from 'zod';

import { SITE } from '../config';

/** Catalogue audio à la demande de la station AzuraCast (API publique). */

const SongSchema = z.object({
  id: z.string(),
  art: z.string(),
  custom_fields: z.array(z.unknown()),
  text: z.string(),
  artist: z.string(),
  title: z.string(),
  album: z.string(),
  genre: z.string(),
  isrc: z.string(),
  lyrics: z.string(),
});

const OnDemandItemSchema = z.object({
  track_id: z.string().min(1),
  download_url: z.string().min(1),
  media: SongSchema,
});

const OnDemandResponseSchema = z.array(OnDemandItemSchema);

export type OnDemandItem = z.infer<typeof OnDemandItemSchema>;

const CACHE_MS = 5 * 60 * 1000;
let catalogCache: { at: number; items: OnDemandItem[] } | null = null;

/** Titre nettoyé (jamais d'espace initial brut), repli sur le champ texte. */
export function displayTitle(media: { title: string; text: string }): string {
  const value = media.title.trim().length > 0 ? media.title : media.text;
  return value.trim().replace(/\s+/g, ' ');
}

/** Résout l'URL média relative et refuse tout hôte ou schéma étranger. */
export function resolveMediaUrl(value: string): string | null {
  try {
    const url = new URL(value, SITE.stream.apiOrigin);
    const allowed = new URL(SITE.stream.apiOrigin).hostname.toLowerCase();
    if (url.protocol !== 'https:' || url.hostname.toLowerCase() !== allowed) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export async function fetchOnDemand(): Promise<OnDemandItem[]> {
  if (catalogCache && Date.now() - catalogCache.at < CACHE_MS) return catalogCache.items;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(SITE.stream.onDemand, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const items = OnDemandResponseSchema.parse(await response.json());
    catalogCache = { at: Date.now(), items };
    return items;
  } finally {
    clearTimeout(timer);
  }
}

/** Réservé aux tests. */
export function resetOnDemandCache(): void {
  catalogCache = null;
  headerCache.clear();
}

const HEADER_CACHE_MS = 60 * 60 * 1000;
const headerCache = new Map<
  string,
  { at: number; length: number; lastModified: string | null }
>();

/** Taille et date de modification du fichier audio (HEAD), avec cache mémoire. */
export async function fetchMediaHeaders(
  url: string,
): Promise<{ length: number; lastModified: string | null }> {
  const cached = headerCache.get(url);
  if (cached && Date.now() - cached.at < HEADER_CACHE_MS) {
    return { length: cached.length, lastModified: cached.lastModified };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);
  try {
    const response = await fetch(url, { method: 'HEAD', signal: controller.signal });
    const rawLength = Number(response.headers.get('content-length') ?? '0');
    const length = Number.isFinite(rawLength) && rawLength > 0 ? rawLength : 0;
    const lastModified = response.headers.get('last-modified');
    headerCache.set(url, { at: Date.now(), length, lastModified });
    return { length, lastModified };
  } catch {
    return { length: 0, lastModified: null };
  } finally {
    clearTimeout(timer);
  }
}
