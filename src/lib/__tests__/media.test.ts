import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';

import { isAllowedImageUpload, isHeicImageUpload, storeImage } from '../media';

const createdDirs: string[] = [];

afterEach(async () => {
  delete process.env.DATA_DIR;
  await Promise.all(
    createdDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

describe('media upload helpers', () => {
  it('accepts image MIME types and falls back to extension for empty/generic MIME', () => {
    expect(isAllowedImageUpload({ type: 'image/jpeg', name: 'photo' })).toBe(true);
    expect(isAllowedImageUpload({ type: '', name: 'affiche.PNG' })).toBe(true);
    expect(isAllowedImageUpload({ type: 'application/octet-stream', name: 'cover.webp' })).toBe(true);
    expect(isAllowedImageUpload({ type: 'application/pdf', name: 'doc.pdf' })).toBe(false);
    expect(isAllowedImageUpload({ type: 'application/octet-stream', name: 'script.js' })).toBe(false);
    expect(isHeicImageUpload({ type: 'image/heic', name: 'photo.heic' })).toBe(true);
    expect(isHeicImageUpload({ type: '', name: 'IMG_1234.HEIF' })).toBe(true);
    expect(isAllowedImageUpload({ type: 'image/heic', name: 'photo.heic' })).toBe(false);
    expect(isAllowedImageUpload({ type: '', name: 'IMG_1234.HEIF' })).toBe(false);
  });

  it('converts an image into main and 480px WebP files', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'iqra-media-test-'));
    createdDirs.push(dir);
    process.env.DATA_DIR = dir;

    const input = await sharp({
      create: { width: 800, height: 600, channels: 3, background: { r: 10, g: 80, b: 60 } },
    })
      .png()
      .toBuffer();

    const stored = await storeImage(input);

    expect(stored.file.endsWith('.webp')).toBe(true);
    expect(stored.thumb.endsWith('-480.webp')).toBe(true);
    expect(stored.width).toBe(800);
    expect(stored.height).toBe(600);
    expect((await stat(path.join(dir, 'media', stored.file))).size).toBeGreaterThan(0);
    expect((await stat(path.join(dir, 'media', stored.thumb))).size).toBeGreaterThan(0);
  });
});
