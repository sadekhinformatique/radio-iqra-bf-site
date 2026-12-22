import type { APIRoute } from 'astro';

import { appendAudit } from '../../../lib/audit';
import { verifyCsrf } from '../../../lib/auth';
import {
  AnnouncementSchema,
  createAnnouncement,
  readAnnouncements,
  saveAnnouncements,
} from '../../../lib/content';
import { seeOther } from '../../../lib/http';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  if (!verifyCsrf(context.locals.session ?? null, form.get('csrf'))) {
    return seeOther('/admin/annonces/?error=csrf');
  }

  const intent = String(form.get('intent') ?? '');
  const id = String(form.get('id') ?? '');
  const title = String(form.get('title') ?? '').trim();
  const body = String(form.get('body') ?? '').trim();
  const published = form.get('published') === 'on';

  try {
    const announcements = await readAnnouncements();

    if (intent === 'create') {
      const announcement = createAnnouncement({ title, body, published });
      const parsed = AnnouncementSchema.safeParse(announcement);
      if (!parsed.success) return seeOther('/admin/annonces/?error=invalid');
      await saveAnnouncements([parsed.data, ...announcements]);
      await appendAudit({ actor: 'admin', action: 'announcement-created', detail: parsed.data.id });
      return seeOther('/admin/annonces/?ok=created');
    }

    if (intent === 'update') {
      const existing = announcements.find((announcement) => announcement.id === id);
      if (!existing) return seeOther('/admin/annonces/?error=invalid');
      const parsed = AnnouncementSchema.safeParse({ ...existing, title, body, published });
      if (!parsed.success) return seeOther('/admin/annonces/?error=invalid');
      await saveAnnouncements(
        announcements.map((announcement) =>
          announcement.id === id ? parsed.data : announcement,
        ),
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
