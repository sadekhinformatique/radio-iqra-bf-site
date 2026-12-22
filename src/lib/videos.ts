import rawVideos from '../data/videos.json';

export interface Video {
  id: string;
  title: string;
  category: string;
  live: boolean;
  duration: number;
  durationLabel: string;
  views: number;
  viewsLabel: string;
  thumbnail: string;
  url: string;
  /** Date de publication YouTube (AAAA-MM-JJ), quand elle a pu être récupérée. */
  uploadDate?: string | null;
  uploadDateLabel?: string | null;
}

function byNewest(a: Video, b: Video): number {
  return (b.uploadDate ?? '').localeCompare(a.uploadDate ?? '');
}

/** Catalogue public synchronisé depuis la chaîne YouTube RADIO IQRA TV. */
export const videos: Video[] = rawVideos as Video[];

export const videosByDate: Video[] = [...videos].sort(byNewest);

export const categories: string[] = [...new Set(videos.map((video) => video.category))];

export const binsgaVideos: Video[] = videos.filter((video) => video.category === 'Binsga').sort(byNewest);

export const popularVideos: Video[] = [...videos].sort((a, b) => b.views - a.views);

export function getVideo(id: string): Video | undefined {
  return videos.find((video) => video.id === id);
}

export function categoryCount(category: string): number {
  return videos.filter((video) => video.category === category).length;
}

/** Identifiant d'URL stable pour une catégorie de programme. */
export function categoryToSlug(category: string): string {
  return category
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function slugToCategory(slug: string): string | undefined {
  return categories.find((category) => categoryToSlug(category) === slug);
}

export function videosForCategory(category: string): Video[] {
  return videos.filter((video) => video.category === category).sort(byNewest);
}
