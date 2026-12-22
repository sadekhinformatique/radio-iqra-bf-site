import type { APIRoute } from 'astro';

import { appendAudit } from '../../../lib/audit';
import { verifyCsrf } from '../../../lib/auth';
import {
  CommunitySchema,
  ContactSchema,
  readSiteContent,
  saveSiteContent,
} from '../../../lib/content';
import { seeOther } from '../../../lib/http';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  if (!verifyCsrf(context.locals.session ?? null, form.get('csrf'))) {
    return seeOther('/admin/contact/?error=csrf');
  }

  const value = (name: string): string => String(form.get(name) ?? '').trim();
  const nullable = (name: string): string | null => {
    const raw = value(name);
    return raw.length > 0 ? raw : null;
  };

  const contact = ContactSchema.safeParse({
    email: nullable('email'),
    phone: nullable('phone'),
  });
  const community = CommunitySchema.safeParse({
    whatsapp: nullable('whatsapp'),
    telegram: nullable('telegram'),
    facebook: nullable('facebook'),
  });
  if (!contact.success || !community.success) return seeOther('/admin/contact/?error=invalid');

  try {
    const current = await readSiteContent();
    await saveSiteContent({
      ...current,
      contact: contact.data,
      community: community.data,
    });
    await appendAudit({ actor: 'admin', action: 'contact-updated' });
  } catch {
    return seeOther('/admin/contact/?error=storage');
  }
  return seeOther('/admin/contact/?ok=1');
};
