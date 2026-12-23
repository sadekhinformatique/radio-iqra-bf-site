import type { APIRoute } from 'astro';

import { getAudioEntry } from '../../../lib/audio-index';

export const prerender = false;

const AZURACAST_ORIGIN = 'https://a10.asurahosting.com';
const STATION_ID = 524;
const UPSTREAM_TIMEOUT_MS = 20_000;

const FORWARDED_HEADERS = [
  'content-type',
  'content-length',
  'content-range',
  'accept-ranges',
  'last-modified',
] as const;

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range, Accept',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
};

export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: CORS_HEADERS });

/**
 * Proxy audio du système d'apprentissage.
 * L'application cliente ne connaît que la clé logique (ex. /audio/ar/001001) ;
 * la clé API AzuraCast reste côté serveur et seuls les médias de l'index sont servis.
 */
export const GET: APIRoute = async ({ params, request }) => {
  const set = params.set ?? '';
  const key = (params.key ?? '').replace(/\.(?:mp3|ogg|opus)$/i, '');

  let entry;
  try {
    entry = await getAudioEntry(set, key);
  } catch {
    return new Response('Index audio indisponible.', { status: 503 });
  }
  if (!entry) {
    return new Response('Audio introuvable.', { status: 404, headers: CORS_HEADERS });
  }

  const apiKey = process.env.AZURACAST_API_KEY;
  if (!apiKey) {
    return new Response('Service audio non configuré.', { status: 503, headers: CORS_HEADERS });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const headers: Record<string, string> = {
      'X-API-Key': apiKey,
      Accept: 'audio/*',
    };
    const range = request.headers.get('range');
    if (range) headers.Range = range;

    const upstream = await fetch(
      `${AZURACAST_ORIGIN}/api/station/${STATION_ID}/file/${entry.fileId}/play`,
      { headers, signal: controller.signal },
    );
    if (!upstream.ok) {
      return new Response('Audio temporairement indisponible.', { status: 502 });
    }

    const responseHeaders = new Headers(CORS_HEADERS);
    for (const name of FORWARDED_HEADERS) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    responseHeaders.set('Cache-Control', 'public, max-age=3600');
    responseHeaders.set('X-Content-Type-Options', 'nosniff');

    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch {
    return new Response('Audio temporairement indisponible.', { status: 504 });
  } finally {
    clearTimeout(timer);
  }
};
