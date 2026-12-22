import type { APIRoute } from 'astro';

import { appendAudit } from '../../../lib/audit';
import { SESSION_COOKIE, verifyCsrf } from '../../../lib/auth';
import { seeOther } from '../../../lib/http';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  if (!verifyCsrf(context.locals.session ?? null, form.get('csrf'))) {
    return seeOther('/admin/?error=csrf');
  }
  await appendAudit({ actor: 'admin', action: 'logout' });
  context.cookies.delete(SESSION_COOKIE, { path: '/' });
  return seeOther('/admin/login/');
};
