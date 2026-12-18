import Link from "next/link";
import { Settings } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { Badge, Card, Empty, NewButton, Notice, PageTitle } from "@/components/crm/ui";
import { db } from "@/lib/db";
import { eur, QUOTE_STATUS } from "@/lib/quotes";

export const metadata = { title: "Devis" };

export default async function QuotesPage({ searchParams }: { searchParams: { ok?: string; q?: string; statut?: string } }) {
  const term = searchParams.q?.trim();
  const statut = QUOTE_STATUS[searchParams.statut ?? ""] ? searchParams.statut : undefined;
  const where: Prisma.QuoteWhereInput = {
    ...(statut ? { status: statut } : {}),
    ...(term ? { OR: ["number", "clientName", "clientCompany", "clientEmail", "title"].map((k) => ({ [k]: { contains: term, mode: "insensitive" as const } })) } : {}),
  };
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const [quotes, counts, pending, wonMonth] = await Promise.all([
    db.quote.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 }),
    db.quote.groupBy({ by: ["status"], _count: true }),
    db.quote.aggregate({ where: { status: "envoye" }, _sum: { totalHt: true }, _count: true }),
    db.quote.aggregate({ where: { status: "accepte", acceptedAt: { gte: monthStart } }, _sum: { totalHt: true }, _count: true }),
  ]);
  const n = (k: string) => counts.find((c) => c.status === k)?._count ?? 0;
  const fmt = (d?: Date | null) => (d ? d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "—");
  const tab = (k?: string) => `/admin/devis?${new URLSearchParams({ ...(k ? { statut: k } : {}), ...(term ? { q: term } : {}) })}`;
  return (
    <>
      <PageTitle
        title="Devis"
        subtitle="Créez, envoyez et suivez vos devis : PDF, lien d’acceptation en ligne, historique dans le CRM."
        action={<div className="flex gap-2"><Link href="/admin/devis/reglages" className="btn-ghost !px-3 !py-2.5 text-ink" title="Réglages des devis" aria-label="Réglages des devis"><Settings className="h-4 w-4" /></Link><NewButton href="/admin/devis/nouveau" label="Nouveau devis" /></div>}
      />
      <Notice ok={searchParams.ok} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["En attente de réponse", `${pending._count} · ${eur(pending._sum.totalHt ?? 0)} HT`],
          ["Acceptés ce mois-ci", `${wonMonth._count} · ${eur(wonMonth._sum.totalHt ?? 0)} HT`],
          ["Brouillons", String(n("brouillon"))],
          ["Taux d’acceptation", n("accepte") + n("refuse") ? `${Math.round((n("accepte") / (n("accepte") + n("refuse"))) * 100)} %` : "—"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-ink/10 bg-white p-4"><p className="text-xs text-ink/55">{k}</p><p className="mt-1 font-display text-lg font-extrabold">{v}</p></div>
        ))}
      </div>
      <Card>
        <form className="mb-4 flex gap-2">
          {statut && <input type="hidden" name="statut" value={statut} />}
          <input name="q" defaultValue={term} placeholder="N°, client, société, e-mail, objet…" className="field flex-1 !py-2.5" />
          <button className="btn-dark !py-2.5">Chercher</button>
        </form>
        <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 text-sm">
          <Link href={tab()} className={`shrink-0 rounded-full px-3 py-1.5 font-medium ring-1 ${!statut ? "bg-ink text-white ring-ink" : "bg-white ring-ink/10"}`}>Tous <span className="opacity-60">{counts.reduce((a, c) => a + c._count, 0)}</span></Link>
          {Object.entries(QUOTE_STATUS).map(([k, v]) => (
            <Link key={k} href={tab(k)} className={`shrink-0 rounded-full px-3 py-1.5 font-medium ring-1 ${statut === k ? "bg-ink text-white ring-ink" : "bg-white ring-ink/10"}`}>{v.label} <span className="opacity-60">{n(k)}</span></Link>
          ))}
        </div>
        {quotes.length ? (
          <div className="-mx-4 overflow-x-auto sm:mx-0">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-ink/55"><tr><th className="p-2">N°</th><th className="p-2">Client</th><th className="hidden p-2 md:table-cell">Objet</th><th className="p-2 text-right">Total HT</th><th className="p-2">Statut</th><th className="hidden p-2 sm:table-cell">Date</th></tr></thead>
              <tbody className="divide-y divide-ink/5">
                {quotes.map((q) => (
                  <tr key={q.id} className="hover:bg-sand/60">
                    <td className="p-2 font-semibold"><Link href={`/admin/devis/${q.id}`} className="hover:text-brand-600">{q.number}</Link></td>
                    <td className="max-w-[40vw] p-2"><Link href={`/admin/devis/${q.id}`} className="block truncate">{q.clientCompany || q.clientName}</Link><span className="block truncate text-xs text-ink/50">{q.clientEmail}</span></td>
                    <td className="hidden max-w-xs truncate p-2 text-ink/70 md:table-cell">{q.title ?? "—"}</td>
                    <td className="p-2 text-right font-semibold whitespace-nowrap">{eur(q.totalHt)}</td>
                    <td className="p-2"><Badge tone={QUOTE_STATUS[q.status]?.tone}>{QUOTE_STATUS[q.status]?.label ?? q.status}</Badge>{q.viewedAt && q.status === "envoye" && <span className="ml-1 text-xs text-sky-700">vu</span>}</td>
                    <td className="hidden p-2 text-xs text-ink/55 sm:table-cell whitespace-nowrap">{fmt(q.sentAt ?? q.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>{term || statut ? "Aucun devis ne correspond." : "Aucun devis pour l’instant. Créez-en un depuis ce bouton, une fiche contact ou une demande client."}</Empty>
        )}
      </Card>
    </>
  );
}
