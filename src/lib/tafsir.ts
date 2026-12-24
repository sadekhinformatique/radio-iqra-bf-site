/**
 * Les 6 sources de tafsir (commentaire du Coran) publiées sur holyquran.net.
 * Le texte est récupéré à la demande, mis en cache en mémoire, puis affiché en arabe.
 */

export interface TafsirSource {
  id: string;
  nameAr: string;
  nameFr: string;
  authorAr: string;
  authorFr: string;
}

export const TAFSIR_SOURCES: TafsirSource[] = [
  {
    id: 'almizan',
    nameAr: 'الميزان في تفسير القرآن',
    nameFr: 'Al-Mizan',
    authorAr: 'العلامة محمد حسين الطباطبائي',
    authorFr: 'Allama Muhammad Husayn Tabatabai',
  },
  {
    id: 'taqreeb',
    nameAr: 'تقريب القرآن',
    nameFr: 'Taqrib al-Quran',
    authorAr: 'السيد محمد الحسيني الشيرازي',
    authorFr: 'Sayyid Muhammad al-Husayni al-Shirazi',
  },
  {
    id: 'noor',
    nameAr: 'نور الثقلين',
    nameFr: 'Nour ath-Thaqalayn',
    authorAr: 'الشيخ عبد علي بن جمعة العروسي الحويزي',
    authorFr: 'Cheikh Abd Ali al-Huwayzi',
  },
  {
    id: 'majma',
    nameAr: 'مجمع البيان',
    nameFr: 'Majma al-Bayan',
    authorAr: 'الفضل بن الحسن الطبرسي',
    authorFr: 'Al-Fadl ibn al-Hasan at-Tabarsi',
  },
  {
    id: 'shubbar',
    nameAr: 'تفسير شبر',
    nameFr: 'Tafsir Shubbar',
    authorAr: 'السيد عبد الله شبر',
    authorFr: 'Sayyid Abdallah Shubbar',
  },
  {
    id: 'tebyan',
    nameAr: 'التبيان',
    nameFr: 'At-Tibyan',
    authorAr: 'الشيخ محمد بن الحسن الطوسي',
    authorFr: 'Cheikh Muhammad ibn al-Hasan at-Tusi',
  },
];

const BASE_URL = 'https://holyquran.net/tafseer/view.php';
const HIT_TTL_MS = 6 * 60 * 60 * 1000;
const MISS_TTL_MS = 5 * 60 * 1000;

export interface TafsirGroup {
  start: number;
  label: string;
}

export interface TafsirResult {
  book: string;
  surah: number;
  verse: number;
  title: string;
  paragraphs: string[];
  groups: TafsirGroup[];
  sourceUrl: string;
}

interface CacheEntry {
  until: number;
  value: TafsirResult | null;
}

const cache = new Map<string, CacheEntry>();

export function findTafsirSource(id: string): TafsirSource | undefined {
  return TAFSIR_SOURCES.find((source) => source.id === id);
}

export function tafsirUrl(book: string, surah: number, verse: number): string {
  return `${BASE_URL}?book=${encodeURIComponent(book)}&ch=${surah}&vr=${verse}`;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch {
        return '';
      }
    })
    .replace(/&#(\d+);/g, (_match, digits: string) => {
      try {
        return String.fromCodePoint(Number(digits));
      } catch {
        return '';
      }
    })
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function stripTags(value: string): string {
  return decodeEntities(
    value
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTafsir(html: string): { title: string; paragraphs: string[] } | null {
  const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : 'Tafsir';
  const marker = html.indexOf('class="tafseer-text');
  if (marker === -1) return null;
  const start = html.indexOf('>', marker);
  if (start === -1) return null;
  const end = html.indexOf('</div>', start);
  if (end === -1) return null;
  const block = html.slice(start + 1, end);
  const paragraphs: string[] = [];
  for (const match of block.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = stripTags(match[1]);
    if (text.length > 0) paragraphs.push(text);
  }
  if (paragraphs.length === 0) {
    const fallback = stripTags(block);
    if (fallback.length > 0) paragraphs.push(fallback);
  }
  return { title, paragraphs };
}

const GROUP_LINK_PATTERN =
  /href="[^"]*view\.php\?book=([a-z]+)(?:&amp;|&)ch=(\d+)(?:&amp;|&)vr=(\d+)"[^>]*>([^<]+)<\/a>/gi;

/** Liste des passages (groupes de versets) d'une sourate, lus dans le sommaire de la page. */
function extractGroups(html: string, book: string, surah: number): TafsirGroup[] {
  const groups = new Map<number, string>();
  for (const match of html.matchAll(GROUP_LINK_PATTERN)) {
    const [, linkBook, linkSurah, vr, rawLabel] = match;
    if (linkBook !== book || Number(linkSurah) !== surah) continue;
    const label = decodeEntities(rawLabel).replace(/\s+/g, ' ').trim();
    if (!label.includes('الآي')) continue;
    const start = Number(vr);
    if (Number.isInteger(start) && start >= 1 && !groups.has(start)) {
      groups.set(start, label);
    }
  }
  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([start, label]) => ({ start, label }));
}

export async function fetchTafsir(
  book: string,
  surah: number,
  verse: number,
): Promise<TafsirResult | null> {
  if (!findTafsirSource(book)) return null;
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) return null;
  if (!Number.isInteger(verse) || verse < 1 || verse > 286) return null;

  const key = `${book}:${surah}:${verse}`;
  const cached = cache.get(key);
  if (cached && cached.until > Date.now()) return cached.value;

  const sourceUrl = tafsirUrl(book, surah, verse);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(sourceUrl, {
      signal: controller.signal,
      headers: {
        'user-agent': 'RADIO-IQRA-BF-Site/1.0 (+https://radio-iqra-bf-site.fly.dev)',
      },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    const parsed = extractTafsir(html);
    if (!parsed || parsed.paragraphs.length === 0) throw new Error('Tafsir introuvable');
    const groups = extractGroups(html, book, surah);
    const value: TafsirResult = {
      book,
      surah,
      verse,
      title: parsed.title,
      paragraphs: parsed.paragraphs,
      groups: groups.length > 0 ? groups : [{ start: verse, label: `الآية ${verse}` }],
      sourceUrl,
    };
    cache.set(key, { until: Date.now() + HIT_TTL_MS, value });
    return value;
  } catch {
    cache.set(key, { until: Date.now() + MISS_TTL_MS, value: null });
    return null;
  } finally {
    clearTimeout(timer);
  }
}
