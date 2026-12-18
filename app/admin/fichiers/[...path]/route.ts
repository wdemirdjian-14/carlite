import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getAdmin } from '@/lib/admin-auth';
import { MIME, privatePath } from '@/lib/uploads';

export const dynamic = 'force-dynamic';

/** Pièces jointes privées des échanges CRM : lisibles uniquement par un administrateur connecté. */
export async function GET(_req: Request, { params }: { params: { path: string[] } }) {
  if (!(await getAdmin())) return new Response('Non autorisé', { status: 401 });
  const file = privatePath((params.path ?? []).map(decodeURIComponent).join('/'));
  if (!file) return new Response('Introuvable', { status: 404 });
  try {
    const data = await readFile(file);
    return new Response(data, {
      headers: {
        'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
        'Content-Disposition': `inline; filename="${path.basename(file)}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch {
    return new Response('Introuvable', { status: 404 });
  }
}
