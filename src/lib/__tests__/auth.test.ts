import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  clearRateLimits,
  createSession,
  isAdminConfigured,
  rateLimitStatus,
  recordFailure,
  sessionCookieOptions,
  SESSION_TTL_SECONDS,
  verifyCsrf,
  verifyPassword,
  verifySession,
} from '../auth';

const PASSWORD = 'mot-de-passe-test-1234';
const SECRET = 'secret-de-test-0123456789abcdef0123456789';

beforeEach(() => {
  vi.stubEnv('ADMIN_PASSWORD', PASSWORD);
  vi.stubEnv('SESSION_SECRET', SECRET);
  clearRateLimits();
});

afterEach(() => {
  vi.unstubAllEnvs();
  clearRateLimits();
});

describe('authentification administrateur', () => {
  it('est configurée seulement avec un mot de passe long et un secret', () => {
    expect(isAdminConfigured()).toBe(true);
    vi.stubEnv('ADMIN_PASSWORD', 'court');
    expect(isAdminConfigured()).toBe(false);
    vi.stubEnv('ADMIN_PASSWORD', PASSWORD);
    vi.stubEnv('SESSION_SECRET', 'trop-court');
    expect(isAdminConfigured()).toBe(false);
  });

  it('accepte le bon mot de passe et refuse le mauvais', () => {
    expect(verifyPassword(PASSWORD)).toBe(true);
    expect(verifyPassword('mauvais-mot-de-passe')).toBe(false);
    expect(verifyPassword('')).toBe(false);
  });

  it('signe, vérifie et expire une session', () => {
    const session = createSession(1_000);
    expect(session).not.toBeNull();
    const value = session?.value ?? '';
    expect(verifySession(value, 1_001)?.csrf).toBe(session?.payload.csrf);
    expect(verifySession(value, 1_000 + SESSION_TTL_SECONDS * 1000 + 1)).toBeNull();
    expect(verifySession(`${value}x`, 1_001)).toBeNull();
    expect(verifySession('données.invalides', 1_001)).toBeNull();
  });

  it('refuse une session forgée avec un autre secret', () => {
    const session = createSession(1_000);
    vi.stubEnv('SESSION_SECRET', 'autre-secret-0123456789abcdef0123456789');
    expect(verifySession(session?.value, 1_001)).toBeNull();
  });

  it('vérifie le jeton CSRF de la session', () => {
    const session = createSession(1_000);
    expect(verifyCsrf(session?.payload ?? null, session?.payload.csrf)).toBe(true);
    expect(verifyCsrf(session?.payload ?? null, 'mauvais-jeton')).toBe(false);
    expect(verifyCsrf(null, 'jeton')).toBe(false);
  });

  it('bloque après cinq échecs pendant quinze minutes', () => {
    for (let attempt = 0; attempt < 5; attempt += 1) recordFailure('ip-test', 1_000);
    const blocked = rateLimitStatus('ip-test', 1_000);
    expect(blocked.blocked).toBe(true);
    expect(blocked.retryAfterSeconds).toBe(15 * 60);
    expect(rateLimitStatus('ip-test', 1_000 + 15 * 60 * 1000 + 1).blocked).toBe(false);
    expect(rateLimitStatus('autre-ip', 1_000).blocked).toBe(false);
  });

  it('durcit le cookie de session', () => {
    expect(sessionCookieOptions(true)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
    });
    expect(sessionCookieOptions(false).secure).toBe(false);
  });
});
