/**
 * Éditeur d'annonces de l'administration :
 * mise en forme, envoi des images (converties en WebP par le serveur) et pièces jointes.
 */

const UPLOAD_URL = '/admin/actions/media/';
const MAX_ATTACHMENTS = 3;

interface Attachment {
  name: string;
  file: string;
  size: number;
}

interface UploadedImage {
  ok: true;
  url: string;
  thumb: string;
  width: number;
  height: number;
  size: number;
}

interface UploadedFile {
  ok: true;
  attachment: Attachment & { url: string };
}

function readableSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function kindOf(name: string): string {
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  if (extension === 'mp3' || extension === 'm4a') return 'AUDIO';
  if (['doc', 'docx', 'odt', 'txt'].includes(extension)) return 'DOC';
  if (['xls', 'xlsx', 'ods'].includes(extension)) return 'XLS';
  if (extension === 'zip') return 'ZIP';
  return 'PDF';
}

function setupForm(form: HTMLFormElement): void {
  const canvas = form.querySelector<HTMLElement>('[data-canvas]');
  const bodyField = form.querySelector<HTMLTextAreaElement>('[data-editor-body]');
  const coverField = form.querySelector<HTMLInputElement>('[data-cover]');
  const thumbField = form.querySelector<HTMLInputElement>('[data-thumb]');
  const attachmentsField = form.querySelector<HTMLInputElement>('[data-attachments]');
  const status = form.querySelector<HTMLElement>('[data-status]');
  const csrf = form.querySelector<HTMLInputElement>('input[name="csrf"]')?.value ?? '';
  const coverBox = form.querySelector<HTMLElement>('[data-cover-box]');
  const list = form.querySelector<HTMLElement>('[data-att-list]');
  const template = form.querySelector<HTMLTemplateElement>('[data-att-template]');
  if (!canvas || !bodyField || !csrf) return;

  canvas.innerHTML = bodyField.value;
  let pending = 0;

  const say = (message: string, tone: 'info' | 'error' | 'ok' = 'info'): void => {
    if (!status) return;
    status.textContent = message;
    status.dataset.tone = tone;
  };

  const sync = (): void => {
    bodyField.value = canvas.innerHTML === '<br>' ? '' : canvas.innerHTML;
  };

  const readAttachments = (): Attachment[] => {
    if (!attachmentsField) return [];
    try {
      const parsed: unknown = JSON.parse(attachmentsField.value || '[]');
      return Array.isArray(parsed) ? (parsed as Attachment[]) : [];
    } catch {
      return [];
    }
  };

  const writeAttachments = (items: Attachment[]): void => {
    if (attachmentsField) attachmentsField.value = JSON.stringify(items);
    if (!list) return;
    list.textContent = '';
    items.forEach((item, index) => {
      if (!template) return;
      const node = template.content.firstElementChild?.cloneNode(true) as HTMLElement | undefined;
      if (!node) return;
      const icon = node.querySelector('.att-ico');
      const name = node.querySelector('.att-name');
      const size = node.querySelector('.att-size');
      const remove = node.querySelector<HTMLButtonElement>('.att-remove');
      if (icon) icon.textContent = kindOf(item.name);
      if (name) name.textContent = item.name;
      if (size) size.textContent = readableSize(item.size);
      remove?.addEventListener('click', () => {
        const next = readAttachments();
        next.splice(index, 1);
        writeAttachments(next);
      });
      list.appendChild(node);
    });
  };

  const upload = async (kind: 'image' | 'file', file: File): Promise<UploadedImage | UploadedFile> => {
    const data = new FormData();
    data.append('csrf', csrf);
    data.append('kind', kind);
    data.append('file', file);
    pending += 1;
    try {
      const response = await fetch(UPLOAD_URL, { method: 'POST', body: data, credentials: 'same-origin' });
      const contentType = response.headers.get('content-type') ?? '';
      let payload: unknown = null;
      if (contentType.includes('application/json')) {
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }
      }
      if (response.redirected && response.url.includes('/admin/login')) {
        throw new Error('session-expiree');
      }
      if (!response.ok) {
        const payloadError = payload as { error?: string; detail?: string } | null;
        if (payloadError?.error) {
          const failure = new Error(payloadError.error) as Error & { detail?: string };
          if (payloadError.detail) failure.detail = payloadError.detail;
          throw failure;
        }
        if (response.status === 401 || response.status === 403) throw new Error('csrf');
        if (response.status === 413) {
          throw new Error(kind === 'image' ? 'image-trop-lourde' : 'fichier-trop-lourd');
        }
        throw new Error(`http-${response.status}`);
      }
      if (!payload || typeof payload !== 'object' || !('ok' in payload)) {
        throw new Error('reponse-invalide');
      }
      return payload as UploadedImage | UploadedFile;
    } finally {
      pending -= 1;
    }
  };

  const errorText = (error: unknown): string => {
    const code = error instanceof Error ? error.message : '';
    const detail = (error as { detail?: string } | null)?.detail ?? '';
    const withDetail = (message: string): string => (detail ? `${message} (${detail})` : message);
    if (code === 'image-trop-lourde') return 'Image trop lourde (12 Mo maximum).';
    if (code === 'fichier-trop-lourd') return 'Fichier trop lourd (10 Mo maximum).';
    if (code === 'format-heic-non-supporte') {
      return 'Format HEIC/HEIF non pris en charge par le serveur. Exportez la photo en JPG, PNG ou WebP.';
    }
    if (code === 'format-image-refuse') return 'Format d’image non accepté (JPG, PNG, WebP).';
    if (code === 'format-fichier-refuse') return 'Format de fichier non accepté.';
    if (code === 'csrf' || code === 'session-expiree') {
      return 'Session expirée ou requête refusée. Rechargez la page.';
    }
    if (code === 'conversion-impossible') {
      return withDetail('Conversion de l’image impossible sur le serveur. Essayez un JPG ou PNG plus léger.');
    }
    if (code === 'stockage-indisponible') {
      return withDetail('Enregistrement impossible : stockage du serveur indisponible.');
    }
    if (code === 'fichier-absent') return 'Aucun fichier reçu par le serveur.';
    if (code === 'requete-invalide') return withDetail('Requête d’envoi invalide. Réessayez.');
    if (code === 'reponse-invalide') {
      return 'Réponse inattendue du serveur. Rechargez la page puis réessayez.';
    }
    if (code === 'type-inconnu') {
      return 'Type d’envoi inconnu. Rechargez la page puis réessayez.';
    }
    if (/^(failed to fetch|networkerror|load failed)/i.test(code)) {
      return 'Connexion au serveur interrompue. Vérifiez votre réseau puis réessayez.';
    }
    if (code.startsWith('http-')) {
      return `Envoi impossible (erreur serveur ${code.slice(5)}). Réessayez.`;
    }
    // Dernier recours : on affiche la cause remontée plutôt qu'un message vide.
    if (code) return `Envoi impossible (${code}). Réessayez.`;
    return 'Envoi impossible. Vérifiez votre connexion et réessayez.';
  };

  const insertHtml = (html: string): void => {
    canvas.focus();
    const selection = window.getSelection();
    const inside = selection && selection.rangeCount > 0 && canvas.contains(selection.anchorNode);
    if (!inside) {
      canvas.insertAdjacentHTML('beforeend', html);
    } else {
      document.execCommand('insertHTML', false, html);
    }
    sync();
  };

  const pickFile = (accept: string, onFile: (file: File) => void): void => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (file) onFile(file);
    });
    input.click();
  };

  const sendImage = async (
    file: File,
    onDone: (image: UploadedImage) => void,
  ): Promise<void> => {
    say('Conversion de l’image en WebP…');
    try {
      const result = await upload('image', file);
      const image = result as UploadedImage;
      say(`Image prête : ${readableSize(image.size)} (WebP ${image.width} px).`, 'ok');
      onDone(image);
    } catch (error) {
      say(errorText(error), 'error');
    }
  };

  const sendAttachment = async (file: File, insertLink: boolean): Promise<void> => {
    const items = readAttachments();
    if (items.length >= MAX_ATTACHMENTS) {
      say('3 pièces jointes au maximum.', 'error');
      return;
    }
    say('Envoi du fichier…');
    try {
      const result = (await upload('file', file)) as UploadedFile;
      const next = [...readAttachments(), result.attachment];
      writeAttachments(next);
      say(`Fichier joint : ${result.attachment.name}.`, 'ok');
      if (insertLink) {
        insertHtml(
          `<p><a href="${result.attachment.url}">${result.attachment.name.replace(/</g, '')}</a></p>`,
        );
      }
    } catch (error) {
      say(errorText(error), 'error');
    }
  };

  form.querySelector<HTMLElement>('.rt-toolbar')?.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button) return;
    event.preventDefault();
    canvas.focus();

    const command = button.dataset.cmd;
    if (command) {
      document.execCommand(command);
      sync();
      return;
    }

    const block = button.dataset.block;
    if (block) {
      document.execCommand('formatBlock', false, block);
      sync();
      return;
    }

    const listCommand = button.dataset.list;
    if (listCommand) {
      document.execCommand(listCommand === 'ul' ? 'insertUnorderedList' : 'insertOrderedList');
      sync();
      return;
    }

    const action = button.dataset.act;
    if (action === 'undo' || action === 'redo') {
      document.execCommand(action);
      sync();
      return;
    }
    if (action === 'link') {
      const url = window.prompt('Adresse du lien (https://…)')?.trim();
      if (!url) return;
      if (!/^(https?:\/\/|mailto:|\/|#)/i.test(url)) {
        say('Adresse refusée : elle doit commencer par https://', 'error');
        return;
      }
      document.execCommand('createLink', false, url);
      sync();
      return;
    }
    if (action === 'image') {
      pickFile('image/*', (file) => {
        void sendImage(file, (image) => insertHtml(`<p><img src="${image.url}" alt=""></p>`));
      });
      return;
    }
    if (action === 'file') {
      pickFile('.pdf,.doc,.docx,.odt,.xls,.xlsx,.ods,.ppt,.pptx,.txt,.mp3,.m4a,.zip', (file) => {
        void sendAttachment(file, true);
      });
    }
  });

  form.querySelector<HTMLButtonElement>('[data-pick-cover]')?.addEventListener('click', () => {
    pickFile('image/*', (file) => {
      void sendImage(file, (image) => {
        if (coverField) coverField.value = image.url;
        if (thumbField) thumbField.value = image.thumb;
        if (coverBox) {
          coverBox.innerHTML = '';
          const img = document.createElement('img');
          img.src = image.thumb;
          img.alt = '';
          img.width = 480;
          img.height = 270;
          coverBox.appendChild(img);
        }
      });
    });
  });

  form.querySelector<HTMLButtonElement>('[data-clear-cover]')?.addEventListener('click', () => {
    if (coverField) coverField.value = '';
    if (thumbField) thumbField.value = '';
    if (coverBox) coverBox.innerHTML = '<span class="cover-empty">Aucune image</span>';
  });

  form.querySelector<HTMLButtonElement>('[data-pick-file]')?.addEventListener('click', () => {
    pickFile('.pdf,.doc,.docx,.odt,.xls,.xlsx,.ods,.ppt,.pptx,.txt,.mp3,.m4a,.zip', (file) => {
      void sendAttachment(file, false);
    });
  });

  canvas.addEventListener('input', sync);
  canvas.addEventListener('blur', sync);

  form.addEventListener('submit', (event) => {
    sync();
    if (pending > 0) {
      event.preventDefault();
      say('Patientez : un fichier est encore en cours d’envoi.', 'error');
    }
  });

  writeAttachments(readAttachments());
}

export function bindAnnouncementEditors(): void {
  document
    .querySelectorAll<HTMLFormElement>('form[data-editor]')
    .forEach((form) => setupForm(form));

  // Confirmation des suppressions (l'attribut onsubmit est bloqué par la CSP).
  document.querySelectorAll<HTMLFormElement>('form[data-confirm]').forEach((form) => {
    form.addEventListener('submit', (event) => {
      if (!window.confirm(form.dataset.confirm ?? 'Confirmer ?')) event.preventDefault();
    });
  });
}
