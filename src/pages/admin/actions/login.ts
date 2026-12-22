import type { APIContext, APIRoute } from 'astro';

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

export const prerender = false;

function clientKey(context: APIContext): string {
  return context.request.headers.get('fly-client-ip') ?? context.clientAddress ?? 'inconnu';
}

export const GET: APIRoute = () => seeOther('/admin/login/');

export const POST: APIRoute = async (context) => {
  if (!isAdminConfigured()) return seeOther('/admin/login/?error=config');

  const key = clientKey(context);
  if (rateLimitStatus(key).blocked) return seeOther('/admin/login/?error=blocked');

  const form = await context.request.formData();
  const password = form.get('password');
  if (typeof password !== 'string' || !verifyPassword(password)) {
    recordFailure(key);
    return seeOther('/admin/login/?error=1');
  }

  resetFailures(key);
  const session = createSession();
  if (!session) return seeOther('/admin/login/?error=config');

  const secure =
    context.url.protocol === 'https:' ||
    context.request.headers.get('x-forwarded-proto') === 'https';
  context.cookies.set(SESSION_COOKIE, session.value, sessionCookieOptions(secure));
  return seeOther('/admin/');
};
