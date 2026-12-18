export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdmin } from '@/lib/admin-session';
import { normalize, scoreText, tokenize } from '@/lib/search';

/** Recherche dans le catalogue (pièces, véhicules neufs, occasions) pour composer un devis. Admin uniquement. */
export async function GET(request: Request) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 });
  const tokens = tokenize(new URL(request.url).searchParams.get('q') ?? '');
  if (!tokens.length) return NextResponse.json([]);
  const [parts, vehicles, used] = await Promise.all([
    prisma.accessory.findMany({ select: { id: true, name: true, description: true, price: true, purchasePrice: true, category: true, published: true } }),
    prisma.vehicle.findMany({ select: { id: true, name: true, tagline: true, basePrice: true, category: true, montageAvailable: true, montagePrice: true, montageLabel: true } }),
    prisma.usedVehicle.findMany({ where: { available: true }, select: { id: true, name: true, price: true, year: true, mileage: true } }),
  ]);
  type Item = { kind: string; id: string; label: string; description?: string; unitHt: number; costHt?: number; s: number };
  const items: Item[] = [];
  for (const p of parts) {
    const s = scoreText(tokens, [{ text: normalize(p.name), weight: 5 }, { text: normalize(p.category), weight: 2 }, { text: normalize(p.description), weight: 1 }]);
    if (s) items.push({ kind: p.published ? 'Pièce' : 'Pièce (non publiée)', id: p.id, label: p.name, unitHt: p.price, costHt: p.purchasePrice ?? undefined, s });
  }
  for (const v of vehicles) {
    const s = scoreText(tokens, [{ text: normalize(v.name), weight: 5 }, { text: normalize(`${v.category} ${v.tagline ?? ''}`), weight: 2 }]);
    if (s) {
      items.push({ kind: 'Véhicule neuf', id: v.id, label: `${v.name} (livré en kit, non monté)`, description: v.tagline ?? undefined, unitHt: v.basePrice, s: s + 1 });
      if (v.montageAvailable) items.push({ kind: 'Montage', id: `${v.id}-montage`, label: `${v.montageLabel || 'Montage chez un partenaire'} – ${v.name}`, unitHt: v.montagePrice, s });
    }
  }
  for (const u of used) {
    const s = scoreText(tokens, [{ text: normalize(u.name), weight: 5 }]);
    if (s) items.push({ kind: 'Occasion', id: u.id, label: `${u.name} – occasion révisée`, description: `${u.year} · ${u.mileage.toLocaleString('fr-FR')} km`, unitHt: u.price, s });
  }
  return NextResponse.json(items.sort((a, b) => b.s - a.s).slice(0, 15).map(({ s, ...i }) => i));
}
