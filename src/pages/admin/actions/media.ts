import type { APIRoute } from 'astro';

import { appendAudit } from '../../../lib/audit';
import { verifyCsrf } from '../../../lib/auth';
import { MAX_FILE_BYTES, MAX_IMAGE_BYTES, storeAttachment, storeImage } from '../../../lib/media';

export const prerender = false;

function fail(message: string, status = 400): Response {
  return new Response(JSON.stringify({ ok: false, error: message }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

/** Envoi d'une image (convertie en WebP) ou d'une pièce jointe depuis l'éditeur. */
export const POST: APIRoute = async (context) => {
  let form: FormData;
  try {
    form = await context.request.formData();
  } catch {
    return fail('requete-invalide');
  }

  if (!verifyCsrf(context.locals.session ?? null, form.get('csrf'))) {
    return fail('csrf', 403);
  }

  const kind = String(form.get('kind') ?? 'image');
  const upload = form.get('file');
  if (!(upload instanceof File) || upload.size === 0) return fail('fichier-absent');

  const buffer = Buffer.from(await upload.arrayBuffer());

  if (kind === 'image') {
    if (upload.size > MAX_IMAGE_BYTES) return fail('image-trop-lourde', 413);
    if (!/^image\//i.test(upload.type)) return fail('format-image-refuse');
    try {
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
    } catch {
      return fail('conversion-impossible', 500);
    }
  }

  if (kind === 'file') {
    if (upload.size > MAX_FILE_BYTES) return fail('fichier-trop-lourd', 413);
    try {
      const stored = await storeAttachment(buffer, upload.name);
      await appendAudit({ actor: 'admin', action: 'media-file-added', detail: stored.file });
      return new Response(
        JSON.stringify({
          ok: true,
          attachment: { ...stored, url: `/media/${stored.file}` },
        }),
        { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } },
      );
    } catch {
      return fail('format-fichier-refuse');
    }
  }

  return fail('type-inconnu');
};
