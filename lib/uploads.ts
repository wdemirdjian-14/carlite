import 'server-only';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';

/**
 * Pièces jointes privées des échanges (notes internes, e-mails envoyés depuis le CRM).
 * Stockées hors des dossiers publics : PRIVATE_DIR, sinon à côté de MEDIA_DIR (dossier persistant).
 */
export const PRIVATE_DIR = path.resolve(
  process.env.PRIVATE_DIR || (process.env.MEDIA_DIR ? path.join(process.env.MEDIA_DIR, '..', 'private') : './private-uploads')
);

const DOC_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf', '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.odt': 'application/vnd.oasis.opendocument.text', '.ods': 'application/vnd.oasis.opendocument.spreadsheet',
  '.csv': 'text/csv', '.txt': 'text/plain', '.zip': 'application/zip',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.heic': 'image/heic', '.gif': 'image/gif',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime',
};
export const ATTACHMENT_ACCEPT = Object.keys(DOC_TYPES).join(',');
export const MIME = DOC_TYPES;

const safeName = (n: string) =>
  path.basename(n, path.extname(n)).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).toLowerCase() +
  '-' + randomBytes(3).toString('hex');

export async function saveAttachments(files: File[], folder = `echanges/${new Date().toISOString().slice(0, 7)}`) {
  const list = files.filter((f: File) => !!f && f.size > 0);
  if (list.reduce((a, f) => a + f.size, 0) > 20 * 1024 * 1024) throw new Error('Pièces jointes trop lourdes (20 Mo au total maximum).');
  for (const f of list) if (!DOC_TYPES[path.extname(f.name).toLowerCase()]) throw new Error(`Format non accepté : ${f.name}`);
  const saved: string[] = [];
  const dir = path.join(PRIVATE_DIR, folder);
  if (list.length) await mkdir(dir, { recursive: true });
  for (const f of list) {
    const name = safeName(f.name) + path.extname(f.name).toLowerCase();
    await writeFile(path.join(dir, name), Buffer.from(await f.arrayBuffer()));
    saved.push(`${folder}/${name}`);
  }
  return saved;
}

export const attachmentLabel = (p: string) => (p.split('/').pop() ?? p).replace(/-[0-9a-f]{6}(\.[a-z0-9]+)$/, '$1');

export function resolveInside(root: string, parts: string[]) {
  const target = path.resolve(root, ...parts);
  return target.startsWith(path.resolve(root) + path.sep) ? target : null;
}

export const privatePath = (p: string) => resolveInside(PRIVATE_DIR, p.split('/'));
