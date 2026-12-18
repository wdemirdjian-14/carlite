'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { GripVertical, Loader2, Plus, Search, Trash2, UserRound, X, ArrowUp, ArrowDown } from 'lucide-react';

type Line = { label: string; description?: string; ref?: string; qty: number; unitHt: number; discountPct: number; vatRate: number; costHt?: number };
type Client = { contactId?: string | null; clientName: string; clientCompany?: string | null; clientEmail: string; clientPhone?: string | null; clientAddress?: string | null };
export type QuoteDraft = Client & {
  requestId?: string | null;
  title?: string | null;
  intro?: string | null;
  conditions?: string | null;
  validUntil?: string | null;
  lines: Line[];
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const lineHt = (l: Line) => round2((Number(l.qty) || 0) * (Number(l.unitHt) || 0) * (1 - (Number(l.discountPct) || 0) / 100));
const eur = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const EMPTY: Line = { label: '', qty: 1, unitHt: 0, discountPct: 0, vatRate: 20 };

function Save({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn-primary">
      {pending && <Loader2 className="h-4 w-4 animate-spin" />} {label}
    </button>
  );
}

/** Éditeur de devis : client, lignes (catalogue ou libres), remises, TVA, totaux et marge en direct. */
export function QuoteEditor({ action, initial, locked, isNew }: { action: (fd: FormData) => Promise<void>; initial: QuoteDraft; locked?: boolean; isNew?: boolean }) {
  const [client, setClient] = useState<Client>(initial);
  const [lines, setLines] = useState<Line[]>(initial.lines.length ? initial.lines : [{ ...EMPTY }]);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [cq, setCq] = useState('');
  const [contacts, setContacts] = useState<any[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);

  // Recherche catalogue (pièces, véhicules, occasions)
  useEffect(() => {
    if (q.trim().length < 2) return setResults([]);
    const t = setTimeout(async () => {
      const r = await fetch(`/api/admin/quote-catalog?q=${encodeURIComponent(q)}`);
      if (r.ok) setResults(await r.json());
    }, 200);
    return () => clearTimeout(t);
  }, [q]);
  // Recherche de contacts
  useEffect(() => {
    if (cq.trim().length < 2) return setContacts([]);
    const t = setTimeout(async () => {
      const r = await fetch(`/api/admin/contacts-search?q=${encodeURIComponent(cq)}`);
      if (r.ok) setContacts(await r.json());
    }, 200);
    return () => clearTimeout(t);
  }, [cq]);

  const totals = useMemo(() => {
    const ht = round2(lines.reduce((a, l) => a + lineHt(l), 0));
    const byRate = new Map<number, number>();
    lines.forEach((l) => byRate.set(Number(l.vatRate), (byRate.get(Number(l.vatRate)) ?? 0) + lineHt(l)));
    const vat = [...byRate].filter(([, b]) => b).map(([rate, base]) => ({ rate, amount: round2((base * rate) / 100) }));
    const tva = round2(vat.reduce((a, v) => a + v.amount, 0));
    const costed = lines.filter((l) => l.costHt);
    const cost = round2(costed.reduce((a, l) => a + (Number(l.costHt) || 0) * (Number(l.qty) || 0), 0));
    const htCosted = round2(costed.reduce((a, l) => a + lineHt(l), 0));
    return { ht, tva, ttc: round2(ht + tva), vat, margin: costed.length ? round2(htCosted - cost) : null, marginPct: costed.length && htCosted ? Math.round(((htCosted - cost) / htCosted) * 100) : null };
  }, [lines]);

  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const move = (i: number, d: -1 | 1) =>
    setLines((ls) => {
      const n = [...ls];
      const j = i + d;
      if (j < 0 || j >= n.length) return ls;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const addFromCatalog = (it: any) => {
    setLines((ls) => [...ls.filter((l) => l.label || l.unitHt), { label: it.label, description: it.description, ref: it.id, qty: 1, unitHt: it.unitHt || 0, discountPct: 0, vatRate: 20, costHt: it.costHt }]);
    setQ('');
    setResults([]);
    searchRef.current?.focus();
  };
  const pickContact = (c: any) => {
    setClient({
      contactId: c.id,
      clientName: [c.firstName, c.lastName].filter(Boolean).join(' ') || c.company || c.email,
      clientCompany: c.company,
      clientEmail: c.email,
      clientPhone: c.phone,
      clientAddress: [c.address, [c.postalCode, c.city].filter(Boolean).join(' ')].filter(Boolean).join('\n') || null,
    });
    setCq('');
    setContacts([]);
  };

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      <input type="hidden" name="contactId" value={client.contactId ?? ''} />
      <input type="hidden" name="requestId" value={initial.requestId ?? ''} />
      <fieldset disabled={locked} className="space-y-6">
        {/* Client */}
        <section className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold">Client</h2>
            {client.contactId && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                <UserRound className="h-3.5 w-3.5" /> Fiche contact liée
                {!locked && (
                  <button type="button" onClick={() => setClient({ ...client, contactId: null })} aria-label="Délier" className="ml-1">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </span>
            )}
          </div>
          {!locked && (
            <div className="relative mb-4">
              <label className="flex items-center gap-2 rounded-xl border border-ink/15 bg-sand px-3">
                <Search className="h-4 w-4 text-ink/40" />
                <input value={cq} onChange={(e) => setCq(e.target.value)} placeholder="Chercher un contact existant (nom, société, e-mail, téléphone)…" className="w-full bg-transparent py-2.5 text-sm outline-none" />
              </label>
              {contacts.length > 0 && (
                <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-ink/10 bg-white shadow-xl">
                  {contacts.map((c) => (
                    <li key={c.id}>
                      <button type="button" onClick={() => pickContact(c)} className="block w-full px-3 py-2 text-left text-sm hover:bg-sand">
                        <span className="font-semibold">{c.company || [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email}</span>
                        <span className="block text-xs text-ink/50">{c.email}{c.city ? ` · ${c.city}` : ''}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="label">Nom du client *</span><input name="clientName" required value={client.clientName} onChange={(e) => setClient({ ...client, clientName: e.target.value })} className="field" /></label>
            <label className="block"><span className="label">Société</span><input name="clientCompany" value={client.clientCompany ?? ''} onChange={(e) => setClient({ ...client, clientCompany: e.target.value })} className="field" /></label>
            <label className="block"><span className="label">E-mail *</span><input name="clientEmail" type="email" required value={client.clientEmail} onChange={(e) => setClient({ ...client, clientEmail: e.target.value })} className="field" /></label>
            <label className="block"><span className="label">Téléphone</span><input name="clientPhone" value={client.clientPhone ?? ''} onChange={(e) => setClient({ ...client, clientPhone: e.target.value })} className="field" /></label>
            <label className="block sm:col-span-2"><span className="label">Adresse</span><textarea name="clientAddress" rows={2} value={client.clientAddress ?? ''} onChange={(e) => setClient({ ...client, clientAddress: e.target.value })} className="field" /></label>
          </div>
          {!client.contactId && <p className="mt-3 text-xs text-ink/50">À l’enregistrement, une fiche contact est créée (ou retrouvée par l’e-mail) pour suivre ce devis dans le CRM.</p>}
        </section>

        {/* Objet */}
        <section className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-6">
          <h2 className="mb-4 text-base font-bold">Objet du devis</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block sm:col-span-2"><span className="label">Objet</span><input name="title" defaultValue={initial.title ?? ''} placeholder="Golfette EG202EH avec benne et montage" className="field" /></label>
            <label className="block"><span className="label">Valable jusqu’au</span><input name="validUntil" type="date" defaultValue={initial.validUntil ?? ''} className="field" /></label>
            <label className="block sm:col-span-3"><span className="label">Introduction (facultatif)</span><textarea name="intro" rows={2} defaultValue={initial.intro ?? ''} placeholder="Suite à notre échange téléphonique, voici notre proposition." className="field" /></label>
          </div>
        </section>

        {/* Lignes */}
        <section className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-6">
          <h2 className="mb-4 text-base font-bold">Lignes du devis</h2>
          {!locked && (
            <div className="relative mb-4">
              <label className="flex items-center gap-2 rounded-xl border-2 border-brand-500/40 bg-brand-50 px-3">
                <Search className="h-4 w-4 text-brand-700" />
                <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ajouter depuis le catalogue : pièce, véhicule, occasion, montage…" className="w-full bg-transparent py-3 text-sm outline-none" />
              </label>
              {results.length > 0 && (
                <ul className="absolute z-20 mt-1 max-h-80 w-full overflow-y-auto rounded-xl border border-ink/10 bg-white shadow-xl">
                  {results.map((it) => (
                    <li key={it.kind + it.id}>
                      <button type="button" onClick={() => addFromCatalog(it)} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-sand">
                        <span className="w-28 shrink-0 text-[11px] font-semibold uppercase text-ink/45">{it.kind}</span>
                        <span className="min-w-0 flex-1 truncate font-medium">{it.label}</span>
                        <span className="shrink-0 text-xs font-semibold">{it.unitHt > 0 ? `${eur(it.unitHt)} HT` : 'sur devis'}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="space-y-3">
            {lines.map((l, i) => (
              <div key={i} className="rounded-xl border border-ink/10 p-3">
                <div className="flex items-start gap-2">
                  <GripVertical className="mt-3 h-4 w-4 shrink-0 text-ink/25" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <input value={l.label} onChange={(e) => set(i, { label: e.target.value })} placeholder="Désignation" className="field !py-2 font-semibold" />
                    <input value={l.description ?? ''} onChange={(e) => set(i, { description: e.target.value })} placeholder="Précision (facultatif)" className="field !py-1.5 text-sm" />
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      <label className="block"><span className="label !text-[10px]">Quantité</span><input type="number" step="any" min={0} value={l.qty} onChange={(e) => set(i, { qty: Number(e.target.value) })} className="field !py-2" /></label>
                      <label className="block"><span className="label !text-[10px]">PU HT (€)</span><input type="number" step="0.01" min={0} value={l.unitHt} onChange={(e) => set(i, { unitHt: Number(e.target.value) })} className="field !py-2" /></label>
                      <label className="block"><span className="label !text-[10px]">Remise %</span><input type="number" step="any" min={0} max={100} value={l.discountPct} onChange={(e) => set(i, { discountPct: Number(e.target.value) })} className="field !py-2" /></label>
                      <label className="block"><span className="label !text-[10px]">TVA</span>
                        <select value={l.vatRate} onChange={(e) => set(i, { vatRate: Number(e.target.value) })} className="field !py-2">
                          {[20, 10, 5.5, 0].map((r) => <option key={r} value={r}>{String(r).replace('.', ',')} %</option>)}
                        </select>
                      </label>
                      <div className="col-span-2 sm:col-span-1 flex flex-col justify-end text-right">
                        <span className="label !text-[10px]">Total HT</span>
                        <span className="py-2 font-bold">{eur(lineHt(l))}</span>
                      </div>
                    </div>
                    {l.costHt ? <p className="text-[11px] text-ink/45">Prix d’achat (privé) : {eur(l.costHt)} HT / unité</p> : null}
                  </div>
                  {!locked && (
                    <div className="flex flex-col gap-1">
                      <button type="button" onClick={() => move(i, -1)} className="grid h-7 w-7 place-items-center rounded-full hover:bg-sand" aria-label="Monter"><ArrowUp className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => move(i, 1)} className="grid h-7 w-7 place-items-center rounded-full hover:bg-sand" aria-label="Descendre"><ArrowDown className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, j) => j !== i) : [{ ...EMPTY }]))} className="grid h-7 w-7 place-items-center rounded-full text-red-600 hover:bg-red-50" aria-label="Supprimer la ligne"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          {!locked && (
            <button type="button" onClick={() => setLines((ls) => [...ls, { ...EMPTY }])} className="btn-ghost mt-3 !py-2 text-ink">
              <Plus className="h-4 w-4" /> Ligne libre
            </button>
          )}

          <div className="mt-6 ml-auto max-w-sm space-y-1.5 text-sm">
            <div className="flex justify-between"><span>Total HT</span><strong>{eur(totals.ht)}</strong></div>
            {totals.vat.map((v) => <div key={v.rate} className="flex justify-between text-ink/70"><span>TVA {String(v.rate).replace('.', ',')} %</span><span>{eur(v.amount)}</span></div>)}
            <div className="flex justify-between rounded-xl bg-ink px-3 py-2 text-base font-bold text-white"><span>Total TTC</span><span className="text-brand">{eur(totals.ttc)}</span></div>
            {totals.margin !== null && (
              <p className="pt-1 text-right text-xs text-ink/55">Marge estimée (lignes avec prix d’achat) : <strong className={totals.margin < 0 ? 'text-red-600' : 'text-brand-700'}>{eur(totals.margin)}{totals.marginPct !== null ? ` · ${totals.marginPct} %` : ''}</strong> — privé, non visible du client</p>
            )}
          </div>
        </section>

        {/* Conditions */}
        <section className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-6">
          <h2 className="mb-4 text-base font-bold">Conditions</h2>
          <textarea name="conditions" rows={4} defaultValue={initial.conditions ?? ''} className="field" />
          <p className="mt-2 text-xs text-ink/50">Le règlement, les coordonnées bancaires et les mentions de l’entreprise viennent des <a href="/admin/devis/reglages" className="underline">réglages des devis</a>.</p>
        </section>
      </fieldset>
      {!locked && <Save label={isNew ? 'Créer le devis' : 'Enregistrer le devis'} />}
    </form>
  );
}
