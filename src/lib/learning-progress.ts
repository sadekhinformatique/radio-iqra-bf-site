/**
 * Progression d'apprentissage côté navigateur (localStorage).
 * Aucun envoi au serveur : le contenu reste sur l'appareil.
 */

export const LEARNING_PROGRESS_KEY = 'iqra.site.learning.v1';

export type VerseStatus = 'learning' | 'memorized' | 'review';

export interface VerseEntry {
  status: VerseStatus;
  repetitions: number;
  updatedAt: number;
}

export interface LearningProgress {
  verses: Record<string, VerseEntry>;
  favorites: string[];
  lastPosition: { surah: number; verse: number } | null;
  quiz: { correct: number; total: number };
  streak: { day: string; count: number };
  /** Versets marqués comme lus pour le suivi du khatma (lecture complète du Coran). */
  khatmaRead: string[];
}

export function createDefaultProgress(): LearningProgress {
  return {
    verses: {},
    favorites: [],
    lastPosition: null,
    quiz: { correct: 0, total: 0 },
    streak: { day: '', count: 0 },
    khatmaRead: [],
  };
}

export function verseKey(surah: number, verse: number): string {
  return `${String(surah).padStart(3, '0')}${String(verse).padStart(3, '0')}`;
}

export function parseProgress(raw: string | null): LearningProgress {
  if (!raw) return createDefaultProgress();
  try {
    const value = JSON.parse(raw) as Partial<LearningProgress> | null;
    if (!value || typeof value !== 'object') return createDefaultProgress();
    const verses: Record<string, VerseEntry> = {};
    for (const [key, entry] of Object.entries(value.verses ?? {})) {
      if (
        entry &&
        (entry.status === 'learning' || entry.status === 'memorized' || entry.status === 'review') &&
        typeof entry.updatedAt === 'number'
      ) {
        verses[key] = {
          status: entry.status,
          repetitions: Number(entry.repetitions) || 0,
          updatedAt: entry.updatedAt,
        };
      }
    }
    return {
      verses,
      khatmaRead: Array.isArray(value.khatmaRead)
        ? value.khatmaRead.filter((item): item is string => typeof item === 'string')
        : [],
      favorites: Array.isArray(value.favorites)
        ? value.favorites.filter((item): item is string => typeof item === 'string')
        : [],
      lastPosition:
        value.lastPosition &&
        Number.isInteger(value.lastPosition.surah) &&
        Number.isInteger(value.lastPosition.verse)
          ? { surah: value.lastPosition.surah, verse: value.lastPosition.verse }
          : null,
      quiz: {
        correct: Number(value.quiz?.correct) || 0,
        total: Number(value.quiz?.total) || 0,
      },
      streak: {
        day: typeof value.streak?.day === 'string' ? value.streak.day : '',
        count: Number(value.streak?.count) || 0,
      },
    };
  } catch {
    return createDefaultProgress();
  }
}

export function loadProgress(): LearningProgress {
  try {
    return parseProgress(localStorage.getItem(LEARNING_PROGRESS_KEY));
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress: LearningProgress): void {
  try {
    localStorage.setItem(LEARNING_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Stockage plein ou bloqué : la page reste utilisable sans persistance.
  }
}

export function todayKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function withActivity(progress: LearningProgress): LearningProgress {
  const today = todayKey();
  if (progress.streak.day === today) return progress;
  const yesterday = new Date(`${today}T12:00:00`);
  yesterday.setDate(yesterday.getDate() - 1);
  const previous = todayKey(yesterday);
  return {
    ...progress,
    streak: {
      day: today,
      count: progress.streak.day === previous ? progress.streak.count + 1 : 1,
    },
  };
}

export function markVerse(
  progress: LearningProgress,
  surah: number,
  verse: number,
  status: VerseStatus,
): LearningProgress {
  const key = verseKey(surah, verse);
  const existing = progress.verses[key];
  return withActivity({
    ...progress,
    lastPosition: { surah, verse },
    verses: {
      ...progress.verses,
      [key]: {
        status,
        repetitions: (existing?.repetitions ?? 0) + (status === 'memorized' ? 1 : 0),
        updatedAt: Date.now(),
      },
    },
  });
}

export function toggleFavorite(
  progress: LearningProgress,
  surah: number,
  verse: number,
): LearningProgress {
  const key = verseKey(surah, verse);
  return {
    ...progress,
    favorites: progress.favorites.includes(key)
      ? progress.favorites.filter((item) => item !== key)
      : [...progress.favorites, key],
  };
}

export function setLastPosition(
  progress: LearningProgress,
  surah: number,
  verse: number,
): LearningProgress {
  return { ...progress, lastPosition: { surah, verse } };
}

export function recordQuiz(progress: LearningProgress, correct: boolean): LearningProgress {
  return withActivity({
    ...progress,
    quiz: {
      correct: progress.quiz.correct + (correct ? 1 : 0),
      total: progress.quiz.total + 1,
    },
  });
}

export function surahProgress(
  progress: LearningProgress,
  surah: number,
  verseCount: number,
): { memorized: number; touched: number; percent: number } {
  const prefix = String(surah).padStart(3, '0');
  let memorized = 0;
  let touched = 0;
  for (const [key, entry] of Object.entries(progress.verses)) {
    if (!key.startsWith(prefix)) continue;
    touched += 1;
    if (entry.status === 'memorized') memorized += 1;
  }
  return {
    memorized,
    touched,
    percent: verseCount === 0 ? 0 : Math.round((memorized / verseCount) * 100),
  };
}

export function statusLabel(status: VerseStatus | undefined): string {
  if (status === 'memorized') return 'Appris';
  if (status === 'review') return 'À revoir';
  if (status === 'learning') return 'En cours';
  return 'Non commencé';
}

export function isKhatmaRead(
  progress: LearningProgress,
  surah: number,
  verse: number,
): boolean {
  return progress.khatmaRead.includes(verseKey(surah, verse));
}

/** Ajoute ou retire un verset de la lecture du khatma. */
export function toggleKhatmaRead(
  progress: LearningProgress,
  surah: number,
  verse: number,
): LearningProgress {
  const key = verseKey(surah, verse);
  const has = progress.khatmaRead.includes(key);
  const khatmaRead = has
    ? progress.khatmaRead.filter((item) => item !== key)
    : [...progress.khatmaRead, key];
  const next = { ...progress, khatmaRead };
  return has ? next : withActivity(next);
}

export function khatmaStats(
  progress: LearningProgress,
  totalVerses: number,
): { read: number; remaining: number; percent: number } {
  const read = progress.khatmaRead.length;
  return {
    read,
    remaining: Math.max(0, totalVerses - read),
    percent: totalVerses === 0 ? 0 : Math.round((read / totalVerses) * 100),
  };
}
