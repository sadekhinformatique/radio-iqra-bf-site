/** Types partagés du lecteur audio global du site. */

export interface PlayerItem {
  src: string;
  title: string;
  subtitle?: string;
  mode: 'live' | 'ondemand';
  trackId?: string;
}

export interface PlayerStateDetail {
  playing: boolean;
  item: PlayerItem | null;
}
