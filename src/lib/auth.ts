import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/** Authentification du panneau d'administration : un seul administrateur, sessions signées. */

export const SESSION_COOKIE = 'iqra_admin';
export const SESSION_TTL_SECONDS = 8 * 60 * 60;

const MIN_PASSWORD_LENGTH = 12;
const MIN_SECRET_LENGTH = 32;
const SCRYPT_SALT = 'iqra-site-admin-v1';
const MAX_PASSWORD_INPUT = 256;

const MAX_FAILURES = 5;
const BLOCK_MS = 15 * 60 * 1000;

export interface SessionPayload {
  csrf: string;
  exp: number;
}

function adminPassword(): string | null {
  const value = process.env.ADMIN_PASSWORD;
  return value && value.length >= MIN_PASSWORD_LENGTH ? value : null;
}

function sessionSecret(): string | null {
  const value = process.env.SESSION_SECRET;
  return value && value.length >= MIN_SECRET_LENGTH ? value : null;
}

/** Vrai si les deux secrets nécessaires sont fournis (jamais de valeur par défaut). */
export function isAdminConfigured(): boolean {
  return adminPassword() !== null && sessionSecret() !== null;
}

function derive(value: string): Buffer {
  return scryptSync(value.slice(0, MAX_PASSWORD_INPUT), SCRYPT_SALT, 32);
}

/** Comparaison à temps constant du mot de passe administrateur. */
export function verifyPassword(input: string): boolean {
  const expected = adminPassword();
  if (!expected || typeof input !== 'string') return false;
  const givenHash = derive(input);
  const expectedHash = derive(expected);
  return timingSafeEqual(givenHash, expectedHash);
}

function sign(encoded: string): string | null {
  const secret = sessionSecret();
  if (!secret) return null;
  return createHmac('sha256', secret).update(encoded).digest('base64url');
}

export function createSession(now: number = Date.now()): {
  value: string;
  payload: SessionPayload;
} | null {
  const payload: SessionPayload = {
    csrf: randomBytes(24).toString('base64url'),
    exp: now + SESSION_TTL_SECONDS * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = sign(encoded);
  if (!signature) return null;
  return { value: `${encoded}.${signature}`, payload };
}

export function verifySession(
  value: string | undefined,
  now: number = Date.now(),
): SessionPayload | null {
  if (!value) return null;
  const [encoded, signature] = value.split('.');
  if (!encoded || !signature) return null;
  const expected = sign(encoded);
  if (!expected) return null;
  const givenBuffer = Buffer.from(signature, 'utf8');
  const expectedBuffer = Buffer.from(expected, 'utf8');
  if (
    givenBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(givenBuffer, expectedBuffer)
  ) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as unknown;
    if (
      typeof payload !== 'object' ||
      payload === null ||
      typeof (payload as SessionPayload).csrf !== 'string' ||
      typeof (payload as SessionPayload).exp !== 'number'
    ) {
      return null;
    }
    const session = payload as SessionPayload;
    return session.exp > now ? session : null;
  } catch {
    return null;
  }
}

export function sessionCookieOptions(secure: boolean): {
  httpOnly: true;
  secure: boolean;
  sameSite: 'strict';
  path: string;
  maxAge: number;
} {
  return {
    httpOnly: true,
    secure,
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function verifyCsrf(session: SessionPayload | null, token: unknown): boolean {
  if (!session || typeof token !== 'string' || token.length === 0) return false;
  const given = Buffer.from(token, 'utf8');
  const expected = Buffer.from(session.csrf, 'utf8');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

interface Bucket {
  failures: number;
  blockedUntil: number;
}

const buckets = new Map<string, Bucket>();

export function rateLimitStatus(
  key: string,
  now: number = Date.now(),
): { blocked: boolean; retryAfterSeconds: number } {
  const bucket = buckets.get(key);
  if (!bucket || bucket.blockedUntil <= now) return { blocked: false, retryAfterSeconds: 0 };
  return {
    blocked: true,
    retryAfterSeconds: Math.ceil((bucket.blockedUntil - now) / 1000),
  };
}

const MAX_BUCKETS = 10000;

/** Supprime les entrées expirées pour garder la table en mémoire bornée. */
function pruneBuckets(now: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.blockedUntil <= now) buckets.delete(key);
  }
}

export function recordFailure(key: string, now: number = Date.now()): void {
  pruneBuckets(now);
  const bucket = buckets.get(key) ?? { failures: 0, blockedUntil: 0 };
  if (bucket.blockedUntil > now) return;
  bucket.failures += 1;
  if (bucket.failures >= MAX_FAILURES) {
    bucket.failures = 0;
    bucket.blockedUntil = now + BLOCK_MS;
  }
  buckets.set(key, bucket);
}

export function resetFailures(key: string): void {
  buckets.delete(key);
}

/** Réservé aux tests. */
export function clearRateLimits(): void {
  buckets.clear();
}
