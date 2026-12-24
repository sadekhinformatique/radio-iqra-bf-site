import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';

/** Contenu éditable depuis le panneau d'administration (stocké hors du dépôt en production). */

export const ContactSchema = z.object({
  email: z.email().nullable(),
  phone: z.string().min(3).max(40).nullable(),
});

export const CommunitySchema = z.object({
  whatsapp: z.url().nullable(),
  telegram: z.url().nullable(),
  facebook: z.url().nullable(),
});

export const SiteContentSchema = z.object({
  contact: ContactSchema,
  community: CommunitySchema.default({ whatsapp: null, telegram: null, facebook: null }),
});

export const AttachmentSchema = z.object({
  name: z.string().min(1).max(160),
  file: z.string().min(1).max(200),
  size: z.number().int().nonnegative(),
});

export const AnnouncementSchema = z.object({
  id: z.string().min(1),
  /** Adresse publique : /actualites/<slug>/ — calculée si absente. */
  slug: z.string().max(120).default(''),
  title: z.string().min(3).max(120),
  /** Chapô affiché sur les cartes et au-dessus du texte. */
  excerpt: z.string().max(400).default(''),
  category: z.string().max(60).default(''),
  /** Image de couverture (WebP 1600 px) et vignette (480 px), servies par /media/. */
  cover: z.string().max(200).nullable().default(null),
  thumb: z.string().max(200).nullable().default(null),
  body: z.string().min(1).max(20000),
  /** « text » pour les anciennes annonces, « html » pour l'éditeur riche. */
  format: z.enum(['text', 'html']).default('text'),
  attachments: z.array(AttachmentSchema).max(3).default([]),
  published: z.boolean(),
  createdAt: z.string().min(1),
});

export const AnnouncementsSchema = z.array(AnnouncementSchema);

export type Contact = z.infer<typeof ContactSchema>;
export type Community = z.infer<typeof CommunitySchema>;
export type SiteContent = z.infer<typeof SiteContentSchema>;
export type Announcement = z.infer<typeof AnnouncementSchema>;
export type Attachment = z.infer<typeof AttachmentSchema>;

export const DEFAULT_SITE_CONTENT: SiteContent = {
  contact: { email: null, phone: null },
  community: { whatsapp: null, telegram: null, facebook: null },
};

export const ProgramsSchema = z.record(z.string(), z.string().max(2000));
export type Programs = z.infer<typeof ProgramsSchema>;

const SITE_FILE = 'site.json';
const ANNOUNCEMENTS_FILE = 'announcements.json';
const PROGRAMS_FILE = 'programs.json';

export function getDataDir(): string {
  return process.env.DATA_DIR ?? path.join(process.cwd(), 'data');
}

async function readValidated<T>(fileName: string, schema: z.ZodType<T>, fallback: T): Promise<T> {
  try {
    const raw = await readFile(path.join(getDataDir(), fileName), 'utf8');
    const parsed: unknown = JSON.parse(raw);
    const result = schema.safeParse(parsed);
    if (result.success) return result.data;
    console.error(`Contenu invalide dans ${fileName} : schéma non respecté.`);
  } catch {
    // Fichier absent au premier démarrage : valeurs par défaut, sans invention.
  }
  return fallback;
}

async function writeValidated<T>(fileName: string, schema: z.ZodType<T>, value: T): Promise<void> {
  const validated = schema.parse(value);
  const directory = getDataDir();
  await mkdir(directory, { recursive: true });
  const target = path.join(directory, fileName);
  const temp = `${target}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temp, `${JSON.stringify(validated, null, 2)}\n`, 'utf8');
  try {
    await rename(temp, target);
  } catch {
    // Windows ne remplace pas toujours un fichier existant par rename.
    await unlink(target).catch(() => undefined);
    await rename(temp, target);
  }
}

export async function readSiteContent(): Promise<SiteContent> {
  return readValidated(SITE_FILE, SiteContentSchema, DEFAULT_SITE_CONTENT);
}

export async function saveSiteContent(content: SiteContent): Promise<void> {
  await writeValidated(SITE_FILE, SiteContentSchema, content);
}

export async function saveContact(contact: Contact): Promise<void> {
  const current = await readSiteContent();
  await writeValidated(SITE_FILE, SiteContentSchema, { ...current, contact });
}

export async function readAnnouncements(): Promise<Announcement[]> {
  const list = await readValidated<Announcement[]>(ANNOUNCEMENTS_FILE, AnnouncementsSchema, []);
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function readPublishedAnnouncements(): Promise<Announcement[]> {
  return (await readAnnouncements()).filter((announcement) => announcement.published);
}

export async function saveAnnouncements(list: Announcement[]): Promise<void> {
  await writeValidated(ANNOUNCEMENTS_FILE, AnnouncementsSchema, list);
}

export async function readPrograms(): Promise<Programs> {
  return readValidated(PROGRAMS_FILE, ProgramsSchema, {});
}

export async function savePrograms(programs: Programs): Promise<void> {
  await writeValidated(PROGRAMS_FILE, ProgramsSchema, programs);
}

/** Adresse lisible tirée du titre : « Session de Coran ! » → « session-de-coran ». */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Adresse publique d'une annonce, même pour les annonces enregistrées avant les slugs. */
export function announcementSlug(announcement: Announcement): string {
  return announcement.slug || slugify(announcement.title) || announcement.id;
}

/** Slug unique : ajoute -2, -3… si un autre élément utilise déjà la même adresse. */
export function uniqueSlug(base: string, taken: string[]): string {
  const root = base || 'annonce';
  if (!taken.includes(root)) return root;
  let index = 2;
  while (taken.includes(`${root}-${index}`)) index += 1;
  return `${root}-${index}`;
}

export function createAnnouncement(input: {
  title: string;
  body: string;
  published: boolean;
  excerpt?: string;
  category?: string;
  slug?: string;
  cover?: string | null;
  thumb?: string | null;
  format?: 'text' | 'html';
  attachments?: Announcement['attachments'];
}): Announcement {
  return {
    id: randomUUID(),
    slug: input.slug ?? slugify(input.title),
    title: input.title.trim(),
    excerpt: input.excerpt?.trim() ?? '',
    category: input.category?.trim() ?? '',
    cover: input.cover ?? null,
    thumb: input.thumb ?? null,
    body: input.body.trim(),
    format: input.format ?? 'text',
    attachments: input.attachments ?? [],
    published: input.published,
    createdAt: new Date().toISOString(),
  };
}
