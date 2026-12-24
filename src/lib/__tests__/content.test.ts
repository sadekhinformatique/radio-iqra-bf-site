import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createAnnouncement,
  DEFAULT_SITE_CONTENT,
  readAnnouncements,
  readPublishedAnnouncements,
  readSiteContent,
  saveAnnouncements,
  saveContact,
} from '../content';

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'iqra-content-'));
  vi.stubEnv('DATA_DIR', directory);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(directory, { recursive: true, force: true });
});

describe('contenu éditable du site', () => {
  it('retourne les valeurs par défaut quand aucun fichier n’existe', async () => {
    expect(await readSiteContent()).toEqual(DEFAULT_SITE_CONTENT);
    expect(await readAnnouncements()).toEqual([]);
  });

  it('enregistre et relit les coordonnées', async () => {
    await saveContact({ email: 'contact@example.org', phone: '+226 25 00 00 00' });
    expect((await readSiteContent()).contact).toEqual({
      email: 'contact@example.org',
      phone: '+226 25 00 00 00',
    });
    await saveContact({ email: null, phone: null });
    expect((await readSiteContent()).contact).toEqual({ email: null, phone: null });
  });

  it('ajoute, trie et publie les annonces', async () => {
    const first = { ...createAnnouncement({ title: 'Première', body: 'Texte un', published: true }), createdAt: '2026-01-01T00:00:00.000Z' };
    const second = { ...createAnnouncement({ title: 'Seconde', body: 'Texte deux', published: false }), createdAt: '2026-02-01T00:00:00.000Z' };
    await saveAnnouncements([first, second]);

    const all = await readAnnouncements();
    expect(all.map((announcement) => announcement.title)).toEqual(['Seconde', 'Première']);
    expect((await readPublishedAnnouncements()).map((announcement) => announcement.title)).toEqual([
      'Première',
    ]);
  });

  it('ignore un fichier corrompu sans planter le site', async () => {
    await writeFile(path.join(directory, 'site.json'), '{invalide', 'utf8');
    await writeFile(path.join(directory, 'announcements.json'), '[]', 'utf8');
    expect(await readSiteContent()).toEqual(DEFAULT_SITE_CONTENT);
    expect(await readAnnouncements()).toEqual([]);
  });

  it('refuse d’écrire une annonce invalide', async () => {
    await expect(
      saveAnnouncements([
        {
          id: 'x',
          slug: '',
          title: 'a',
          body: 'b',
          excerpt: '',
          category: '',
          cover: null,
          thumb: null,
          format: 'text',
          attachments: [],
          published: true,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ]),
    ).rejects.toThrow();
  });
});
