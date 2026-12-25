import { defineMiddleware } from 'astro:middleware';

import { SESSION_COOKIE, verifySession } from './lib/auth';

const ADMIN_PUBLIC_PATHS = new Set([
  '/admin/login',
  '/admin/login/',
  '/admin/actions/login',
  '/admin/actions/login/',
]);

const PUBLIC_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://i.ytimg.com",
  "font-src 'self'",
  'media-src https://a10.asurahosting.com https://a10.asurahosting.com:8170',
  import.meta.env.DEV
    ? "connect-src 'self' https://a10.asurahosting.com ws://localhost:4321 ws://127.0.0.1:4321"
    : "connect-src 'self' https://a10.asurahosting.com",
  'frame-src https://www.youtube-nocookie.com https://www.youtube.com',
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const ADMIN_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const isAdmin = pathname.startsWith('/admin');
  const isAdminPublic = ADMIN_PUBLIC_PATHS.has(pathname);

  let response: Response;
  if (isAdmin && !isAdminPublic) {
    const session = verifySession(context.cookies.get(SESSION_COOKIE)?.value);
    if (!session) {
      if (pathname === '/admin/actions/media' || pathname === '/admin/actions/media/') {
        response = new Response(JSON.stringify({ ok: false, error: 'session-expiree' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      } else {
        response = context.redirect('/admin/login/');
      }
    } else {
      context.locals.session = session;
      response = await next();
    }
  } else {
    response = await next();
  }

  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  response.headers.set('X-DNS-Prefetch-Control', 'off');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  response.headers.set(
    'Content-Security-Policy',
    isAdmin ? ADMIN_CSP : PUBLIC_CSP,
  );
  if (
    context.url.protocol === 'https:' ||
    context.request.headers.get('x-forwarded-proto') === 'https'
  ) {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  if (isAdmin) response.headers.set('Cache-Control', 'no-store');

  return response;
});
