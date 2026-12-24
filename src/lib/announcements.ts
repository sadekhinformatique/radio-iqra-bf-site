import { type Announcement, announcementSlug } from './content';
import { htmlToText, sanitizeHtml, shorten } from './richtext';

/** Valeurs prêtes à afficher pour une annonce (admin et site public). */

export function announcementText(announcement: Announcement): string {
  return announcement.format === 'html' ? htmlToText(announcement.body) : announcement.body;
}

export function announcementHtml(announcement: Announcement): string {
  return announcement.format === 'html' ? sanitizeHtml(announcement.body) : '';
}

export function announcementExcerpt(announcement: Announcement, max = 200): string {
  if (announcement.excerpt.trim().length > 0) return announcement.excerpt.trim();
  return shorten(announcementText(announcement), max);
}

/** Contenu à charger dans l'éditeur : les anciennes annonces en texte deviennent des paragraphes. */
export function announcementEditableHtml(announcement: Announcement): string {
  if (announcement.format === 'html') return announcementHtml(announcement);
  return announcement.body
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function announcementHref(announcement: Announcement): string {
  return `/actualites/${announcementSlug(announcement)}/`;
}

export function formatAnnouncementDate(value: string, style: 'long' | 'short' = 'long'): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return style === 'long'
    ? date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function readableSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function attachmentKind(name: string): string {
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  if (extension === 'mp3' || extension === 'm4a') return 'AUDIO';
  if (extension === 'doc' || extension === 'docx' || extension === 'odt' || extension === 'txt')
    return 'DOC';
  if (extension === 'xls' || extension === 'xlsx' || extension === 'ods') return 'XLS';
  if (extension === 'zip') return 'ZIP';
  return 'PDF';
}
