import {
  CalculationMethod,
  Coordinates,
  Madhab,
  PrayerTimes,
  type CalculationParameters,
} from 'adhan';

/** Calcul local des horaires de prière et de la Qibla (aucun réseau). */

export type PrayerName = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export const PRAYER_NAMES: readonly PrayerName[] = [
  'fajr',
  'sunrise',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

export const PRAYER_LABELS: Record<PrayerName, string> = {
  fajr: 'Fajr',
  sunrise: 'Lever du soleil',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};

export const PRAYER_ALERT_NAMES = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type PrayerAlertName = (typeof PRAYER_ALERT_NAMES)[number];

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export type PrayerDateMap = Record<PrayerName, Date>;

export interface PrayerSettings {
  method: PrayerMethodName;
  madhab: PrayerMadhabName;
}

export const PRAYER_METHOD_NAMES = [
  'MuslimWorldLeague',
  'Egyptian',
  'Karachi',
  'UmmAlQura',
  'Dubai',
  'MoonsightingCommittee',
  'NorthAmerica',
  'Kuwait',
  'Qatar',
  'Singapore',
  'Turkey',
  'Tehran',
  'Other',
] as const;

export type PrayerMethodName = (typeof PRAYER_METHOD_NAMES)[number];

export const PRAYER_METHOD_LABELS: Record<PrayerMethodName, string> = {
  MuslimWorldLeague: 'Ligue islamique mondiale',
  Egyptian: 'Autorité égyptienne',
  Karachi: 'Karachi',
  UmmAlQura: 'Umm al-Qura (La Mecque)',
  Dubai: 'Dubaï',
  MoonsightingCommittee: 'Comité d’observation de la lune',
  NorthAmerica: 'ISNA (Amérique du Nord)',
  Kuwait: 'Koweït',
  Qatar: 'Qatar',
  Singapore: 'Singapour',
  Turkey: 'Turquie (Diyanet)',
  Tehran: 'Téhéran',
  Other: 'Autre (standard)',
};

export const PRAYER_MADHAB_NAMES = ['shafi', 'hanafi'] as const;
export type PrayerMadhabName = (typeof PRAYER_MADHAB_NAMES)[number];

export const PRAYER_MADHAB_LABELS: Record<PrayerMadhabName, string> = {
  shafi: 'Shafi (standard)',
  hanafi: 'Hanafi',
};

export const DEFAULT_PRAYER_METHOD: PrayerMethodName = 'MuslimWorldLeague';
export const DEFAULT_PRAYER_MADHAB: PrayerMadhabName = 'shafi';

/** Coordonnées géographiques de la Kaaba (Makkah). */
export const KAABA: GeoPoint = { latitude: 21.4225, longitude: 39.8262 };

const METHOD_FACTORIES: Record<PrayerMethodName, () => CalculationParameters> = {
  MuslimWorldLeague: CalculationMethod.MuslimWorldLeague,
  Egyptian: CalculationMethod.Egyptian,
  Karachi: CalculationMethod.Karachi,
  UmmAlQura: CalculationMethod.UmmAlQura,
  Dubai: CalculationMethod.Dubai,
  MoonsightingCommittee: CalculationMethod.MoonsightingCommittee,
  NorthAmerica: CalculationMethod.NorthAmerica,
  Kuwait: CalculationMethod.Kuwait,
  Qatar: CalculationMethod.Qatar,
  Singapore: CalculationMethod.Singapore,
  Turkey: CalculationMethod.Turkey,
  Tehran: CalculationMethod.Tehran,
  Other: CalculationMethod.Other,
};

export function buildCalculationParameters(settings: PrayerSettings): CalculationParameters {
  const parameters = METHOD_FACTORIES[settings.method]();
  parameters.madhab = settings.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  return parameters;
}

export function computePrayerTimes(
  point: GeoPoint,
  date: Date,
  settings: PrayerSettings,
): PrayerDateMap {
  const times = new PrayerTimes(
    new Coordinates(point.latitude, point.longitude),
    date,
    buildCalculationParameters(settings),
  );
  return {
    fajr: times.fajr,
    sunrise: times.sunrise,
    dhuhr: times.dhuhr,
    asr: times.asr,
    maghrib: times.maghrib,
    isha: times.isha,
  };
}

export function nextPrayer(
  times: PrayerDateMap,
  now: Date,
): { name: PrayerName; at: Date } | null {
  for (const name of PRAYER_NAMES) {
    const at = times[name];
    if (at.getTime() > now.getTime()) return { name, at };
  }
  return null;
}

export function formatClock(value: Date): string {
  if (Number.isNaN(value.getTime())) return '--:--';
  return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
}

/** Date hégirienne du jour via ICU, ou chaîne vide si le navigateur ne la fournit pas. */
export function hijriDate(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('fr-FR-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Cap initial (0–360°) du grand cercle vers la Kaaba depuis une position. */
export function qiblaBearing(point: GeoPoint): number {
  const lat1 = toRadians(point.latitude);
  const lat2 = toRadians(KAABA.latitude);
  const deltaLng = toRadians(KAABA.longitude - point.longitude);
  const y = Math.sin(deltaLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Écart angulaire minimal entre deux caps, entre 0 et 180°. */
export function angularDifference(first: number, second: number): number {
  const diff = ((first - second + 540) % 360) - 180;
  return Math.abs(diff);
}

export function isAligned(heading: number, bearing: number, tolerance = 8): boolean {
  return angularDifference(heading, bearing) <= tolerance;
}
