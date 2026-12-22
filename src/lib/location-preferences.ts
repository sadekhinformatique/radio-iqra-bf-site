import { BF_CITIES, type BfCity } from '../data/bf-cities';
import {
  DEFAULT_PRAYER_MADHAB,
  DEFAULT_PRAYER_METHOD,
  PRAYER_MADHAB_NAMES,
  PRAYER_METHOD_NAMES,
  type PrayerMadhabName,
  type PrayerMethodName,
} from './prayer';

/** Préférences de lieu/calcul partagées par les pages Prière et Qibla. */

export const LOCATION_STORAGE_KEY = 'iqra.site.prayer.v1';

export interface LocationPreferences {
  cityId: string | null;
  method: PrayerMethodName;
  madhab: PrayerMadhabName;
}

export const DEFAULT_LOCATION_PREFERENCES: LocationPreferences = {
  cityId: null,
  method: DEFAULT_PRAYER_METHOD,
  madhab: DEFAULT_PRAYER_MADHAB,
};

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function loadLocationPreferences(): LocationPreferences {
  try {
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LOCATION_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<LocationPreferences>;
    return {
      cityId: typeof parsed.cityId === 'string' ? parsed.cityId : null,
      method: PRAYER_METHOD_NAMES.includes(parsed.method as PrayerMethodName)
        ? (parsed.method as PrayerMethodName)
        : DEFAULT_PRAYER_METHOD,
      madhab: PRAYER_MADHAB_NAMES.includes(parsed.madhab as PrayerMadhabName)
        ? (parsed.madhab as PrayerMadhabName)
        : DEFAULT_PRAYER_MADHAB,
    };
  } catch {
    return { ...DEFAULT_LOCATION_PREFERENCES };
  }
}

export function saveLocationPreferences(preferences: LocationPreferences): void {
  try {
    localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // Stockage indisponible : la page reste fonctionnelle sans mémorisation.
  }
}

export function findCity(cityId: string | null): BfCity | null {
  if (!cityId) return null;
  return BF_CITIES.find((city) => city.id === cityId) ?? null;
}

export function searchCities(query: string, limit = 12): BfCity[] {
  const needle = normalizeText(query);
  const matches =
    needle.length === 0
      ? BF_CITIES
      : BF_CITIES.filter((city) => normalizeText(city.name).includes(needle));
  return matches.slice(0, limit);
}
