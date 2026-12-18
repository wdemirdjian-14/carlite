import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CheckCircle2, Download, FileText, Phone, XCircle } from 'lucide-react';
import { PageLayout } from '@/components/page-layout';
import { db } from '@/lib/db';
import { cleanLines, computeTotals, eur, frDate, lineTotalHt } from '@/lib/quotes';
import { getSetting } from '@/lib/settings';
import { notifyAdmins } from '@/lib/push';
import { COMPANY_INFO } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Votre devis', robots: { index: false, follow: false } };

/** Page client d'un devis : consultation, PDF, acceptation (« bon pour accord ») ou refus en ligne. */
export default async function PublicQuotePage({ params, searchParams }: { params: { token: string }; searchParams: { ok?: string } }) {
  const token = params.token;
  const q = await db.quote.findUnique({ where: { token } });
  if (!q || q.status === 'brouillon') {
    return (
      <PageLayout>
        <div className="mx-auto max-w-xl px-4 py-20 text-center text-ink">
          <h1 className="font-display text-3xl font-extrabold">Devis introuvable</h1>
          <p className="mt-3 text-ink/65">Ce lien n’est plus valide. Contactez-nous au <a className="font-semibold underline" href={COMPANY_INFO.phoneHref}>{COMPANY_INFO.phone}</a>.</p>
        </div>
      </PageLayout>
    );
  }
  // Première consultation par le client
  if (!q.viewedAt && q.status === 'envoye') await db.quote.update({ where: { id: q.id }, data: { viewedAt: new Date() } }).catch(() => {});
  const s = await getSetting('quote');
  const lines = cleanLines(q.lines);
  const t = computeTotals(lines);
  const expired = q.status === 'envoye' && q.validUntil && q.validUntil.getTime() < Date.now() - 86400_000;

  async function accept(fd: FormData) {
    'use server';
    const name = String(fd.get('name') ?? '').trim().slice(0, 120);
    if (!name || fd.get('agree') !== 'on') redirect(`/devis/${token}?ok=manque`);
    const cur = await db.quote.findUnique({ where: { token } });
    if (!cur || cur.status !== 'envoye') redirect(`/devis/${token}`);
    const now = new Date();
    await db.quote.update({ where: { id: cur.id }, data: { status: 'accepte', acceptedAt: now, acceptedName: name } });
    if (cur.contactId) {
      await db.activity.create({ data: { contactId: cur.contactId, type: 'devis', title: `✅ Devis ${cur.number} accepté en ligne par ${name}`, requestId: cur.requestId } });
      await db.contact.update({ where: { id: cur.contactId }, data: { status: 'gagne', segment: 'client', lastContactAt: now } });
    }
    await notifyAdmins('devis', { title: `✅ Devis ${cur.number} accepté`, body: `${cur.clientCompany || cur.clientName} a accepté le devis (${eur(cur.totalTtc)} TTC). Signataire : ${name}.`, url: `/admin/devis/${cur.id}` }).catch(() => {});
    redirect(`/devis/${token}?ok=accepte`);
  }
  async function refuse(fd: FormData) {
    'use server';
    const reason = String(fd.get('reason') ?? '').trim().slice(0, 1000);
    const cur = await db.quote.findUnique({ where: { token } });
    if (!cur || cur.status !== 'envoye') redirect(`/devis/${token}`);
    await db.quote.update({ where: { id: cur.id }, data: { status: 'refuse', refusedAt: new Date(), refusedReason: reason || null } });
    if (cur.contactId) await db.activity.create({ data: { contactId: cur.contactId, type: 'devis', title: `Devis ${cur.number} refusé en ligne`, content: reason || null, requestId: cur.requestId } });
    await notifyAdmins('devis', { title: `Devis ${cur.number} refusé`, body: `${cur.clientCompany || cur.clientName} a décliné le devis.${reason ? `\nRaison : ${reason}` : ''}`, url: `/admin/devis/${cur.id}` }).catch(() => {});
    redirect(`/devis/${token}?ok=refuse`);
  }

  return (
    <PageLayout>
      <div className="mx-auto max-w-3xl px-4 pt-6 pb-16 text-ink">
        <div className="rounded-[1.75rem] bg-ink p-6 text-white sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand">Devis {q.number}</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{q.title || 'Votre devis CARLITE'}</h1>
          <p className="mt-2 text-white/70">Pour {q.clientCompany || q.clientName} · émis le {frDate(q.sentAt ?? q.createdAt)}{q.validUntil ? ` · valable jusqu’au ${frDate(q.validUntil)}` : ''}</p>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
            <p><span className="block text-sm text-white/60">Total TTC</span><span className="font-display text-4xl font-extrabold text-brand">{eur(t.totalTtc)}</span><span className="block text-sm text-white/60">{eur(t.totalHt)} HT</span></p>
            <a href={`/devis/${token}/pdf`} target="_blank" className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-5 font-semibold text-ink"><Download className="h-5 w-5" /> Télécharger le PDF</a>
          </div>
        </div>

        {searchParams.ok === 'accepte' || q.status === 'accepte' ? (
          <div className="mt-6 flex gap-3 rounded-3xl bg-brand-50 p-5 text-brand-900">
            <CheckCircle2 className="h-7 w-7 shrink-0 text-brand-600" />
            <div><p className="font-display text-xl font-extrabold">Devis accepté, merci !</p><p className="mt-1 text-sm">Accepté le {q.acceptedAt ? frDate(q.acceptedAt) : frDate(new Date())}{q.acceptedName ? ` par ${q.acceptedName}` : ''}. Un conseiller vous contacte pour la suite (acompte, livraison, montage).</p></div>
          </div>
        ) : searchParams.ok === 'refuse' || q.status === 'refuse' ? (
          <div className="mt-6 flex gap-3 rounded-3xl bg-muted p-5">
            <XCircle className="h-7 w-7 shrink-0 text-ink/50" />
            <div><p className="font-display text-xl font-extrabold">Nous avons bien noté votre réponse.</p><p className="mt-1 text-sm text-ink/65">N’hésitez pas à nous recontacter si votre projet évolue : nous pouvons adapter la proposition.</p></div>
          </div>
        ) : null}

        <section className="mt-6 rounded-3xl border border-border bg-card p-5 sm:p-6">
          <h2 className="font-display text-lg font-extrabold flex items-center gap-2"><FileText className="h-5 w-5" /> Détail</h2>
          {q.intro && <p className="mt-2 text-sm text-ink/75 whitespace-pre-line">{q.intro}</p>}
          <ul className="mt-4 divide-y divide-border">
            {lines.map((l, i) => (
              <li key={i} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{l.label}</p>
                  {l.description && <p className="text-sm text-ink/60">{l.description}</p>}
                  <p className="text-xs text-ink/50">{String(l.qty).replace('.', ',')} × {eur(l.unitHt)} HT{l.discountPct ? ` · remise ${String(l.discountPct).replace('.', ',')} %` : ''} · TVA {String(l.vatRate).replace('.', ',')} %</p>
                </div>
                <p className="shrink-0 font-semibold">{eur(lineTotalHt(l))}</p>
              </li>
            ))}
          </ul>
          <div className="mt-4 ml-auto max-w-xs space-y-1 text-sm">
            <div className="flex justify-between"><span>Total HT</span><strong>{eur(t.totalHt)}</strong></div>
            {t.vat.map((v) => <div key={v.rate} className="flex justify-between text-ink/65"><span>TVA {String(v.rate).replace('.', ',')} %</span><span>{eur(v.amount)}</span></div>)}
            <div className="flex justify-between border-t border-border pt-1 text-base font-bold"><span>Total TTC</span><span>{eur(t.totalTtc)}</span></div>
          </div>
          {(q.conditions || s.paymentTerms) && (
            <div className="mt-6 space-y-2 text-xs text-ink/60 whitespace-pre-line">
              {q.conditions && <p>{q.conditions}</p>}
              {s.paymentTerms && <p>Règlement : {s.paymentTerms}</p>}
            </div>
          )}
        </section>

        {q.status === 'envoye' && !searchParams.ok?.match(/^(accepte|refuse)$/) && (
          <section className="mt-6 grid gap-4 sm:grid-cols-[1.4fr_1fr]">
            <form action={accept} className="rounded-3xl border-2 border-brand-500 bg-card p-5">
              <h2 className="font-display text-lg font-extrabold">Bon pour accord</h2>
              {expired && <p className="mt-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">La date de validité est dépassée : nous vous confirmerons les prix et la disponibilité.</p>}
              {searchParams.ok === 'manque' && <p className="mt-2 text-sm text-red-600">Indiquez votre nom et cochez la case pour accepter.</p>}
              <label className="mt-3 block"><span className="label">Nom et prénom du signataire</span><input name="name" required className="field" autoComplete="name" /></label>
              <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" name="agree" required className="mt-1 h-4 w-4 accent-brand-500" /> <span>J’accepte ce devis de <strong>{eur(t.totalTtc)} TTC</strong> et ses conditions.</span></label>
              <button className="mt-4 w-full rounded-full bg-brand px-6 py-3.5 font-bold text-brand-foreground hover:brightness-95">Accepter le devis</button>
            </form>
            <div className="rounded-3xl border border-border bg-card p-5">
              <h2 className="font-display text-lg font-extrabold">Une question ?</h2>
              <a href={COMPANY_INFO.phoneHref} className="mt-2 inline-flex items-center gap-2 font-semibold"><Phone className="h-4 w-4" /> {COMPANY_INFO.phone}</a>
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer text-ink/60 underline">Décliner ce devis</summary>
                <form action={refuse} className="mt-3 space-y-2">
                  <textarea name="reason" rows={3} className="field" placeholder="Raison (facultatif) : budget, délai, autre solution…" />
                  <button className="btn-ghost !py-2 text-ink">Décliner</button>
                </form>
              </details>
            </div>
          </section>
        )}
        <p className="mt-6 text-center text-xs text-ink/45">{s.companyName} · {s.address}{s.siren ? ` · SIREN ${s.siren}` : ''}</p>
      </div>
    </PageLayout>
  );
}
