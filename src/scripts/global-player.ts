/**
 * Lecteur audio global et persistant du site : une seule instance audio,
 * file d'attente, reprise de position pour les émissions à la demande
 * et mini-lecteur fixe en bas de page.
 */

import type { PlayerItem, PlayerStateDetail } from '../lib/player-types';

const POSITION_PREFIX = 'iqra.player.position.';

const audio = new Audio();
audio.preload = 'none';

const player = document.querySelector<HTMLElement>('[data-global-player]');
const titleEl = document.querySelector<HTMLElement>('[data-player-title]');
const subtitleEl = document.querySelector<HTMLElement>('[data-player-subtitle]');
const toggleButton = document.querySelector<HTMLButtonElement>('[data-player-toggle]');
const prevButton = document.querySelector<HTMLButtonElement>('[data-player-prev]');
const nextButton = document.querySelector<HTMLButtonElement>('[data-player-next]');
const closeButton = document.querySelector<HTMLButtonElement>('[data-player-close]');
const liveBadge = document.querySelector<HTMLElement>('[data-player-live]');
const progress = document.querySelector<HTMLElement>('[data-player-progress]');
const progressBar = document.querySelector<HTMLElement>('[data-player-progress-bar]');
const errorEl = document.querySelector<HTMLElement>('[data-player-error]');

let queue: PlayerItem[] = [];
let index = 0;
let current: PlayerItem | null = null;
let lastSaved = 0;

function positionKey(item: PlayerItem): string | null {
  return item.trackId ? `${POSITION_PREFIX}${item.trackId}` : null;
}

function savePosition(force = false): void {
  if (!current || current.mode !== 'ondemand') return;
  const key = positionKey(current);
  if (!key || !Number.isFinite(audio.currentTime)) return;
  if (!force && Math.abs(audio.currentTime - lastSaved) < 5) return;
  lastSaved = audio.currentTime;
  try {
    if (audio.currentTime > 5 && audio.duration > 0 && audio.currentTime < audio.duration - 10) {
      localStorage.setItem(key, String(audio.currentTime));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Stockage indisponible : simple absence de reprise.
  }
}

function restorePosition(item: PlayerItem): void {
  const key = positionKey(item);
  if (!key) return;
  try {
    const saved = Number(localStorage.getItem(key));
    if (Number.isFinite(saved) && saved > 5 && (!audio.duration || saved < audio.duration - 10)) {
      audio.currentTime = saved;
    }
  } catch {
    // Ignorer.
  }
}

function updateMediaSession(item: PlayerItem): void {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: item.title,
      artist: item.subtitle ?? 'RADIO IQRA BF',
      album: 'RADIO IQRA BF',
      artwork: [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
    });
    navigator.mediaSession.setActionHandler('play', () => void audio.play());
    navigator.mediaSession.setActionHandler('pause', () => audio.pause());
    navigator.mediaSession.setActionHandler('nexttrack', () => move(1));
    navigator.mediaSession.setActionHandler('previoustrack', () => move(-1));
  } catch {
    // Media Session non supporté : sans conséquence sur la lecture.
  }
}

function showError(message: string): void {
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.hidden = false;
  }
}

function clearError(): void {
  if (errorEl) {
    errorEl.textContent = '';
    errorEl.hidden = true;
  }
}

function paint(): void {
  if (!player) return;
  player.hidden = current === null;
  document.body.classList.toggle('has-global-player', current !== null);
  if (titleEl) titleEl.textContent = current?.title ?? '';
  if (subtitleEl) subtitleEl.textContent = current?.subtitle ?? '';
  if (liveBadge) liveBadge.hidden = !(current?.mode === 'live' && !audio.paused);
  if (toggleButton) {
    toggleButton.textContent = audio.paused ? '▶' : '❚❚';
    toggleButton.setAttribute(
      'aria-label',
      audio.paused ? 'Reprendre la lecture' : 'Mettre en pause',
    );
  }
  if (prevButton) prevButton.disabled = queue.length < 2;
  if (nextButton) nextButton.disabled = queue.length < 2;
  const isOnDemand = current?.mode === 'ondemand';
  if (progress) progress.hidden = !isOnDemand;
  if (progressBar && isOnDemand && audio.duration > 0) {
    progressBar.style.width = `${Math.min(100, (audio.currentTime / audio.duration) * 100)}%`;
  }
  if ('mediaSession' in navigator) {
    navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing';
  }
  window.dispatchEvent(
    new CustomEvent<PlayerStateDetail>('iqra:player-state', {
      detail: { playing: !audio.paused, item: current },
    }),
  );
}

function load(item: PlayerItem, nextQueue?: PlayerItem[], startIndex?: number): void {
  if (current?.src === item.src) {
    if (audio.paused) void audio.play().catch(() => showError('Lecture impossible.'));
    else audio.pause();
    return;
  }
  savePosition(true);
  queue = nextQueue && nextQueue.length > 0 ? nextQueue : [item];
  index = startIndex !== undefined && startIndex >= 0 ? startIndex : Math.max(0, queue.indexOf(item));
  current = item;
  updateMediaSession(item);
  clearError();
  audio.src = item.src;
  audio.load();
  void audio
    .play()
    .then(() => restorePosition(item))
    .catch(() => {
      showError('Lecture impossible : vérifiez la connexion puis réessayez.');
      paint();
    });
  paint();
}

function move(delta: number): void {
  if (queue.length < 2) return;
  const nextIndex = (index + delta + queue.length) % queue.length;
  const item = queue[nextIndex];
  if (item) load(item, queue, nextIndex);
}

audio.addEventListener('playing', () => {
  clearError();
  paint();
});
audio.addEventListener('pause', () => {
  savePosition(true);
  paint();
});
audio.addEventListener('ended', () => {
  savePosition(true);
  window.dispatchEvent(
    new CustomEvent('iqra:ended', { detail: { item: current } }),
  );
  if (queue.length > 1) move(1);
  else paint();
});
audio.addEventListener('timeupdate', () => {
  savePosition();
  paint();
});
audio.addEventListener('error', () => {
  showError('Flux audio indisponible. Réessayez dans un instant.');
  paint();
});

toggleButton?.addEventListener('click', () => {
  if (!current) return;
  if (audio.paused) void audio.play().catch(() => showError('Lecture impossible.'));
  else audio.pause();
});
prevButton?.addEventListener('click', () => move(-1));
nextButton?.addEventListener('click', () => move(1));
closeButton?.addEventListener('click', () => {
  savePosition(true);
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  current = null;
  queue = [];
  paint();
});

window.addEventListener('pagehide', () => savePosition(true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) savePosition(true);
});

window.addEventListener('iqra:play', (event) => {
  const detail = (event as CustomEvent<{ item?: PlayerItem; queue?: PlayerItem[]; startIndex?: number }>)
    .detail;
  if (detail?.item) load(detail.item, detail.queue, detail.startIndex);
});

window.addEventListener('iqra:rate', (event) => {
  const rate = Number((event as CustomEvent<{ rate?: number }>).detail?.rate);
  if (Number.isFinite(rate)) {
    audio.playbackRate = Math.min(2, Math.max(0.5, rate));
  }
});

paint();
