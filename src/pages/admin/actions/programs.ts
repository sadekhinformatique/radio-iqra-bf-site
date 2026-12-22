import type { APIRoute } from 'astro';

import { appendAudit } from '../../../lib/audit';
import { verifyCsrf } from '../../../lib/auth';
import { ProgramsSchema, savePrograms } from '../../../lib/content';
import { seeOther } from '../../../lib/http';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  if (!verifyCsrf(context.locals.session ?? null, form.get('csrf'))) {
    return seeOther('/admin/programmes/?error=csrf');
  }

  const programs: Record<string, string> = {};
  for (const [name, value] of form.entries()) {
    if (!name.startsWith('program:') || typeof value !== 'string') continue;
    const category = name.slice('program:'.length);
    const description = value.trim();
    if (category.length > 0 && description.length > 0) programs[category] = description;
  }

  const parsed = ProgramsSchema.safeParse(programs);
  if (!parsed.success) return seeOther('/admin/programmes/?error=invalid');

  try {
    await savePrograms(parsed.data);
    await appendAudit({ actor: 'admin', action: 'programs-updated' });
  } catch {
    return seeOther('/admin/programmes/?error=storage');
  }
  return seeOther('/admin/programmes/?ok=1');
};
