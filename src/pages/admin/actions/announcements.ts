import type { APIRoute } from 'astro';

import { appendAudit } from '../../../lib/audit';
import { verifyCsrf } from '../../../lib/auth';
import {
  AnnouncementSchema,
  type Announcement,
  announcementSlug,
  createAnnouncement,
  readAnnouncements,
  saveAnnouncements,
  slugify,
  uniqueSlug,
} from '../../../lib/content';
import { seeOther } from '../../../lib/http';
import { MAX_ATTACHMENTS } from '../../../lib/media';
import { htmlToText, sanitizeHtml } from '../../../lib/richtext';

export const prerender = false;

function readAttachments(raw: string): Announcement['attachments'] | null {
  if (!raw.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const list = parsed.slice(0, MAX_ATTACHMENTS).map((item) => {
      const entry = item as { name?: unknown; file?: unknown; size?: unknown };
      return {
        name: String(entry.name ?? '').slice(0, 160),
        file: String(entry.file ?? '').slice(0, 200),
        size: Number(entry.size ?? 0),
      };
    });
    return list.every((item) => item.name && item.file && Number.isFinite(item.size)) ? list : null;
  } catch {
    return null;
  }
}

export const POST: APIRoute = async (context) => {
  let form: FormData;
  try {
    form = await context.request.formData();
  } catch {
    return seeOther('/admin/annonces/?error=invalid');
  }

  if (!verifyCsrf(context.locals.session ?? null, form.get('csrf'))) {
    return seeOther('/admin/annonces/?error=csrf');
  }

  const value = (name: string): string => String(form.get(name) ?? '').trim();
  const intent = value('intent');
  const id = value('id');
  const title = value('title');
  const excerpt = value('excerpt').slice(0, 400);
  const category = value('category').slice(0, 60);
  const published = form.get('published') === 'on';
  const cover = value('cover') || null;
  const thumb = value('thumb') || null;
  const format = value('format') === 'html' ? 'html' : 'text';
  const rawBody = format === 'html' ? sanitizeHtml(value('body')) : value('body');
  const body = rawBody.trim();
  const attachments = readAttachments(value('attachments'));
  if (attachments === null) return seeOther('/admin/annonces/?error=invalid');

  try {
    const announcements = await readAnnouncements();

    if (intent === 'create') {
      if (htmlToText(body).length < 3) return seeOther('/admin/annonces/?error=invalid');
      const taken = announcements.map((announcement) => announcementSlug(announcement));
      const announcement = createAnnouncement({
        title,
        body,
        published,
        excerpt,
        category,
        cover,
        thumb,
        format,
        attachments,
        slug: uniqueSlug(slugify(title), taken),
      });
      const parsed = AnnouncementSchema.safeParse(announcement);
      if (!parsed.success) return seeOther('/admin/annonces/?error=invalid');
      await saveAnnouncements([parsed.data, ...announcements]);
      await appendAudit({ actor: 'admin', action: 'announcement-created', detail: parsed.data.id });
      return seeOther('/admin/annonces/?ok=created');
    }

    if (intent === 'update') {
      const existing = announcements.find((announcement) => announcement.id === id);
      if (!existing) return seeOther('/admin/annonces/?error=invalid');
      if (htmlToText(body).length < 3) return seeOther('/admin/annonces/?error=invalid');
      const parsed = AnnouncementSchema.safeParse({
        ...existing,
        title,
        body,
        published,
        excerpt,
        category,
        cover,
        thumb,
        format,
        attachments,
        slug: announcementSlug(existing),
      });
      if (!parsed.success) return seeOther('/admin/annonces/?error=invalid');
      await saveAnnouncements(
        announcements.map((announcement) => (announcement.id === id ? parsed.data : announcement)),
      );
      await appendAudit({ actor: 'admin', action: 'announcement-updated', detail: id });
      return seeOther('/admin/annonces/?ok=updated');
    }

    if (intent === 'delete') {
      if (form.get('confirm') !== 'on') return seeOther('/admin/annonces/?error=invalid');
      await saveAnnouncements(announcements.filter((announcement) => announcement.id !== id));
      await appendAudit({ actor: 'admin', action: 'announcement-deleted', detail: id });
      return seeOther('/admin/annonces/?ok=deleted');
    }
  } catch {
    return seeOther('/admin/annonces/?error=storage');
  }

  return seeOther('/admin/annonces/?error=invalid');
};
