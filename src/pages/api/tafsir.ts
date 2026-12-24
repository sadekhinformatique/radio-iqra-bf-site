import type { APIRoute } from 'astro';

import { fetchTafsir, findTafsirSource, tafsirUrl } from '../../lib/tafsir';

export const prerender = false;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=1800',
    },
  });
}

export const GET: APIRoute = async ({ url }) => {
  const book = url.searchParams.get('book') ?? '';
  const surah = Number(url.searchParams.get('surah'));
  const verse = Number(url.searchParams.get('verse'));

  if (!findTafsirSource(book) || !Number.isInteger(surah) || !Number.isInteger(verse)) {
    return json({ error: 'Paramètres invalides.' }, 400);
  }
  if (surah < 1 || surah > 114 || verse < 1 || verse > 286) {
    return json({ error: 'Sourate ou verset hors limites.' }, 400);
  }

  const result = await fetchTafsir(book, surah, verse);
  if (!result) {
    return json(
      { error: 'Tafsir indisponible pour le moment.', sourceUrl: tafsirUrl(book, surah, verse) },
      502,
    );
  }
  return json(result);
};
