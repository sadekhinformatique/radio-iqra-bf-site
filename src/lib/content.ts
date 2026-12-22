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

export const DailyVerseSchema = z.object({
  enabled: z.boolean(),
  arabic: z.string().max(1000),
  french: z.string().max(2000),
  reference: z.string().max(200),
});

export const SiteContentSchema = z.object({
  contact: ContactSchema,
  community: CommunitySchema.default({ whatsapp: null, telegram: null, facebook: null }),
  dailyVerse: DailyVerseSchema.default({
    enabled: false,
    arabic: '',
    french: '',
    reference: '',
  }),
});

export const AnnouncementSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(3).max(120),
  body: z.string().min(3).max(4000),
  published: z.boolean(),
  createdAt: z.string().min(1),
});

export const AnnouncementsSchema = z.array(AnnouncementSchema);

export type Contact = z.infer<typeof ContactSchema>;
export type Community = z.infer<typeof CommunitySchema>;
export type DailyVerse = z.infer<typeof DailyVerseSchema>;
export type SiteContent = z.infer<typeof SiteContentSchema>;
export type Announcement = z.infer<typeof AnnouncementSchema>;

export const DEFAULT_SITE_CONTENT: SiteContent = {
  contact: { email: null, phone: null },
  community: { whatsapp: null, telegram: null, facebook: null },
  dailyVerse: { enabled: false, arabic: '', french: '', reference: '' },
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

export async function saveDailyVerse(dailyVerse: DailyVerse): Promise<void> {
  const current = await readSiteContent();
  await writeValidated(SITE_FILE, SiteContentSchema, { ...current, dailyVerse });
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

export function createAnnouncement(input: {
  title: string;
  body: string;
  published: boolean;
}): Announcement {
  return {
    id: randomUUID(),
    title: input.title.trim(),
    body: input.body.trim(),
    published: input.published,
    createdAt: new Date().toISOString(),
  };
}
