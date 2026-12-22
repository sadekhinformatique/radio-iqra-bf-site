import type { APIRoute } from 'astro';

import { appendAudit } from '../../../lib/audit';
import { verifyCsrf } from '../../../lib/auth';
import { seeOther } from '../../../lib/http';
import { readTotpState, saveTotpSecret, verifyTotp } from '../../../lib/totp';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  if (!verifyCsrf(context.locals.session ?? null, form.get('csrf'))) {
    return seeOther('/admin/securite/?error=csrf');
  }

  const intent = String(form.get('intent') ?? '');
  const code = String(form.get('code') ?? '');

  try {
    if (intent === 'enable') {
      const secret = String(form.get('secret') ?? '');
      if (secret.length < 16 || !verifyTotp(secret, code)) {
        return seeOther('/admin/securite/?error=code');
      }
      await saveTotpSecret(secret);
      await appendAudit({ actor: 'admin', action: '2fa-enabled' });
      return seeOther('/admin/securite/?ok=enabled');
    }

    if (intent === 'disable') {
      const state = await readTotpState();
      if (!state.totpSecret || !verifyTotp(state.totpSecret, code)) {
        return seeOther('/admin/securite/?error=code');
      }
      await saveTotpSecret(null);
      await appendAudit({ actor: 'admin', action: '2fa-disabled' });
      return seeOther('/admin/securite/?ok=disabled');
    }
  } catch {
    return seeOther('/admin/securite/?error=storage');
  }

  return seeOther('/admin/securite/?error=code');
};
