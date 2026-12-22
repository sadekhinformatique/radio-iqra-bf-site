import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as OTPAuth from 'otpauth';

import {
  generateTotpSecret,
  readTotpState,
  saveTotpSecret,
  totpUri,
  verifyTotp,
} from '../totp';

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'iqra-totp-'));
  vi.stubEnv('DATA_DIR', directory);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(directory, { recursive: true, force: true });
});

function currentCode(secret: string): string {
  return new OTPAuth.TOTP({
    issuer: 'RADIO IQRA BF',
    label: 'admin',
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  }).generate();
}

describe('second facteur TOTP', () => {
  it('lit un état vide puis persiste et relit le secret', async () => {
    expect(await readTotpState()).toEqual({ totpSecret: null });
    const secret = generateTotpSecret();
    await saveTotpSecret(secret);
    expect(await readTotpState()).toEqual({ totpSecret: secret });
    await saveTotpSecret(null);
    expect(await readTotpState()).toEqual({ totpSecret: null });
  });

  it('génère une URI otpauth et vérifie les codes', () => {
    const secret = generateTotpSecret();
    expect(totpUri(secret)).toMatch(/^otpauth:\/\/totp\//);
    const code = currentCode(secret);
    expect(verifyTotp(secret, code)).toBe(true);
    const wrong = String((Number(code) + 1) % 1_000_000).padStart(6, '0');
    expect(verifyTotp(secret, wrong)).toBe(false);
    expect(verifyTotp(secret, '12345')).toBe(false);
    expect(verifyTotp(secret, 'abcdef')).toBe(false);
  });
});
