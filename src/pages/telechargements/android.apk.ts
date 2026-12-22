import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { APIRoute } from 'astro';

import { getDataDir } from '../../lib/content';

export const prerender = false;

const APK_NAME = 'radio-iqra-bf.apk';

/**
 * Téléchargement direct de l'APK Android stocké sur le volume de l'application
 * (`/data/downloads/radio-iqra-bf.apk` en production). Aucun chemin fourni par
 * l'utilisateur : le nom du fichier est fixe.
 */
export const GET: APIRoute = () => {
  const file = path.join(getDataDir(), 'downloads', APK_NAME);
  if (!existsSync(file)) {
    return new Response('APK indisponible pour le moment.', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  const stats = statSync(file);
  const stream = Readable.toWeb(createReadStream(file)) as unknown as ReadableStream;
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Length': String(stats.size),
      'Content-Disposition': 'attachment; filename="RADIO-IQRA-BF.apk"',
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
