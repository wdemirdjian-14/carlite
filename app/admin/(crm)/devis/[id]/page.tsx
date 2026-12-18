import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Copy, Download, ExternalLink, Eye, Send, XCircle } from "lucide-react";
import { Badge, Card, Notice, PageTitle } from "@/components/crm/ui";
import { DeleteButton } from "@/components/crm/form-parts";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { cleanLines, eur, quotePublicUrl, QUOTE_STATUS } from "@/lib/quotes";
import { deleteQuote, duplicateQuote, saveQuote, sendQuote, setQuoteStatus } from "@/app/admin/actions/quotes";
import { QuoteEditor, type QuoteDraft } from "./quote-editor";
import { SendQuote } from "./send-quote";

export const metadata = { title: "Devis" };

const fmt = (d?: Date | null) => (d ? d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" }) : "");
const ymd = (d: Date) => d.toISOString().slice(0, 10);

export default async function QuotePage({ params, searchParams }: { params: { id: string }; searchParams: { ok?: string; contact?: string; demande?: string } }) {
  const isNew = params.id === "nouveau";
  const q = isNew ? null : await db.quote.findUnique({ where: { id: params.id } });
  if (!isNew && !q) notFound();
  const s = await getSetting("quote");

  let initial: QuoteDraft;
  if (q) {
    initial = {
      contactId: q.contactId, requestId: q.requestId, clientName: q.clientName, clientCompany: q.clientCompany, clientEmail: q.clientEmail, clientPhone: q.clientPhone,
      clientAddress: q.clientAddress, title: q.title, intro: q.intro, conditions: q.conditions, validUntil: q.validUntil ? ymd(q.validUntil) : null, lines: cleanLines(q.lines),
    };
  } else {
    // Pré-remplissage depuis une fiche contact ou une demande du site
    const [c, r] = await Promise.all([
      searchParams.contact ? db.contact.findUnique({ where: { id: searchParams.contact } }) : null,
      searchParams.demande ? db.testDriveRequest.findUnique({ where: { id: searchParams.demande } }) : null,
    ]);
    const contact = c ?? (r?.contactId ? await db.contact.findUnique({ where: { id: r.contactId } }) : null);
    initial = {
      contactId: contact?.id ?? null,
      requestId: r?.id ?? null,
      clientName: [contact?.firstName ?? r?.firstName, contact?.lastName ?? r?.lastName].filter(Boolean).join(" ") || contact?.company || "",
      clientCompany: contact?.company ?? null,
      clientEmail: contact?.email ?? r?.email ?? "",
      clientPhone: contact?.phone ?? r?.phone ?? null,
      clientAddress: contact ? [contact.address, [contact.postalCode, contact.city].filter(Boolean).join(" ")].filter(Boolean).join("\n") || null : null,
      title: r?.vehicleName ?? null,
      intro: r ? "Suite à votre demande, voici notre proposition." : null,
      conditions: s.conditions,
      validUntil: ymd(new Date(Date.now() + s.validityDays * 86400_000)),
      lines: [],
    };
  }
  const st = q ? QUOTE_STATUS[q.status] : null;
  const locked = q?.status === "accepte";

  return (
    <>
      <PageTitle
        title={q ? `Devis ${q.number}` : "Nouveau devis"}
        subtitle={q ? `${q.clientCompany || q.clientName} · ${eur(q.totalHt)} HT · ${eur(q.totalTtc)} TTC` : "Ajoutez les lignes depuis le catalogue ou en saisie libre."}
        action={<div className="flex items-center gap-3">{st && <Badge tone={st.tone}>{st.label}</Badge>}<Link href="/admin/devis" className="text-sm font-semibold text-brand-600">← Devis</Link></div>}
      />
      <Notice ok={searchParams.ok} />
      {locked && <p className="mb-6 rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-800">✓ Devis accepté{q?.acceptedName ? ` par ${q.acceptedName}` : ""} le {fmt(q?.acceptedAt)} : il n’est plus modifiable. Dupliquez-le pour en faire une nouvelle version.</p>}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="min-w-0 lg:col-span-3">
          <QuoteEditor action={saveQuote.bind(null, q?.id ?? null)} initial={initial} locked={locked} isNew={isNew} />
        </div>
        {q && (
          <div className="order-first space-y-6 lg:order-none lg:col-span-2">
            <Card title="Envoyer au client">
              <SendQuote action={sendQuote.bind(null, q.id)} defaultTo={q.sentTo ?? q.clientEmail} defaultSubject={`Votre devis ${q.number} – CARLITE`} sent={!!q.sentAt} />
              <p className="mt-3 text-xs text-ink/50">Enregistrez d’abord vos modifications : c’est la dernière version enregistrée qui part.</p>
            </Card>
            <Card title="Suivi">
              <ol className="space-y-2 text-sm">
                <li>📝 Créé le {fmt(q.createdAt)}{q.createdBy ? ` par ${q.createdBy}` : ""}</li>
                {q.sentAt && <li className="flex items-center gap-2"><Send className="h-4 w-4 text-brand-600" /> Envoyé le {fmt(q.sentAt)} à {q.sentTo}</li>}
                {q.viewedAt && <li className="flex items-center gap-2"><Eye className="h-4 w-4 text-sky-600" /> Consulté en ligne le {fmt(q.viewedAt)}</li>}
                {q.acceptedAt && <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brand-600" /> Accepté le {fmt(q.acceptedAt)}{q.acceptedName ? ` (${q.acceptedName})` : ""}</li>}
                {q.refusedAt && <li className="flex items-center gap-2"><XCircle className="h-4 w-4 text-red-600" /> Refusé le {fmt(q.refusedAt)}{q.refusedReason ? ` : « ${q.refusedReason} »` : ""}</li>}
              </ol>
              <form action={setQuoteStatus.bind(null, q.id)} className="mt-4 flex flex-wrap gap-2">
                {Object.entries(QUOTE_STATUS).filter(([k]) => k !== q.status).map(([k, v]) => (
                  <button key={k} name="status" value={k} className="btn-ghost !px-3 !py-1.5 text-xs text-ink">Marquer « {v.label} »</button>
                ))}
              </form>
              {q.contactId && <p className="mt-4 text-sm"><Link href={`/admin/contacts/${q.contactId}`} className="font-semibold text-brand-600 underline">Voir la fiche contact</Link></p>}
            </Card>
            <Card title="PDF et lien client">
              <div className="flex flex-wrap gap-2">
                <a href={`/admin/devis/${q.id}/pdf?telecharger=1`} className="btn-dark !py-2.5"><Download className="h-4 w-4" /> Télécharger le PDF</a>
                <a href={quotePublicUrl(q)} target="_blank" className="btn-ghost !py-2.5 text-ink"><ExternalLink className="h-4 w-4" /> Page client</a>
              </div>
              <p className="mt-2 break-all text-xs text-ink/50">{quotePublicUrl(q)}</p>
              <iframe src={`/admin/devis/${q.id}/pdf`} title="Aperçu du devis" className="mt-4 h-[28rem] w-full rounded-xl border border-ink/10 bg-white" />
            </Card>
            <div className="flex flex-wrap gap-3">
              <form action={duplicateQuote.bind(null, q.id)}><button className="btn-ghost !py-2.5 text-ink"><Copy className="h-4 w-4" /> Dupliquer</button></form>
              <DeleteButton action={deleteQuote.bind(null, q.id)} confirmText="Supprimer définitivement ce devis ?" />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
