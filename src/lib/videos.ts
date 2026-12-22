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
}

/** Catalogue public synchronisé depuis la chaîne YouTube RADIO IQRA TV. */
export const videos: Video[] = rawVideos as Video[];

export const categories: string[] = [...new Set(videos.map((video) => video.category))];

export const binsgaVideos: Video[] = videos.filter((video) => video.category === 'Binsga');

export const popularVideos: Video[] = [...videos].sort((a, b) => b.views - a.views);

export function getVideo(id: string): Video | undefined {
  return videos.find((video) => video.id === id);
}

export function categoryCount(category: string): number {
  return videos.filter((video) => video.category === category).length;
}
