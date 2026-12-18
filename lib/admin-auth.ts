import 'server-only';
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';

/** Administrateur connecté (session NextAuth) ou null. */
export async function getAdmin() {
  const session = await getServerSession(authOptions);
  const u = session?.user as any;
  if (!u || u.role !== 'admin') return null;
  return { id: (u.id as string) ?? '', email: (u.email as string) ?? '', name: (u.name as string) || (u.email as string)?.split('@')[0] || 'Admin' };
}

/** À appeler en tête de chaque page et action serveur d'administration. */
export async function requireAdmin() {
  const user = await getAdmin();
  if (!user) redirect('/login');
  return user;
}
