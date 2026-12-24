/**
 * Génère une image PNG (1080 × 1350, format statut/réseaux sociaux)
 * pour le verset du jour ou le hadith du jour.
 * Le visuel reprend la carte affichée sur le site : fond vert foncé,
 * halo doré, grand logo en filigrane et cadre doré.
 */

export interface ShareImageOptions {
  kind: 'verse' | 'hadith';
  label: string;
  ar: string;
  fr?: string;
  ref?: string;
  surahAr?: string;
  tag?: string;
}

const WIDTH = 1080;
const HEIGHT = 1350;
const GOLD = '#D9B45F';
const TEXT = '#F5F4EF';
const MUTED = '#B9C9C2';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current.length === 0 ? word : `${current} ${word}`;
    if (ctx.measureText(candidate).width <= maxWidth || current.length === 0) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

interface FittedText {
  lines: string[];
  size: number;
  lineHeight: number;
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  options: {
    maxWidth: number;
    maxHeight: number;
    maxSize: number;
    minSize: number;
    weight: number;
    family: string;
    lineFactor: number;
  },
): FittedText {
  for (let size = options.maxSize; size >= options.minSize; size -= 2) {
    ctx.font = `${options.weight} ${size}px ${options.family}`;
    const lines = wrapLines(ctx, text, options.maxWidth);
    const lineHeight = Math.round(size * options.lineFactor);
    if (lines.length * lineHeight <= options.maxHeight) {
      return { lines, size, lineHeight };
    }
  }
  const size = options.minSize;
  ctx.font = `${options.weight} ${size}px ${options.family}`;
  const lineHeight = Math.round(size * options.lineFactor);
  const maxLines = Math.max(1, Math.floor(options.maxHeight / lineHeight));
  let lines = wrapLines(ctx, text, options.maxWidth);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > options.maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last.trim()}…`;
  }
  return { lines, size, lineHeight };
}

async function renderShareImage(options: ShareImageOptions): Promise<Blob | null> {
  try {
    await document.fonts.ready;
    await Promise.all([
      document.fonts.load('400 48px Amiri', 'بسم الله'),
      document.fonts.load('700 48px Amiri', 'سورة الفاتحة'),
      document.fonts.load('400 40px "PT Sans"', 'RADIO IQRA BF'),
      document.fonts.load('700 40px "PT Sans"', 'VERSET DU JOUR'),
    ]).catch(() => undefined);
  } catch {
    // Polices non chargées : polices système utilisées en secours.
  }

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Fond sombre de la carte, comme sur le site.
  const background = ctx.createLinearGradient(0, 0, WIDTH * 0.6, HEIGHT);
  background.addColorStop(0, '#0E2A24');
  background.addColorStop(0.55, '#0A1F1A');
  background.addColorStop(1, '#061411');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Halo doré en haut à droite (comme la carte verset).
  const glow = ctx.createRadialGradient(WIDTH, 0, 0, WIDTH, 0, 720);
  glow.addColorStop(0, 'rgba(201, 164, 76, 0.34)');
  glow.addColorStop(0.55, 'rgba(201, 164, 76, 0.1)');
  glow.addColorStop(1, 'rgba(201, 164, 76, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Léger halo vert en bas à gauche.
  const glow2 = ctx.createRadialGradient(0, HEIGHT, 0, 0, HEIGHT, 620);
  glow2.addColorStop(0, 'rgba(30, 123, 77, 0.25)');
  glow2.addColorStop(1, 'rgba(30, 123, 77, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const logo = await loadImage('/logo.png');

  // Grand logo en filigrane en bas à droite, comme sur la carte.
  if (logo) {
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.drawImage(logo, WIDTH - 560, HEIGHT - 590, 560, 560);
    ctx.restore();
  }

  // Cadre doré fin.
  ctx.save();
  const isVerse = options.kind === 'verse';
  ctx.strokeStyle = isVerse ? 'rgba(201, 164, 76, 0.55)' : 'rgba(201, 164, 76, 0.55)';
  ctx.lineWidth = 3;
  roundRect(ctx, 36, 36, WIDTH - 72, HEIGHT - 72, 30);
  ctx.stroke();
  ctx.restore();

  const padX = 96;

  // En-tête : libellé à gauche, nom de la radio à droite.
  ctx.save();
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.direction = 'ltr';
  ctx.fillStyle = GOLD;
  ctx.font = "700 28px 'PT Sans', Arial, sans-serif";
  ctx.fillText(options.label.toUpperCase(), padX, 96);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(245, 244, 239, 0.82)';
  ctx.font = "700 26px 'PT Sans', Arial, sans-serif";
  ctx.fillText('RADIO IQRA BF', WIDTH - padX, 96);
  ctx.restore();

  // Contenu principal.
  const contentTop = 180;
  const contentBottom = 1190;
  const textWidth = WIDTH - padX * 2;

  const arabic = fitText(ctx, options.ar, {
    maxWidth: textWidth,
    maxHeight: isVerse ? 430 : 650,
    maxSize: isVerse ? 62 : 60,
    minSize: 28,
    weight: 400,
    family: "'Amiri', serif",
    lineFactor: 1.85,
  });

  let french: FittedText | null = null;
  if (isVerse && options.fr) {
    french = fitText(ctx, options.fr, {
      maxWidth: textWidth,
      maxHeight: 280,
      maxSize: 40,
      minSize: 26,
      weight: 400,
      family: "'PT Sans', Arial, sans-serif",
      lineFactor: 1.5,
    });
  }

  const arabicHeight = arabic.lines.length * arabic.lineHeight;
  const frenchHeight = french ? french.lines.length * french.lineHeight : 0;
  const gapArabicFrench = isVerse && french ? 36 : 0;

  // Bloc de référence (sourate en arabe + référence française) ou thème du hadith.
  const surahAr = isVerse ? options.surahAr ?? '' : '';
  const tagText = !isVerse ? options.tag ?? '' : '';
  const hasFrenchRef = isVerse && !surahAr && options.ref;
  const refBlockHeight = surahAr
    ? 82 + (options.ref ? 46 : 0)
    : tagText
      ? 58
      : hasFrenchRef
        ? 50
        : 0;
  const gapBeforeRef = refBlockHeight > 0 ? 42 : 0;

  const totalHeight =
    arabicHeight +
    gapArabicFrench +
    frenchHeight +
    gapBeforeRef +
    refBlockHeight;
  let cursor = Math.max(
    contentTop,
    contentTop + Math.floor((contentBottom - contentTop - totalHeight) / 2),
  );

  // Texte arabe : aligné à droite (comme sur la carte).
  {
    const arabicTop = cursor;
    ctx.save();
    ctx.fillStyle = TEXT;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.direction = 'rtl';
    ctx.font = `400 ${arabic.size}px 'Amiri', serif`;
    arabic.lines.forEach((line, index) => {
      ctx.fillText(line, WIDTH - padX, arabicTop + index * arabic.lineHeight);
    });
    ctx.restore();
    cursor += arabicHeight;
  }

  // Traduction française : alignée à gauche.
  if (french) {
    cursor += gapArabicFrench;
    const frenchTop = cursor;
    ctx.save();
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.direction = 'ltr';
    ctx.font = `400 ${french.size}px 'PT Sans', Arial, sans-serif`;
    french.lines.forEach((line, index) => {
      ctx.fillText(line, padX, frenchTop + index * french.lineHeight);
    });
    ctx.restore();
    cursor += frenchHeight;
  }

  // Référence / thème.
  if (refBlockHeight > 0) {
    cursor += gapBeforeRef;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    if (surahAr) {
      ctx.fillStyle = GOLD;
      ctx.direction = 'rtl';
      ctx.font = "700 56px 'Amiri', serif";
      ctx.fillText(surahAr, padX, cursor);
      cursor += 82;
      if (options.ref) {
        ctx.fillStyle = GOLD;
        ctx.direction = 'ltr';
        ctx.font = "700 30px 'PT Sans', Arial, sans-serif";
        ctx.fillText(options.ref, padX, cursor);
      }
    } else {
      ctx.fillStyle = GOLD;
      ctx.direction = 'ltr';
      ctx.font = `700 32px 'PT Sans', Arial, sans-serif`;
      ctx.fillText(tagText || options.ref || '', padX, cursor);
    }
    ctx.restore();
  }

  // Pied de page discret : adresse du site.
  ctx.save();
  ctx.fillStyle = 'rgba(185, 201, 194, 0.85)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = "400 26px 'PT Sans', Arial, sans-serif";
  ctx.fillText('radio-iqra-bf-site.fly.dev', padX, HEIGHT - 86);
  ctx.restore();

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

function flash(button: HTMLButtonElement, label: string): void {
  if (!button.dataset.label) button.dataset.label = button.textContent ?? '';
  button.textContent = label;
  window.setTimeout(() => {
    button.textContent = button.dataset.label ?? '';
  }, 2200);
}

export function bindShareImages(root: ParentNode = document): void {
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-share-image]')) {
    button.addEventListener('click', async () => {
      const kind = (button.dataset.kind as 'verse' | 'hadith') ?? 'verse';
      const blob = await renderShareImage({
        kind,
        label: button.dataset.labelText ?? (kind === 'verse' ? 'Verset du jour' : 'Hadith du jour'),
        ar: button.dataset.ar ?? '',
        fr: button.dataset.fr ?? '',
        ref: button.dataset.ref ?? '',
        surahAr: button.dataset.surahAr ?? '',
        tag: button.dataset.tag ?? '',
      });
      if (!blob) {
        flash(button, 'Image impossible');
        return;
      }
      const fileName = `radio-iqra-bf-${kind}-${new Date().toISOString().slice(0, 10)}.png`;
      const file = new File([blob], fileName, { type: 'image/png' });

      // Sur mobile, propose le partage natif (statut, réseaux sociaux) si disponible.
      const canShareFiles =
        typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
      if (canShareFiles && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            files: [file],
            title: kind === 'verse' ? 'Verset du jour — RADIO IQRA BF' : 'Hadith du jour — RADIO IQRA BF',
          });
          flash(button, 'Image partagée ✓');
          return;
        } catch {
          // Partage annulé : on propose le téléchargement.
        }
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      flash(button, 'Image téléchargée ✓');
    });
  }
}
