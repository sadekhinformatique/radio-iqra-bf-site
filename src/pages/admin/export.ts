import type { APIRoute } from 'astro';

import { appendAudit } from '../../lib/audit';
import { readAnnouncements, readPrograms, readSiteContent } from '../../lib/content';

export const prerender = false;

/** Sauvegarde JSON des contenus éditables (protégée par le middleware admin). */
export const GET: APIRoute = async () => {
  const [site, announcements, programs] = await Promise.all([
    readSiteContent(),
    readAnnouncements(),
    readPrograms(),
  ]);
  await appendAudit({ actor: 'admin', action: 'content-exported' });

  const body = JSON.stringify(
    { exportedAt: new Date().toISOString(), site, announcements, programs },
    null,
    2,
  );
  return new Response(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="radio-iqra-bf-contenu-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
    },
  });
};
