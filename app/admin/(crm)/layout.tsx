import { requireAdmin } from '@/lib/admin-auth';
import { CrmNav } from '@/components/crm/crm-nav';

export const dynamic = 'force-dynamic';

/** Back-office CRM : contacts, listes, campagnes e-mail, e-mails unitaires, devis, réglages d'envoi. */
export default async function CrmLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="max-w-[1200px] mx-auto px-4 py-6 sm:py-8 text-ink">
      <CrmNav />
      {children}
    </div>
  );
}
