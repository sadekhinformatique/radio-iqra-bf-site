import { appendFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { getDataDir } from './content';

/** Journal d'audit minimal des actions d'administration (fichier JSONL sur le volume). */

export interface AuditEntry {
  at: string;
  actor: string;
  action: string;
  detail?: string;
  ip?: string;
}

const AUDIT_FILE = 'audit.log';

export async function appendAudit(entry: Omit<AuditEntry, 'at'>): Promise<void> {
  try {
    const directory = getDataDir();
    await mkdir(directory, { recursive: true });
    const line = JSON.stringify({ at: new Date().toISOString(), ...entry });
    await appendFile(path.join(directory, AUDIT_FILE), `${line}\n`, 'utf8');
  } catch {
    // Le journal ne doit jamais bloquer une action métier.
  }
}

export async function readAudit(limit = 20): Promise<AuditEntry[]> {
  try {
    const raw = await readFile(path.join(getDataDir(), AUDIT_FILE), 'utf8');
    return raw
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .slice(-limit)
      .reverse()
      .map((line) => {
        try {
          return JSON.parse(line) as AuditEntry;
        } catch {
          return null;
        }
      })
      .filter((entry): entry is AuditEntry => entry !== null);
  } catch {
    return [];
  }
}
