import type { PlayerItem, PlayerStateDetail } from '../lib/player-types';

/** Branchement commun des pages d'apprentissage sur le lecteur global. */

export type AudioSet = 'ar' | 'fr' | 'full';

export function buildLearningItem(set: AudioSet, key: string, title: string): PlayerItem {
  const subtitle =
    set === 'ar' ? 'Récitation arabe' : set === 'fr' ? 'Traduction française' : 'Sourate complète';
  return {
    src: `/audio/${set}/${key}/`,
    title,
    subtitle,
    mode: 'ondemand',
    trackId: `learn-${set}-${key}`,
  };
}

/**
 * Relie les boutons `[data-audio-set][data-audio-key]` au lecteur global
 * et reflète l'état de lecture sur chaque bouton.
 */
export function bindLearningAudio(root: ParentNode = document): void {
  const buttons = [
    ...root.querySelectorAll<HTMLElement>('[data-audio-set][data-audio-key]'),
  ];
  const items = new Map<HTMLElement, PlayerItem>();

  for (const button of buttons) {
    const item = buildLearningItem(
      (button.dataset.audioSet as AudioSet) ?? 'ar',
      button.dataset.audioKey ?? '',
      button.dataset.audioTitle ?? 'RADIO IQRA BF',
    );
    items.set(button, item);
    button.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('iqra:play', { detail: { item, queue: [item] } }));
    });
  }

  window.addEventListener('iqra:player-state', (event) => {
    const detail = (event as CustomEvent<PlayerStateDetail>).detail;
    for (const [button, item] of items) {
      const active = detail?.item?.trackId === item.trackId && detail.playing;
      button.classList.toggle('is-playing', active);
      button.setAttribute('aria-pressed', String(active));
    }
  });
}

/** Boutons de vitesse `[data-rate]` (0,75 · 1 · 1,25). */
export function bindRateButtons(root: ParentNode = document): void {
  const buttons = [...root.querySelectorAll<HTMLElement>('[data-rate]')];
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const rate = Number(button.dataset.rate ?? '1');
      window.dispatchEvent(new CustomEvent('iqra:rate', { detail: { rate } }));
      for (const other of buttons) {
        other.setAttribute('aria-pressed', String(other === button));
      }
    });
  }
}
