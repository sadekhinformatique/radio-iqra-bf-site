import { describe, expect, it } from 'vitest';

import {
  angularDifference,
  computePrayerTimes,
  formatClock,
  hijriDate,
  isAligned,
  nextPrayer,
  PRAYER_NAMES,
  qiblaBearing,
} from '../prayer';

const OUAGA = { latitude: 12.3657, longitude: -1.5339 };
const SETTINGS = { method: 'MuslimWorldLeague', madhab: 'shafi' } as const;

describe('calculs de prière et de Qibla', () => {
  it('calcule les six horaires du jour dans l’ordre', () => {
    const times = computePrayerTimes(OUAGA, new Date('2026-12-22T12:00:00Z'), SETTINGS);
    const values = PRAYER_NAMES.map((name) => times[name].getTime());
    for (const value of values) expect(Number.isFinite(value)).toBe(true);
    expect([...values].sort((a, b) => a - b)).toEqual(values);
  });

  it('trouve la prochaine prière ou null après la dernière', () => {
    const times = computePrayerTimes(OUAGA, new Date('2026-12-22T12:00:00Z'), SETTINGS);
    const next = nextPrayer(times, new Date('2026-12-22T00:00:00Z'));
    expect(next).not.toBeNull();
    expect(PRAYER_NAMES).toContain(next?.name);
    expect(nextPrayer(times, new Date('2026-12-23T23:59:00Z'))).toBeNull();
  });

  it('donne une Qibla nord-est depuis Ouagadougou', () => {
    const ouaga = qiblaBearing(OUAGA);
    expect(ouaga).toBeGreaterThan(55);
    expect(ouaga).toBeLessThan(85);
  });

  it('mesure l’écart angulaire le plus court', () => {
    expect(angularDifference(350, 10)).toBeCloseTo(20, 5);
    expect(angularDifference(10, 350)).toBeCloseTo(20, 5);
    expect(angularDifference(0, 180)).toBeCloseTo(180, 5);
    expect(angularDifference(90, 90)).toBe(0);
    expect(isAligned(100, 105)).toBe(true);
    expect(isAligned(100, 130)).toBe(false);
  });

  it('formate l’heure et la date hégirienne', () => {
    expect(formatClock(new Date(2026, 11, 22, 9, 5))).toBe('09:05');
    expect(formatClock(new Date(Number.NaN))).toBe('--:--');
    expect(hijriDate(new Date('2026-12-22T12:00:00Z')).length).toBeGreaterThan(0);
  });
});
