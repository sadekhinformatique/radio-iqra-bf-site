import type { APIRoute } from 'astro';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { contentTypeForFile, getMediaDir, isMediaFileName } from '../../lib/media';

export const prerender = false;

/** Images (WebP) et pièces jointes des annonces, lues dans le volume de données. */
export const GET: APIRoute = async ({ params }) => {
  const file = params.file ?? '';
  if (!isMediaFileName(file)) {
    return new Response('Fichier introuvable.', { status: 404 });
  }

  try {
    const data = await readFile(path.join(getMediaDir(), file));
    const headers: Record<string, string> = {
      'Content-Type': contentTypeForFile(file),
      'Content-Length': String(data.byteLength),
      'Cache-Control': 'public, max-age=31536000, immutable',
    };
    if (file.endsWith('.webp')) {
      headers['Content-Disposition'] = 'inline';
    } else {
      headers['Content-Disposition'] = `inline; filename="${file}"`;
    }
    return new Response(new Uint8Array(data), { headers });
  } catch {
    return new Response('Fichier introuvable.', { status: 404 });
  }
};
