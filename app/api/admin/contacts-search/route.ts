export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdmin } from '@/lib/admin-session';

/** Recherche de contacts CRM (éditeur de devis). Admin uniquement. */
export async function GET(request: Request) {
  if (!(await getAdmin())) return NextResponse.json({ error: 'Non autorisé' }, { status: 403 });
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim();
  if (q.length < 2) return NextResponse.json([]);
  const rows = await prisma.contact.findMany({
    where: { OR: ['email', 'firstName', 'lastName', 'company', 'phone', 'city'].map((k) => ({ [k]: { contains: q, mode: 'insensitive' as const } })) },
    select: { id: true, email: true, firstName: true, lastName: true, company: true, phone: true, address: true, postalCode: true, city: true },
    take: 10,
    orderBy: { updatedAt: 'desc' },
  });
  return NextResponse.json(rows);
}
