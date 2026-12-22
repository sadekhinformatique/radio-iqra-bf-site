import type { APIRoute } from 'astro';

import { verifyCsrf } from '../../../lib/auth';
import { ContactSchema, saveContact } from '../../../lib/content';
import { seeOther } from '../../../lib/http';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  if (!verifyCsrf(context.locals.session ?? null, form.get('csrf'))) {
    return seeOther('/admin/contact/?error=csrf');
  }

  const email = String(form.get('email') ?? '').trim();
  const phone = String(form.get('phone') ?? '').trim();
  const parsed = ContactSchema.safeParse({
    email: email.length > 0 ? email : null,
    phone: phone.length > 0 ? phone : null,
  });
  if (!parsed.success) return seeOther('/admin/contact/?error=invalid');

  try {
    await saveContact(parsed.data);
  } catch {
    return seeOther('/admin/contact/?error=storage');
  }
  return seeOther('/admin/contact/?ok=1');
};
