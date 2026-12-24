import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

import { getDataDir } from './content';

/** Images et fichiers joints aux annonces, stockés dans le volume de données. */

export const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENTS = 3;

const IMAGE_WIDTH = 1600;
const THUMB_WIDTH = 480;

export const ATTACHMENT_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  txt: 'text/plain; charset=utf-8',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  zip: 'application/zip',
};

export const IMAGE_TYPES: Record<string, string> = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  avif: 'image/avif',
};

export function getMediaDir(): string {
  return path.join(getDataDir(), 'media');
}

export function contentTypeForFile(file: string): string {
  const extension = file.split('.').pop()?.toLowerCase() ?? '';
  return IMAGE_TYPES[extension] ?? ATTACHMENT_TYPES[extension] ?? 'application/octet-stream';
}

export function isMediaFileName(file: string): boolean {
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(file) && !file.includes('..');
}

export interface StoredImage {
  file: string;
  thumb: string;
  width: number;
  height: number;
  size: number;
  thumbSize: number;
}

/**
 * Convertit une image en WebP : version large (1600 px max.) pour la page de l'annonce,
 * version 480 px pour les listes. L'original n'est pas conservé.
 */
export async function storeImage(input: Buffer): Promise<StoredImage> {
  const base = `${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`;
  const file = `${base}.webp`;
  const thumb = `${base}-480.webp`;

  const pipeline = () => sharp(input, { failOn: 'none' }).rotate();
  const [main, small] = await Promise.all([
    pipeline()
      .resize({ width: IMAGE_WIDTH, withoutEnlargement: true })
      .webp({ quality: 78, effort: 4 })
      .toBuffer({ resolveWithObject: true }),
    pipeline()
      .resize({ width: THUMB_WIDTH, withoutEnlargement: true })
      .webp({ quality: 72, effort: 4 })
      .toBuffer({ resolveWithObject: true }),
  ]);

  const directory = getMediaDir();
  await mkdir(directory, { recursive: true });
  await Promise.all([
    writeFile(path.join(directory, file), main.data),
    writeFile(path.join(directory, thumb), small.data),
  ]);

  return {
    file,
    thumb,
    width: main.info.width,
    height: main.info.height,
    size: main.data.length,
    thumbSize: small.data.length,
  };
}

function safeFileName(value: string): string {
  const base = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(-80);
  return base.length > 0 ? base : 'fichier';
}

export interface StoredAttachment {
  name: string;
  file: string;
  size: number;
}

/** Enregistre une pièce jointe (PDF, Word, MP3…) sans la modifier. */
export async function storeAttachment(
  input: Buffer,
  originalName: string,
): Promise<StoredAttachment> {
  const extension = originalName.split('.').pop()?.toLowerCase() ?? '';
  if (!(extension in ATTACHMENT_TYPES)) {
    throw new Error('type-refuse');
  }
  const clean = safeFileName(originalName.replace(/\.[^.]+$/, '')) || 'fichier';
  const file = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}-${clean}.${extension}`;
  const directory = getMediaDir();
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, file), input);
  return {
    name: `${clean}.${extension}`.slice(0, 160),
    file,
    size: input.length,
  };
}
