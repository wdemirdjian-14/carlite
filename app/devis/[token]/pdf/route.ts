import { db } from '@/lib/db';
import { quotePdf } from '@/lib/quotes';
import { getSetting } from '@/lib/settings';

export const dynamic = 'force-dynamic';

/** PDF du devis pour le client (lien secret envoyé par e-mail). */
export async function GET(_req: Request, { params }: { params: { token: string } }) {
  const q = await db.quote.findUnique({ where: { token: params.token } });
  if (!q || q.status === 'brouillon') return new Response('Devis introuvable', { status: 404 });
  const pdf = await quotePdf(q, await getSetting('quote'));
  return new Response(pdf as any, {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="Devis-${q.number}.pdf"`, 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' },
  });
}
