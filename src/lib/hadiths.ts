import rawHadiths from '../data/hadiths.json';

/** Hadiths sur le Coran, extraits de holyquran.net (texte arabe, classement par thème). */

export interface HadithCategory {
  id: string;
  nameAr: string;
  nameFr: string;
}

export interface Hadith {
  id: string;
  category: string;
  textAr: string;
  /** Chaîne de transmission (rawi) du hadith, si extractible. */
  rawi: string | null;
  /** Source / livre d'où provient le hadith (si connu). */
  source: string | null;
  /** Tradition du hadith : sunni, shia, mixed ou null. */
  sourceTradition: 'sunni' | 'shia' | 'mixed' | null;
  /** Vrai si l'entrée est une liste de sources (pas un hadith). */
  isSourceList: boolean;
}

interface HadithData {
  generatedAt: string;
  source: { name: string; url: string };
  categories: HadithCategory[];
  hadiths: Hadith[];
}

const data = rawHadiths as HadithData;

export const hadithCategories: HadithCategory[] = data.categories;
export const hadiths: Hadith[] = data.hadiths;
export const hadithSource: { name: string; url: string } = data.source;

export function hadithCategory(id: string): HadithCategory | undefined {
  return hadithCategories.find((category) => category.id === id);
}

export function hadithsByCategory(categoryId: string): Hadith[] {
  return hadiths.filter((hadith) => hadith.category === categoryId);
}

export interface DailyHadith {
  hadith: Hadith;
  category: HadithCategory;
}

/** Hadith du jour, choisi de façon déterministe à partir de la date (UTC). */
export function dailyHadith(date: Date = new Date()): DailyHadith | null {
  const candidates = hadiths.filter((hadith) => !hadith.isSourceList);
  if (candidates.length === 0) return null;
  const day = Math.floor(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86_400_000,
  );
  const hadith = candidates[((day % candidates.length) + candidates.length) % candidates.length];
  const category = hadithCategory(hadith.category) ?? hadithCategories[0];
  return category ? { hadith, category } : null;
}
