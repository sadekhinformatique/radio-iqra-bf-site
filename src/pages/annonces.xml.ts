import type { APIRoute } from 'astro';

import { SITE } from '../config';
import { announcementExcerpt, announcementHref, announcementText } from '../lib/announcements';
import { readPublishedAnnouncements } from '../lib/content';

export const prerender = false;

function escapeXml(value: string): string {
  return value.replace(/[<>&'"]/g, (character) => {
    switch (character) {
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '&':
        return '&amp;';
      case "'":
        return '&apos;';
      default:
        return '&quot;';
    }
  });
}

/** Flux RSS des annonces publiées. */
export const GET: APIRoute = async () => {
  const announcements = await readPublishedAnnouncements();
  const items = announcements
    .map(
      (announcement) => `<item>
<title>${escapeXml(announcement.title)}</title>
<link>${new URL(announcementHref(announcement), SITE.url).toString()}</link>
<guid isPermaLink="true">${new URL(announcementHref(announcement), SITE.url).toString()}</guid>
<pubDate>${new Date(announcement.createdAt).toUTCString()}</pubDate>
<description>${escapeXml(announcementExcerpt(announcement, 400))}</description>
<content:encoded><![CDATA[${announcementText(announcement)}]]></content:encoded>
</item>`,
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
<title>RADIO IQRA BF - Annonces</title>
<link>${SITE.url}/actualites/</link>
<atom:link href="${SITE.url}/annonces.xml" rel="self" type="application/rss+xml" />
<description>Annonces et actualités de RADIO IQRA BF.</description>
<language>fr</language>
${items}
</channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
