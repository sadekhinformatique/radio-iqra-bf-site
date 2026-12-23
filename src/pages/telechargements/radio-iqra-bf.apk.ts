import type { APIRoute } from 'astro';

import { APK_RELEASE } from '../../data/apk';

export const prerender = false;

/**
 * Lien public stable de l'APK Android : redirige vers l'asset de la dernière
 * GitHub Release (le fichier dépasse la limite de 100 Mo d'un fichier Git).
 */
export const GET: APIRoute = () =>
  new Response(null, {
    status: 302,
    headers: {
      Location: APK_RELEASE.downloadUrl,
      'Cache-Control': 'public, max-age=300',
    },
  });
