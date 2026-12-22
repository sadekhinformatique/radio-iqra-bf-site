import type { PlayerItem, PlayerStateDetail } from '../lib/player-types';

/** Branche les boutons d'écoute sur le lecteur global persistant. */

interface Entry {
  element: HTMLElement;
  item: PlayerItem;
}

function readItem(element: HTMLElement): PlayerItem | null {
  const src = element.dataset.src;
  if (!src) return null;
  return {
    src,
    title: element.dataset.title ?? 'Émission',
    subtitle: element.dataset.subtitle ?? 'RADIO IQRA BF',
    mode: 'ondemand',
    trackId: element.dataset.id,
  };
}

const entries: Entry[] = [...document.querySelectorAll<HTMLElement>('[data-audio-item]')]
  .map((element) => {
    const item = readItem(element);
    return item ? { element, item } : null;
  })
  .filter((entry): entry is Entry => entry !== null);

const queue = entries.map((entry) => entry.item);

for (const { element, item } of entries) {
  const button = element.querySelector<HTMLButtonElement>('[data-audio-play]');
  button?.addEventListener('click', () => {
    window.dispatchEvent(
      new CustomEvent('iqra:play', {
        detail: {
          item,
          queue,
          startIndex: queue.findIndex((queued) => queued.src === item.src),
        },
      }),
    );
  });
}

window.addEventListener('iqra:player-state', (event) => {
  const detail = (event as CustomEvent<PlayerStateDetail>).detail;
  for (const { element, item } of entries) {
    const active = detail?.item?.src === item.src && Boolean(detail?.playing);
    element.classList.toggle('is-active', active);
    const button = element.querySelector<HTMLButtonElement>('[data-audio-play]');
    if (button) {
      button.textContent = active ? 'En lecture' : 'Écouter';
      button.setAttribute('aria-pressed', String(active));
    }
  }
});
