/** Copie et partage d'un verset (presse-papiers et partage natif). */

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Le presse-papiers moderne peut être refusé : on essaie l'ancienne méthode.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function flash(button: HTMLButtonElement, label: string): void {
  if (!button.dataset.label) button.dataset.label = button.textContent ?? '';
  button.textContent = label;
  window.setTimeout(() => {
    button.textContent = button.dataset.label ?? '';
  }, 2000);
}

export function bindCopyShare(root: ParentNode = document): void {
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    button.addEventListener('click', async () => {
      const ok = await copyText(button.dataset.copy ?? '');
      flash(button, ok ? 'Copié ✓' : 'Copie impossible');
    });
  }

  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-share]')) {
    button.addEventListener('click', async () => {
      const title = button.dataset.shareTitle ?? 'RADIO IQRA BF';
      const text = button.dataset.shareText ?? '';
      const url = new URL(button.dataset.shareUrl || window.location.href, window.location.origin).toString();
      if (navigator.share) {
        try {
          await navigator.share({ title, text, url });
        } catch {
          // Partage annulé par l'utilisateur : rien à signaler.
        }
        return;
      }
      const ok = await copyText(`${text}\n${url}`.trim());
      flash(button, ok ? 'Lien copié ✓' : 'Partage impossible');
    });
  }
}
