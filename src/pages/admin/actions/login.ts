import type { APIContext, APIRoute } from 'astro';

import { appendAudit } from '../../../lib/audit';
import {
  createSession,
  isAdminConfigured,
  rateLimitStatus,
  recordFailure,
  resetFailures,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifyPassword,
} from '../../../lib/auth';
import { seeOther } from '../../../lib/http';
import { readTotpState, verifyTotp } from '../../../lib/totp';

export const prerender = false;

function clientKey(context: APIContext): string {
  const forwarded = context.request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return (
    context.request.headers.get('fly-client-ip') ??
    forwarded ??
    context.clientAddress ??
    'inconnu'
  );
}

export const GET: APIRoute = () => seeOther('/admin/login/');

export const POST: APIRoute = async (context) => {
  if (!isAdminConfigured()) return seeOther('/admin/login/?error=config');

  const key = clientKey(context);
  if (rateLimitStatus(key).blocked) {
    await appendAudit({ actor: 'admin', action: 'login-blocked', ip: key });
    return seeOther('/admin/login/?error=blocked');
  }

  // Un corps vide ou mal formé ne doit pas provoquer une erreur 500.
  let form: FormData;
  try {
    form = await context.request.formData();
  } catch {
    recordFailure(key);
    await appendAudit({ actor: 'admin', action: 'login-failed', ip: key });
    return seeOther('/admin/login/?error=1');
  }

  const password = form.get('password');
  if (typeof password !== 'string' || !verifyPassword(password)) {
    recordFailure(key);
    await appendAudit({ actor: 'admin', action: 'login-failed', ip: key });
    return seeOther('/admin/login/?error=1');
  }

  const totp = await readTotpState();
  if (totp.totpSecret !== null) {
    const code = form.get('code');
    if (typeof code !== 'string' || !verifyTotp(totp.totpSecret, code)) {
      recordFailure(key);
      await appendAudit({ actor: 'admin', action: 'login-failed-2fa', ip: key });
      return seeOther('/admin/login/?error=2fa');
    }
  }

  resetFailures(key);
  await appendAudit({ actor: 'admin', action: 'login', ip: key });
  const session = createSession();
  if (!session) return seeOther('/admin/login/?error=config');

  const secure =
    context.url.protocol === 'https:' ||
    context.request.headers.get('x-forwarded-proto') === 'https';
  context.cookies.set(SESSION_COOKIE, session.value, sessionCookieOptions(secure));
  return seeOther('/admin/');
};
