'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, Users, ListChecks, Send, Mail, FileText, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/admin/contacts', label: 'Contacts', Icon: Users },
  { href: '/admin/listes', label: 'Listes', Icon: ListChecks },
  { href: '/admin/campagnes', label: 'Campagnes', Icon: Send },
  { href: '/admin/emails', label: 'E-mail unique', Icon: Mail },
  { href: '/admin/devis', label: 'Devis', Icon: FileText },
  { href: '/admin/envoi', label: 'Réglages d’envoi', Icon: Settings },
];

export function CrmNav() {
  const path = usePathname();
  return (
    <nav className="mb-6 flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4" aria-label="Back-office CRM">
      <Link href="/admin" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-sand" aria-label="Tableau de bord">
        <ArrowLeft className="h-5 w-5" />
      </Link>
      {TABS.map(({ href, label, Icon }) => {
        const on = path === href || path?.startsWith(href + '/');
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              'inline-flex shrink-0 items-center gap-2 h-10 px-4 rounded-full text-sm font-semibold border transition',
              on ? 'bg-ink text-white border-ink' : 'bg-white border-ink/10 hover:border-ink/30'
            )}
          >
            <Icon className="h-4 w-4" /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
