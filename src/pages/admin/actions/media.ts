import type { APIRoute } from 'astro';

import { appendAudit } from '../../../lib/audit';
import { verifyCsrf } from '../../../lib/auth';
import {
  ATTACHMENT_TYPES,
  isAllowedImageUpload,
  isHeicImageUpload,
  MAX_FILE_BYTES,
  MAX_IMAGE_BYTES,
  storeAttachment,
  storeImage,
} from '../../../lib/media';

export const prerender = false;

function fail(message: string, status = 400, detail?: unknown): Response {
  // `detail` ne contient que le message d'erreur technique (admin authentifié uniquement) :
  // il évite de renvoyer un message générique quand la cause réelle est ailleurs.
  const payload: { ok: false; error: string; detail?: string } = { ok: false, error: message };
  if (detail instanceof Error && detail.message) payload.detail = detail.message.slice(0, 300);
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function isStorageError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return (
    code === 'EACCES' ||
    code === 'EROFS' ||
    code === 'ENOSPC' ||
    code === 'ENOENT' ||
    code === 'EPERM' ||
    code === 'ENOTDIR'
  );
}

/** Envoi d'une image (convertie en WebP) ou d'une pièce jointe depuis l'éditeur. */
export const POST: APIRoute = async (context) => {
  let form: FormData;
  try {
    form = await context.request.formData();
  } catch (error) {
    console.error('[admin/media] Impossible de lire formData:', error);
    return fail('requete-invalide', 400, error);
  }

  if (!verifyCsrf(context.locals.session ?? null, form.get('csrf'))) {
    return fail('csrf', 403);
  }

  const kind = String(form.get('kind') ?? 'image');
  const upload = form.get('file');
  if (!(upload instanceof File) || upload.size === 0) return fail('fichier-absent');

  if (kind === 'image') {
    if (upload.size > MAX_IMAGE_BYTES) return fail('image-trop-lourde', 413);
    if (isHeicImageUpload(upload)) return fail('format-heic-non-supporte', 415);
    if (!isAllowedImageUpload(upload)) return fail('format-image-refuse');
    try {
      const buffer = Buffer.from(await upload.arrayBuffer());
      const stored = await storeImage(buffer);
      await appendAudit({ actor: 'admin', action: 'media-image-added', detail: stored.file });
      return new Response(
        JSON.stringify({
          ok: true,
          url: `/media/${stored.file}`,
          thumb: `/media/${stored.thumb}`,
          width: stored.width,
          height: stored.height,
          size: stored.size,
        }),
        { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } },
      );
    } catch (error) {
      console.error('[admin/media] Échec envoi image:', error);
      return fail(
        isStorageError(error) ? 'stockage-indisponible' : 'conversion-impossible',
        500,
        error,
      );
    }
  }

  if (kind === 'file') {
    if (upload.size > MAX_FILE_BYTES) return fail('fichier-trop-lourd', 413);
    const extension = upload.name.split('.').pop()?.toLowerCase() ?? '';
    if (!(extension in ATTACHMENT_TYPES)) return fail('format-fichier-refuse');
    try {
      const buffer = Buffer.from(await upload.arrayBuffer());
      const stored = await storeAttachment(buffer, upload.name);
      await appendAudit({ actor: 'admin', action: 'media-file-added', detail: stored.file });
      return new Response(
        JSON.stringify({
          ok: true,
          attachment: { ...stored, url: `/media/${stored.file}` },
        }),
        { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } },
      );
    } catch (error) {
      if (error instanceof Error && error.message === 'type-refuse') {
        return fail('format-fichier-refuse');
      }
      console.error('[admin/media] Échec envoi fichier:', error);
      return fail('stockage-indisponible', 500, error);
    }
  }

  return fail('type-inconnu');
};
