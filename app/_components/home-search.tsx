'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, CornerDownLeft, Search, X } from 'lucide-react';
import { ProductImage } from '@/components/site/product-image';
import { LeadModal } from '@/components/lead-modal';
import { normalize, scoreText, tokenize } from '@/lib/search';
import { effectivePrice, isPriceOnRequest, partBrand, partCategory, partType, partVoltages } from '@/lib/parts';
import { formatEuro } from '@/lib/pricing';
import { cn } from '@/lib/utils';

type Facet = 'type' | 'volt' | 'marque';
const EMPTY = { type: [] as string[], volt: [] as string[], marque: [] as string[] };
const PAGE = 12;

/** Met en évidence, dans un nom, les lettres tapées. */
function Mark({ text, q }: { text: string; q: string }) {
  const n = q.trim();
  const i = n ? text.toLowerCase().indexOf(n.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<b className="rounded bg-brand/60 font-bold">{text.slice(i, i + n.length)}</b>{text.slice(i + n.length)}</>;
}

/**
 * Moteur de recherche de l'accueil : saisie, suggestions juste dessous, puis filtres et pièces
 * qui se réorganisent en direct. Tout est calculé dans le navigateur (catalogue déjà chargé).
 */
export function HomeSearch({ parts }: { parts: any[] }) {
  const router = useRouter();
  const still = useReducedMotion();
  const [q, setQ] = useState('');
  const [f, setF] = useState(EMPTY);
  const [priced, setPriced] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [cursor, setCursor] = useState(-1);
  const [focus, setFocus] = useState(false);
  const [ask, setAsk] = useState(false);
  const [allBrands, setAllBrands] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const index = useMemo(
    () =>
      parts.map((p) => {
        const type = partType(p), brand = partBrand(p), price = effectivePrice(p);
        return { p, type, brand, volts: partVoltages(p).map(String), price, onRequest: isPriceOnRequest(price), name: normalize(p.name), meta: normalize(`${partCategory(p)} ${type} ${brand ?? ''}`), desc: normalize(p.description) };
      }),
    [parts]
  );
  type Row = (typeof index)[number];

  const tokens = useMemo(() => tokenize(q), [q]);
  const scored = useMemo(
    () =>
      index
        .map((x) => ({ x, s: scoreText(tokens, [{ text: x.name, weight: 5 }, { text: x.meta, weight: 3 }, { text: x.desc, weight: 1 }]) }))
        .filter((r) => r.s > 0)
        .sort((a, b) => b.s - a.s || Number(!!b.x.p.promo) - Number(!!a.x.p.promo) || Number(a.x.onRequest) - Number(b.x.onRequest)),
    [index, tokens]
  );
  const values: Record<Facet, (x: Row) => string[]> = { type: (x) => [x.type], volt: (x) => x.volts, marque: (x) => (x.brand ? [x.brand] : []) };
  const pass = (x: Row, except?: Facet) =>
    (!priced || !x.onRequest) && (Object.keys(values) as Facet[]).every((k) => k === except || !f[k].length || values[k](x).some((v) => f[k].includes(v)));
  const results = scored.filter(({ x }) => pass(x)).map(({ x }) => x);
  const options = (k: Facet) => {
    const n = new Map<string, number>();
    scored.forEach(({ x }) => pass(x, k) && values[k](x).forEach((v) => n.set(v, (n.get(v) ?? 0) + 1)));
    f[k].forEach((v) => n.has(v) || n.set(v, 0));
    return [...n].sort((a, b) => (k === 'volt' ? Number(a[0]) - Number(b[0]) : b[1] - a[1]));
  };
  const toggle = (k: Facet, v: string) => setF((p) => ({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] }));
  const active = f.type.length + f.volt.length + f.marque.length + (priced ? 1 : 0);
  useEffect(() => { setShown(PAGE); setCursor(-1); }, [q, f, priced]);

  // Suggestions : pièces dont le nom correspond ; sans saisie, les recherches qui donnent vraiment des résultats
  const suggestions = tokens.length ? scored.slice(0, 5).map((r) => r.x) : [];
  const ideas = useMemo(() => {
    const has = (t: string) => index.some((x) => scoreText(tokenize(t), [{ text: x.name, weight: 1 }, { text: x.meta, weight: 1 }]) > 0);
    return ['chargeur 48 V', 'batterie lithium', 'rampe LED', 'phare de travail', 'convertisseur DC/DC', 'afficheur', 'câble de recharge', 'Curtis', 'Techni-Power'].filter(has).slice(0, 7);
  }, [index]);
  const open = focus && suggestions.length > 0;

  const fullUrl = () => {
    const sp = new URLSearchParams();
    if (q.trim()) sp.set('q', q.trim());
    (['type', 'volt', 'marque'] as Facet[]).forEach((k) => f[k].length && sp.set(k, f[k].join(',')));
    const s = sp.toString();
    return `/accessoires${s ? `?${s}` : ''}`;
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' && suggestions.length) { e.preventDefault(); setCursor((c) => (c + 1) % suggestions.length); }
    else if (e.key === 'ArrowUp' && suggestions.length) { e.preventDefault(); setCursor((c) => (c <= 0 ? suggestions.length - 1 : c - 1)); }
    else if (e.key === 'Escape') input.current?.blur();
    else if (e.key === 'Enter') { e.preventDefault(); if (cursor >= 0) router.push(`/accessoires/${suggestions[cursor].p.slug}`); else { input.current?.blur(); document.getElementById('home-results')?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); } }
  };

  const chip = (on: boolean) => cn('shrink-0 min-h-11 px-3.5 rounded-full text-sm font-semibold inline-flex items-center gap-1.5 transition-colors', on ? 'bg-brand text-brand-foreground' : 'bg-white/[0.08] text-white/85 hover:bg-white/[0.16]');

  return (
    <section id="recherche" className="relative bg-[#070b14] text-white scroll-mt-0" aria-label="Rechercher une pièce détachée">
      <div className="pointer-events-none absolute inset-x-0 -top-40 h-80 bg-[radial-gradient(ellipse_at_center,rgba(184,242,39,.28),transparent_65%)]" aria-hidden />
      <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6 pt-24 pb-20 sm:pb-28">
        <h2 className="font-display text-center font-extrabold tracking-[-0.03em] [word-spacing:0.05em] leading-[0.92] text-[clamp(2.5rem,10vw,4.6rem)]">Trouvez votre pièce.</h2>

        {/* Saisie + suggestions */}
        <div className="relative z-20 mx-auto mt-8 max-w-3xl">
          <div className={cn('flex items-center gap-3 h-16 sm:h-20 pl-5 sm:pl-7 pr-2 sm:pr-3 bg-white text-ink transition-[border-radius,box-shadow] duration-200 shadow-[0_0_0_4px_rgba(184,242,39,.35),0_30px_90px_-20px_rgba(184,242,39,.45)]', open ? 'rounded-t-[1.9rem] sm:rounded-t-[2.4rem]' : 'rounded-[2.4rem]')}>
            <Search className="h-6 w-6 shrink-0 text-ink/45" />
            <input
              id="home-search"
              ref={input}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onFocus={() => setFocus(true)}
              onBlur={() => setTimeout(() => setFocus(false), 150)}
              onKeyDown={onKey}
              placeholder="Chargeur, phare, batterie, marque…"
              className="flex-1 min-w-0 bg-transparent text-lg sm:text-2xl font-semibold outline-none placeholder:text-ink/45 placeholder:font-medium"
              autoComplete="off"
              enterKeyHint="search"
              role="combobox"
              aria-expanded={open}
              aria-controls="home-suggestions"
              aria-label="Nom, marque, tension ou référence de la pièce"
            />
            {q && <button onClick={() => { setQ(''); input.current?.focus(); }} className="grid h-11 w-11 place-items-center rounded-full hover:bg-ink/5" aria-label="Effacer la recherche"><X className="h-5 w-5" /></button>}
            <span className="hidden sm:inline-flex h-14 px-6 items-center rounded-full bg-brand font-bold tabular-nums whitespace-nowrap">{results.length} pièce{results.length > 1 ? 's' : ''}</span>
          </div>
          {open && (
            <ul id="home-suggestions" role="listbox" className="absolute inset-x-0 top-full overflow-hidden rounded-b-[1.9rem] sm:rounded-b-[2.4rem] bg-white text-ink pb-2 shadow-2xl">
              {suggestions.map((x, i) => (
                <li key={x.p.id} role="option" aria-selected={i === cursor}>
                  <Link href={`/accessoires/${x.p.slug}`} onMouseEnter={() => setCursor(i)} className={cn('flex items-center gap-3 px-4 sm:px-6 py-2', i === cursor && 'bg-ink/[0.06]')}>
                    <ProductImage src={x.p.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl" sizes="48px" />
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold"><Mark text={x.p.name} q={q} /></span><span className="block text-xs text-ink/55">{x.type}</span></span>
                    {i === cursor && <CornerDownLeft className="h-4 w-4 text-ink/40" />}
                    <span className="hidden sm:block text-sm font-bold whitespace-nowrap">{x.onRequest ? 'Sur devis' : `${formatEuro(x.price)} € HT`}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        {!q && (
          <div className="mt-4 flex sm:flex-wrap sm:justify-center gap-x-5 overflow-x-auto no-scrollbar -mx-4 px-4 text-[15px]">
            {ideas.map((s) => (
              <button key={s} onClick={() => setQ(s)} className="shrink-0 min-h-11 font-semibold text-white/70 underline decoration-white/25 underline-offset-[6px] hover:text-brand hover:decoration-brand transition-colors">{s}</button>
            ))}
          </div>
        )}

        {/* Filtres */}
        <div id="home-results" className="scroll-mt-20 mt-8 space-y-2">
          {([['type', 'Type'], ['volt', 'Tension'], ['marque', 'Marque']] as [Facet, string][]).map(([k, label]) => {
            const all = options(k);
            if (!all.length) return null;
            const short = k === 'marque' && !allBrands && all.length > 7;
            const opts = short ? all.filter(([v], i) => i < 6 || f.marque.includes(v)) : all;
            return (
              <div key={k} className="flex items-center gap-3">
                <span className="hidden sm:block w-16 shrink-0 text-sm font-semibold text-white/50">{label}</span>
                <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap" role="group" aria-label={label}>
                  {opts.map(([v, n]) => {
                    const on = f[k].includes(v);
                    return (
                      <button key={v} onClick={() => toggle(k, v)} aria-pressed={on} className={chip(on)}>
                        {on && <Check className="h-4 w-4" />} {k === 'volt' ? `${v} V` : v} <span className={on ? 'opacity-60' : 'text-white/45'}>{n}</span>
                      </button>
                    );
                  })}
                  {short && <button onClick={() => setAllBrands(true)} className={chip(false)}>Toutes les marques</button>}
                  {k === 'volt' && <button onClick={() => setPriced((v) => !v)} aria-pressed={priced} className={chip(priced)}>{priced && <Check className="h-4 w-4" />} Prix affiché</button>}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 mb-4 flex items-center justify-between gap-4 min-h-11">
          <p className="text-white/70" aria-live="polite"><b className="font-display text-2xl font-extrabold text-white tabular-nums">{results.length}</b> pièce{results.length > 1 ? 's' : ''}{q && <> pour « {q} »</>}</p>
          {active > 0 && <button onClick={() => { setF(EMPTY); setPriced(false); }} className="min-h-11 text-sm font-semibold underline underline-offset-4 text-white/70 hover:text-white">Effacer les filtres</button>}
        </div>

        {/* Pièces */}
        {results.length ? (
          <>
            <motion.ul layout={!still} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
              <AnimatePresence mode="popLayout" initial={false}>
                {results.slice(0, shown).map((x) => (
                  <motion.li key={x.p.id} layout={!still} initial={still ? false : { opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={still ? undefined : { opacity: 0, scale: 0.85 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
                    <Link href={`/accessoires/${x.p.slug}`} className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white/[0.06] hover:bg-white/[0.12] transition-colors">
                      <div className="relative">
                        <ProductImage src={x.p.imageUrl} alt={x.p.name} className="aspect-square" imgClassName="group-hover:scale-105 transition-transform duration-500" />
                        {x.p.promo && <span className="absolute left-3 top-3 rounded-full bg-rose-600 px-2.5 py-1 text-xs font-bold">{x.p.promo.badge || 'Promo'}</span>}
                      </div>
                      <div className="flex flex-1 flex-col p-3 sm:p-4">
                        <h3 className="text-sm sm:text-base font-semibold leading-snug line-clamp-2">{x.p.name}</h3>
                        <p className="mt-auto pt-2 font-display text-lg font-extrabold">{x.onRequest ? <span className="text-white/75 text-base">Sur devis</span> : <><span className="text-brand">{formatEuro(x.price)} €</span> <span className="text-xs font-semibold text-white/55">HT</span></>}</p>
                      </div>
                    </Link>
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {shown < results.length && <button onClick={() => setShown((s) => s + PAGE)} className="min-h-[3.25rem] px-6 rounded-full border border-white/25 font-semibold hover:bg-white/10">Afficher plus ({results.length - shown})</button>}
              <Link href={fullUrl()} className="min-h-[3.25rem] px-6 rounded-full bg-white text-ink font-bold inline-flex items-center gap-2 hover:bg-brand transition-colors">Recherche avancée <ArrowRight className="h-4 w-4" /></Link>
            </div>
          </>
        ) : (
          <div className="rounded-3xl bg-white/[0.06] p-8 sm:p-14 text-center">
            <p className="font-display text-3xl font-extrabold tracking-tight">Pas en ligne, mais on peut la trouver.</p>
            <p className="mx-auto mt-3 max-w-md text-white/70">Décrivez la pièce ou donnez sa référence : un conseiller vous rappelle avec une réponse.</p>
            <button onClick={() => setAsk(true)} className="mt-6 min-h-[3.25rem] px-6 rounded-full bg-brand text-brand-foreground font-bold">Demander cette pièce</button>
          </div>
        )}
      </div>
      <LeadModal open={ask} onClose={() => setAsk(false)} type="information" title="Demander une pièce" subtitle="Marque, modèle du véhicule, référence : plus vous en dites, plus vite on la trouve." subject="Recherche de pièce détachée" productName={q ? `Recherche : ${q}` : 'Pièce détachée'} context={`Recherche depuis l'accueil : ${q || '-'}\nFiltres : ${[...f.type, ...f.volt.map((v) => `${v} V`), ...f.marque].join(', ') || 'aucun'}`} />
    </section>
  );
}
