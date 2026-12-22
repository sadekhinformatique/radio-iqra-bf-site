import type { APIRoute } from 'astro';

import { appendAudit } from '../../../lib/audit';
import { verifyCsrf } from '../../../lib/auth';
import { DailyVerseSchema, saveDailyVerse } from '../../../lib/content';
import { seeOther } from '../../../lib/http';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  if (!verifyCsrf(context.locals.session ?? null, form.get('csrf'))) {
    return seeOther('/admin/verset/?error=csrf');
  }

  const parsed = DailyVerseSchema.safeParse({
    enabled: form.get('enabled') === 'on',
    arabic: String(form.get('arabic') ?? '').trim(),
    french: String(form.get('french') ?? '').trim(),
    reference: String(form.get('reference') ?? '').trim(),
  });
  if (!parsed.success) return seeOther('/admin/verset/?error=invalid');
  if (parsed.data.enabled && parsed.data.arabic.length === 0 && parsed.data.french.length === 0) {
    return seeOther('/admin/verset/?error=invalid');
  }

  try {
    await saveDailyVerse(parsed.data);
    await appendAudit({ actor: 'admin', action: 'daily-verse-updated' });
  } catch {
    return seeOther('/admin/verset/?error=storage');
  }
  return seeOther('/admin/verset/?ok=1');
};
