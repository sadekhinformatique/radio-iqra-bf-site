/**
 * Mise en forme des annonces : nettoyage du HTML saisi dans l'éditeur.
 * Seules les balises de mise en forme sont gardées ; scripts et styles sont retirés.
 */

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
  'img',
  'figure',
  'figcaption',
  'hr',
]);

const BLOCK_TAGS = new Set(['p', 'h2', 'h3', 'li', 'blockquote', 'figure', 'figcaption']);

const SAFE_LINK = /^(https?:\/\/|mailto:|\/|#)/i;

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function readAttributes(source: string): Map<string, string> {
  const attributes = new Map<string, string>();
  const pattern = /([a-zA-Z_:][a-zA-Z0-9_:.-]*)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g;
  for (const match of source.matchAll(pattern)) {
    const name = match[1].toLowerCase();
    const raw = match[2];
    const value = raw ? raw.replace(/^['"]|['"]$/g, '') : '';
    attributes.set(name, value);
  }
  return attributes;
}

function buildTag(name: string, source: string, selfClosing: boolean): string {
  const attributes = readAttributes(source);

  if (name === 'a') {
    const href = (attributes.get('href') ?? '').trim();
    if (!href || !SAFE_LINK.test(href)) return '';
    const external = /^https?:\/\//i.test(href);
    const title = attributes.get('title');
    const parts = [`href="${escapeAttribute(href)}"`];
    if (title) parts.push(`title="${escapeAttribute(title)}"`);
    if (external) parts.push('target="_blank"', 'rel="noopener noreferrer"');
    return `<a ${parts.join(' ')}>`;
  }

  if (name === 'img') {
    const src = (attributes.get('src') ?? '').trim();
    if (!src || !SAFE_LINK.test(src)) return '';
    const alt = attributes.get('alt') ?? '';
    return `<img src="${escapeAttribute(src)}" alt="${escapeAttribute(alt)}" loading="lazy" decoding="async">`;
  }

  return selfClosing ? `<${name}>` : `<${name}>`;
}

/** Nettoie un fragment HTML : liste blanche de balises, liens et images contrôlés. */
export function sanitizeHtml(input: string): string {
  let html = input
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|form|input|textarea|select)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|style|iframe|object|embed|form|input|textarea|select)\b[^>]*>/gi, '')
    .replace(/<div\b/gi, '<p')
    .replace(/<\/div\s*>/gi, '</p>');

  html = html.replace(
    /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g,
    (_match, closing: string, rawName: string, rest: string) => {
      const name = rawName.toLowerCase();
      if (!ALLOWED_TAGS.has(name)) return '';
      const selfClosing = /\/\s*$/.test(rest);
      if (closing) return name === 'br' || name === 'img' ? '' : `</${name}>`;
      return buildTag(name, rest.replace(/\/\s*$/, ''), selfClosing);
    },
  );

  // Un « < » resté dans le texte ne doit pas ouvrir de balise.
  html = html.replace(/<(?![a-zA-Z/])/g, '&lt;');
  return html.trim();
}

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&laquo;': '«',
  '&raquo;': '»',
};

export function decodeEntities(value: string): string {
  return value
    .replace(/&[a-zA-Z#0-9]+;/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)));
}

/** Texte brut d'un contenu riche (RSS, aperçus, recherche). */
export function htmlToText(html: string): string {
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(new RegExp(`</(${[...BLOCK_TAGS].join('|')})\\s*>`, 'gi'), '\n')
    .replace(/<\/(ul|ol)\s*>/gi, '\n');
  return decodeEntities(withBreaks.replace(/<[^>]*>/g, ''))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Coupe un texte sur un mot, sans dépasser `max` caractères. */
export function shorten(value: string, max = 200): string {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** Vérifie que le contenu riche ne contient pas de balise active. */
export function isRichTextSafe(html: string): boolean {
  return !/<\s*(script|style|iframe|object|embed|form)\b/i.test(html) && !/javascript:/i.test(html);
}
