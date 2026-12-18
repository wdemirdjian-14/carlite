import { getAdmin } from '@/lib/admin-auth';
import { db } from '@/lib/db';
import { quotePdf } from '@/lib/quotes';
import { getSetting } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/** PDF du devis (aperçu et téléchargement depuis l'admin). */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  if (!(await getAdmin())) return new Response('Non autorisé', { status: 401 });
  const q = await db.quote.findUnique({ where: { id: params.id } });
  if (!q) return new Response('Introuvable', { status: 404 });
  const pdf = await quotePdf(q, await getSetting('quote'));
  const dl = new URL(req.url).searchParams.has('telecharger');
  return new Response(pdf as any, {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `${dl ? 'attachment' : 'inline'}; filename="Devis-${q.number}.pdf"`, 'Cache-Control': 'private, no-store' },
  });
}
