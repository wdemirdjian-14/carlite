'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, Search } from 'lucide-react';
import { CHAPTERS, CHAPTERS_END, chapterWeight, clamp01, END, smooth, span, T } from './timeline';
import type { Immersive } from './scene';
import { cn } from '@/lib/utils';

const HEIGHT = END + 0.35;
/** Fenêtre d'apparition : monte entre a et b, descend entre c et d. */
const win = (t: number, a: number, b: number, c: number, d: number) => smooth(span(t, a, b)) * (1 - smooth(span(t, c, d)));

export function goToSearch() {
  const el = document.getElementById('recherche');
  if (!el) return;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 8, behavior: 'instant' as ScrollBehavior });
  setTimeout(() => document.getElementById('home-search')?.focus({ preventScroll: true }), 60);
}

/**
 * Séquence d'ouverture : le véhicule s'allume, se démonte en centaines de pièces, chaque ensemble passe au
 * premier plan, puis tout converge vers le moteur de recherche. Le défilement pilote la scène 3D.
 * Sans WebGL ou avec « animations réduites », les mêmes textes s'affichent avec des images fixes.
 */
export function ImmersiveStory({ counts }: { counts: Record<string, number> }) {
  const [mode, setMode] = useState<'loading' | 'live' | 'static'>('loading');
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layers = useRef<Record<string, HTMLElement | null>>({});
  const count = useRef<HTMLSpanElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const reg = (k: string) => (el: HTMLElement | null) => { layers.current[k] = el; };

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let gl = false;
    try {
      const c = document.createElement('canvas');
      const ctx = c.getContext('webgl2');
      gl = !!ctx;
      ctx?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {}
    if (reduced || !gl) { setMode('static'); return; }

    let im: Immersive | null = null, raf = 0, visible = true, dead = false, unit = 1, tops = 0;
    const el = root.current!, cv = canvas.current!;
    const measure = () => {
      unit = el.offsetHeight / (HEIGHT + 1);
      tops = el.getBoundingClientRect().top + window.scrollY;
      im?.resize();
    };
    const progress = () => Math.max(0, Math.min(END, (window.scrollY - tops) / unit));

    const show = (k: string, w: number, shift = 0) => {
      const n = layers.current[k];
      if (!n) return;
      n.style.opacity = w.toFixed(3);
      n.style.visibility = w < 0.01 ? 'hidden' : 'visible';
      n.style.transform = `translate3d(0,${((1 - w) * shift).toFixed(1)}px,0)`;
    };
    const paint = () => {
      if (!im) return;
      const t = im.time();
      show('hero', 1 - smooth(span(t, 0.35, 0.8)), -60);
      show('hint', 1 - smooth(span(t, 0.05, 0.3)));
      show('claim', win(t, 0.8, 1.15, 1.6, 1.95), 40);
      show('burst', win(t, 2.05, 2.5, 3.1, 3.5), 40);
      show('tunnel', win(t, 3.55, 3.85, 4.0, 4.3), 40);
      show('skip', win(t, 0.7, 1.0, CHAPTERS_END, CHAPTERS_END + 0.3));
      show('end', win(t, CHAPTERS_END + 0.1, CHAPTERS_END + 0.45, 99, 100), 40);
      if (count.current) count.current.textContent = String(Math.round(1 + (im.count - 1) * smooth(span(t, 1.95, 2.95))));
      let active = -1;
      CHAPTERS.forEach((c, i) => { const w = chapterWeight(t, i); show('c' + i, w, 30); if (w > 0.5) active = i; });
      // repères reliés aux pièces
      const g = svg.current;
      if (g) {
        const W = g.clientWidth;
        const lines = g.querySelectorAll('g');
        const w = active >= 0 ? clamp01((chapterWeight(t, active) - 0.6) / 0.35) : 0;
        g.style.opacity = String(w);
        if (active >= 0) {
          const pts = im.labels(active);
          const order = pts.map((p, i) => ({ ...p, i })).sort((a, b) => a.y - b.y);
          let lastY = W > 900 ? 74 : 112;
          lines.forEach((n) => (n.style.display = 'none'));
          order.forEach((p) => {
            const n = lines[p.i];
            if (!n) return;
            const text = CHAPTERS[active].labels[p.i].text;
            const right = p.x < W - 190 && (W > 900 ? true : p.x > W * 0.42);
            const dir = right ? 1 : -1;
            const len = W > 900 ? 74 : 30;
            const y = Math.max(lastY + 30, p.y - 26);
            lastY = y;
            const tw = text.length * 7.6 + 16; // place nécessaire au libellé : jamais coupé par le bord
            const ex = right ? Math.min(W - tw, p.x + len) : Math.max(tw, p.x - len);
            n.style.display = '';
            const [dot, path, label] = [n.children[0], n.children[1], n.children[2]] as SVGElement[];
            dot.setAttribute('cx', p.x.toFixed(1)); dot.setAttribute('cy', p.y.toFixed(1));
            path.setAttribute('d', `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${(p.x + dir * 22).toFixed(1)} ${y.toFixed(1)}H${ex.toFixed(1)}`);
            label.setAttribute('x', (ex + dir * 8).toFixed(1)); label.setAttribute('y', (y + 4.5).toFixed(1));
            label.setAttribute('text-anchor', right ? 'start' : 'end');
            if (label.textContent !== text) label.textContent = text;
          });
        }
      }
      const rail = layers.current.rail;
      if (rail) {
        rail.style.opacity = String(win(t, T.tunnel, T.chapters, CHAPTERS_END, CHAPTERS_END + 0.3));
        rail.style.visibility = Number(rail.style.opacity) < 0.02 ? 'hidden' : 'visible';
        rail.querySelectorAll('button').forEach((b, i) => { b.setAttribute('aria-current', i === active ? 'true' : 'false'); });
      }
    };
    const loop = (now: number) => {
      raf = 0;
      if (dead || !visible || !im) return;
      im.setTarget(progress());
      im.frame(now);
      paint();
      raf = requestAnimationFrame(loop);
    };
    const wake = () => { if (!raf && im && visible && !dead) raf = requestAnimationFrame(loop); };

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; wake(); }, { rootMargin: '10%' });
    const vis = () => { const r = el.getBoundingClientRect(); visible = !document.hidden && r.bottom > 0 && r.top < window.innerHeight; wake(); };
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') im?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1); };
    // Sur mobile, la barre d'adresse change la hauteur à chaque défilement : on ne remesure que si la largeur change.
    let lastW = window.innerWidth;
    const onResize = () => { if (window.innerWidth === lastW && window.matchMedia('(pointer: coarse)').matches) return; lastW = window.innerWidth; measure(); };

    import('./scene')
      .then(({ createImmersive }) => {
        if (dead) return;
        const mobile = window.matchMedia('(pointer: coarse), (max-width: 760px)').matches;
        im = createImmersive(cv, { mobile, onSlow: undefined });
        (window as any).__immersive = im;
        measure();
        im.jump(progress());
        cv.addEventListener('webglcontextlost', () => { dead = true; setMode('static'); });
        setMode('live');
        wake();
      })
      .catch(() => setMode('static'));
    io.observe(el);
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', move);
      im?.dispose();
    };
  }, []);

  const jumpTo = (i: number) => {
    const el = root.current!;
    const unit = el.offsetHeight / (HEIGHT + 1);
    window.scrollTo({ top: el.offsetTop + (T.chapters + i * T.each + T.each * 0.45) * unit, behavior: 'smooth' });
  };

  const hero = (
    <>
      <h1 className="font-display font-extrabold tracking-[-0.03em] [word-spacing:0.05em] leading-[0.9] text-[clamp(2.7rem,12vw,4.2rem)] max-sm:[@media(max-height:720px)]:text-[2.4rem] lg:text-[clamp(3.4rem,5.3vw,6.4rem)]">
        L’électrique,<br />jusqu’au <span className="text-brand">dernier boulon.</span>
      </h1>
      <p className="mt-5 max-w-md text-base sm:text-lg text-white/75 max-sm:[@media(max-height:720px)]:hidden">
        Véhicules et pièces détachées : depuis plus de 20 ans, CARLITE sait ce qu’il y a sous la carrosserie.
      </p>
      {/* Mobile : recherche sur toute la largeur, puis les deux boutons véhicules côte à côte */}
      <div className="mt-5 grid grid-cols-2 sm:flex sm:flex-wrap sm:max-w-[31rem] gap-2 text-sm sm:text-base">
        <button onClick={goToSearch} className="col-span-2 min-h-[3.25rem] px-4 sm:px-6 whitespace-nowrap rounded-full bg-brand text-brand-foreground font-bold inline-flex items-center justify-center gap-2 hover:brightness-95 active:scale-[.98] transition">
          <Search className="h-5 w-5" /> Chercher une pièce
        </button>
        {[
          { href: '/vehicules', label: 'Véhicules en kit à monter' },
          { href: '/occasion', label: 'Véhicules d’occasion' },
        ].map((l) => (
          <Link key={l.href} href={l.href} className="min-h-[3.25rem] px-3 sm:px-6 rounded-full border border-white/25 font-semibold leading-tight text-center text-balance inline-flex items-center justify-center hover:bg-white/10 transition">
            {l.label}
          </Link>
        ))}
      </div>
    </>
  );
  const chapterLink = (type: string | null) => {
    const n = type ? counts[type] ?? 0 : 0;
    return n > 0 ? (
      <Link href={`/accessoires?type=${encodeURIComponent(type!)}`} className="pointer-events-auto mt-6 inline-flex items-center gap-2 min-h-[2.9rem] px-5 rounded-full bg-white text-ink font-bold hover:bg-brand transition-colors">
        {n} référence{n > 1 ? 's' : ''} en ligne <ArrowRight className="h-4 w-4" />
      </Link>
    ) : (
      <Link href="/contact" className="pointer-events-auto mt-6 inline-flex items-center gap-2 min-h-[2.9rem] px-5 rounded-full border border-white/30 font-semibold hover:bg-white/10 transition-colors">
        Demander cette pièce à l’atelier <ArrowRight className="h-4 w-4" />
      </Link>
    );
  };

  if (mode === 'static') {
    return (
      <section ref={root} className="bg-[#070b14] text-white" aria-label="Présentation CARLITE">
        <div className="mx-auto max-w-[1240px] px-5 pt-24 pb-16 grid lg:grid-cols-2 gap-10 items-center">
          <div>{hero}</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/immersive/vehicule.webp" alt="Golfette électrique CARLITE" className="w-full rounded-3xl" />
        </div>
        <div className="mx-auto max-w-[1240px] px-5 pb-16">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/immersive/eclate.webp" alt="Vue éclatée du véhicule" className="w-full rounded-3xl" loading="lazy" />
          <div className="mt-12 grid gap-10 md:grid-cols-2">
            {CHAPTERS.map((c) => (
              <article key={c.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/immersive/${c.id}.webp`} alt={c.title} className="w-full rounded-3xl" loading="lazy" />
                <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight">{c.title}</h2>
                <p className="mt-2 text-white/70 max-w-prose">{c.text}</p>
                {chapterLink(c.type)}
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const layer = 'absolute inset-0 px-5 sm:px-10 lg:px-[6vw] pointer-events-none will-change-[opacity,transform]';
  return (
    <section ref={root} className="relative bg-[#070b14] text-white" style={{ height: `calc(${(HEIGHT * 76).toFixed(0)}svh + 100svh)` }} aria-label="Présentation CARLITE">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <canvas ref={canvas} className={cn('absolute inset-0 h-full w-full transition-opacity duration-1000', mode === 'live' ? 'opacity-100' : 'opacity-0')} aria-hidden />
        {/* voile de lecture : bas sur mobile */}
        <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-[#070b14] via-[#070b14]/75 to-transparent lg:hidden pointer-events-none" />

        <div ref={reg('hero')} className={cn(layer, 'flex flex-col justify-end pb-28 lg:justify-center lg:pb-0')}>
          <div className="pointer-events-auto max-w-[46rem]">{hero}</div>
        </div>
        <div ref={reg('hint')} className="absolute bottom-[4.6rem] lg:bottom-7 inset-x-0 hidden sm:flex justify-center pointer-events-none">
          <span className="inline-flex items-center gap-2 text-sm text-white/60"><ArrowDown className="h-4 w-4 motion-safe:animate-bounce" /> Faites défiler</span>
        </div>

        <div ref={reg('claim')} style={{ opacity: 0 }} className={cn(layer, 'flex items-end pb-32 lg:items-center lg:pb-0')}>
          <p className="font-display font-extrabold tracking-[-0.03em] [word-spacing:0.05em] leading-[0.88] text-[clamp(3.2rem,15vw,5rem)] lg:text-[clamp(3.6rem,5.5vw,7rem)]">
            Plus de<br /><span className="text-brand">20 ans</span><br />sous le capot.
          </p>
        </div>

        <div ref={reg('burst')} style={{ opacity: 0 }} className={cn(layer, 'flex items-end pb-28 lg:items-start lg:pb-0 lg:pt-[24svh]')}>
          <p className="font-display font-extrabold tracking-[-0.03em] [word-spacing:0.05em] leading-[0.9] text-[clamp(2.4rem,10vw,3.6rem)] lg:text-[clamp(2.6rem,3.9vw,5rem)]">
            Le même<br className="hidden lg:block" /> véhicule,<br />en <span ref={count} className="text-brand tabular-nums">461</span> pièces.
          </p>
        </div>

        <div ref={reg('tunnel')} style={{ opacity: 0 }} className={cn(layer, 'flex items-center justify-center text-center')}>
          <p className="font-display font-extrabold tracking-[-0.03em] [word-spacing:0.05em] leading-[0.95] text-[clamp(2.4rem,10vw,3.6rem)] lg:text-[clamp(3.4rem,5.4vw,6rem)] [text-shadow:0_4px_40px_#070b14]">
            Celle qui vous manque<br />est <span className="text-brand">quelque part ici.</span>
          </p>
        </div>

        <svg ref={svg} className="absolute inset-0 h-full w-full pointer-events-none" aria-hidden style={{ opacity: 0 }}>
          {[0, 1, 2, 3].map((i) => (
            <g key={i} style={{ display: 'none' }}>
              <circle r="3.5" fill="#b8f227" />
              <path fill="none" stroke="#b8f227" strokeWidth="1.25" />
              <text fill="#fff" fontSize="13.5" fontWeight="600" style={{ paintOrder: 'stroke' }} stroke="#070b14" strokeWidth="5" strokeLinejoin="round" />
            </g>
          ))}
        </svg>

        {CHAPTERS.map((c, i) => (
          <div key={c.id} ref={reg('c' + i)} style={{ opacity: 0 }} className={cn(layer, 'flex items-end pb-28 lg:items-center lg:pb-0', i % 2 && 'lg:justify-end')}>
            {/* voile sombre : les pièces qui passent derrière ne gênent pas la lecture */}
            <div className={cn('absolute inset-y-0 w-[52vw] hidden lg:block from-[#070b14] via-[#070b14]/80 to-transparent', i % 2 ? 'right-0 bg-gradient-to-l' : 'left-0 bg-gradient-to-r')} />
            <div className="relative max-w-[30rem] lg:w-[34vw]">
              <h2 className="font-display font-extrabold tracking-[-0.03em] [word-spacing:0.05em] leading-[0.92] text-[clamp(2.3rem,10vw,3.4rem)] lg:text-[clamp(3rem,4.8vw,5.4rem)]">{c.title}</h2>
              <p className="mt-4 text-base sm:text-lg text-white/75 max-w-[26rem]">{c.text}</p>
              {chapterLink(c.type)}
            </div>
          </div>
        ))}

        <div ref={reg('end')} style={{ opacity: 0 }} className={cn(layer, 'flex items-center justify-center text-center')}>
          <p className="font-display font-extrabold tracking-[-0.03em] [word-spacing:0.05em] leading-[0.9] text-[clamp(3rem,13vw,4.6rem)] lg:text-[clamp(4.4rem,7.6vw,8.6rem)] [text-shadow:0_4px_50px_#070b14]">Et vous,<br />laquelle ?</p>
        </div>

        <div ref={reg('rail')} style={{ opacity: 0 }} className="absolute right-3 lg:right-6 top-1/2 -translate-y-1/2 z-10 hidden sm:flex flex-col items-end">
          {CHAPTERS.map((c, i) => (
            <button key={c.id} onClick={() => jumpTo(i)} aria-label={c.title} className="group flex items-center gap-2 py-1.5 pl-3">
              <span className="text-xs font-semibold opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity [text-shadow:0_1px_8px_#070b14]">{c.title}</span>
              <span className="h-[3px] w-4 rounded-full bg-white/35 transition-all group-aria-[current=true]:w-8 group-aria-[current=true]:bg-brand" />
            </button>
          ))}
        </div>
        {/* Toujours à portée de main : passer directement à la recherche */}
        <button ref={reg('skip')} style={{ opacity: 0 }} onClick={goToSearch} className="absolute top-20 right-4 lg:right-6 z-10 min-h-11 px-4 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-sm font-semibold inline-flex items-center gap-2 hover:bg-white/20 transition-colors">
          Aller à la recherche <ArrowDown className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
