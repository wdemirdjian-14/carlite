import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Wrench, Battery, Gauge, Users, ShieldCheck, Truck, Headphones, Sparkles } from 'lucide-react';
import { PageLayout } from '@/components/page-layout';
import { ImmersiveStory } from '@/components/immersive/story';
import { HomeSearch } from './_components/home-search';
import { ExpertContactForm } from './_components/expert-contact-form';
import { UsedCard } from '@/components/site/used-card';
import { ProductImage } from '@/components/site/product-image';
import { prisma } from '@/lib/prisma';
import { getVisibleParts, getVisibleUsedVehicles, getVisibleVehicles } from '@/lib/catalog';
import { getFeaturedPromotions } from '@/lib/promotions';
import { formatEuro } from '@/lib/pricing';
import { partType } from '@/lib/parts';
import { COMPANY_INFO } from '@/lib/constants';
import { JsonLd } from '@/components/site/json-ld';
import { organizationJsonLd } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [parts, used, vehicles, promotions] = await Promise.all([getVisibleParts(), getVisibleUsedVehicles(), getVisibleVehicles(), getFeaturedPromotions()]);
  let articles: any[] = [];
  try {
    articles = await prisma.article.findMany({
      where: { published: true, OR: [{ publishDate: null }, { publishDate: { lte: new Date() } }] },
      orderBy: [{ featured: 'desc' }, { publishDate: 'desc' }],
      take: 4,
    });
  } catch {}

  // Nombre réel de références par rayon, affiché dans la séquence immersive
  const counts = parts.reduce((acc: Record<string, number>, p: any) => {
    const t = partType(p);
    acc[t] = (acc[t] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <PageLayout>
      <JsonLd data={organizationJsonLd()} />
      <ImmersiveStory counts={counts} />
      <HomeSearch parts={parts} />

      <div data-light-start className="relative z-10 -mt-8 rounded-t-[2rem] bg-background">
      <div className="max-w-[1240px] mx-auto px-4 pt-2">
        {/* ===== Promotions ===== */}
        {promotions.length > 0 && (
          <section className="pt-14 sm:pt-20">
            <SectionHead kicker="Offres du moment" title="Bons plans" />
            <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar -mx-4 px-4">
              {promotions.map((p: any) => (
                <Link key={p.id} href={p.href} className="snap-start shrink-0 w-[85%] sm:w-[480px] group grid grid-cols-[120px_1fr] sm:grid-cols-[180px_1fr] rounded-3xl overflow-hidden bg-rose-600 text-white">
                  <ProductImage src={p.imageUrl} alt={p.productName} fit="contain" sizes="180px" className="h-full min-h-[160px] !bg-white" />
                  <div className="p-5 flex flex-col">
                    <span className="text-xs font-semibold uppercase tracking-widest opacity-80">{p.badge}</span>
                    <p className="font-display text-xl font-extrabold leading-tight mt-1">{p.title}</p>
                    <p className="text-sm opacity-80 line-clamp-2 mt-1">{p.productName}</p>
                    <p className="mt-auto pt-3">
                      {p.originalPrice > p.discountedPrice && <span className="text-sm line-through opacity-70 mr-2">{formatEuro(p.originalPrice)} €</span>}
                      <span className="font-display text-2xl font-extrabold">{formatEuro(p.discountedPrice)} €</span>
                      <span className="text-xs opacity-70"> HT</span>
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ===== Véhicules neufs ===== */}
        {vehicles.length > 0 && (
          <section className="pt-14 sm:pt-20">
            <SectionHead kicker="Véhicules neufs" title="La gamme CARLITE" href="/vehicules" cta="Tous les modèles" />
            <p className="-mt-2 mb-5 text-sm text-muted-foreground max-w-2xl">Vendus en kit, non montés : nous vous mettons en relation avec un partenaire monteur partout en France.</p>
            <div className="grid md:grid-cols-2 gap-4">
              {vehicles.slice(0, 4).map((v: any) => (
                <Link key={v.id} href={`/vehicules/${v.slug}`} className="group relative overflow-hidden rounded-3xl bg-muted aspect-[4/3] sm:aspect-[16/10]">
                  <Image src={v.imageUrl} alt={v.name} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover group-hover:scale-105 transition-transform duration-700" />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/10 to-transparent" />
                  <div className="absolute top-4 left-4 flex gap-1.5">
                    <span className="px-3 py-1 rounded-full bg-background/90 text-xs font-semibold">{v.permitType}</span>
                    {v.category && <span className="px-3 py-1 rounded-full bg-brand text-brand-foreground text-xs font-semibold">{v.category}</span>}
                    <span className="px-3 py-1 rounded-full bg-ink/80 text-white text-xs font-semibold">En kit</span>
                  </div>
                  <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6 text-white">
                    <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">{v.name}</p>
                    {v.tagline && <p className="text-white/70 text-sm line-clamp-1 mt-1">{v.tagline}</p>}
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex gap-3 text-xs sm:text-sm text-white/80">
                        {v.range > 0 && <span className="flex items-center gap-1"><Battery className="h-4 w-4" /> {v.range} km</span>}
                        {v.topSpeed > 0 && <span className="flex items-center gap-1"><Gauge className="h-4 w-4" /> {v.topSpeed} km/h</span>}
                        <span className="flex items-center gap-1"><Users className="h-4 w-4" /> {v.seats} pl.</span>
                      </div>
                      {v.basePrice > 0 && <span className="font-display font-extrabold">dès {formatEuro(v.promo?.discountedPrice || v.basePrice)} € HT</span>}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ===== Occasions ===== */}
        {used.length > 0 && (
          <section className="pt-14 sm:pt-20">
            <SectionHead kicker="Occasions révisées" title="Moins cher, aussi fiable" href="/occasion" cta="Toutes les occasions" />
            <div className="flex gap-4 overflow-x-auto snap-x no-scrollbar -mx-4 px-4 lg:grid lg:grid-cols-3 lg:overflow-visible lg:mx-0 lg:px-0">
              {used.slice(0, 3).map((v: any) => (
                <div key={v.id} className="snap-start shrink-0 w-[82%] sm:w-[48%] lg:w-auto">
                  <UsedCard v={v} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ===== Pourquoi CARLITE ===== */}
        <section className="pt-14 sm:pt-20">
          <div className="grid lg:grid-cols-[1fr_1.4fr] gap-8 items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-brand-strong">Pourquoi CARLITE</p>
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-[0.95] mt-2">20 ans d’électrique. Zéro baratin.</h2>
              <p className="text-muted-foreground mt-4">Nous vendons, réparons et entretenons des véhicules électriques légers depuis plus de 20 ans. Particuliers, campings, golfs, collectivités : on parle technique, simplement.</p>
              <a href={COMPANY_INFO.phoneHref} className="mt-6 inline-flex items-center gap-2 h-12 px-6 rounded-full bg-primary text-primary-foreground font-semibold">
                <Headphones className="h-5 w-5" /> {COMPANY_INFO.phone}
              </a>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { Icon: Wrench, t: 'Atelier intégré', s: 'Diagnostic, réparation, entretien de flotte.' },
                { Icon: ShieldCheck, t: 'Pièces vérifiées', s: 'Testées par nos techniciens avant expédition.' },
                { Icon: Truck, t: 'Partout en France', s: 'Expédition des pièces et des kits, partenaires monteurs dans toute la France.' },
                { Icon: Sparkles, t: 'Sur mesure', s: 'Plateaux, bennes, adaptations pro.' },
              ].map(({ Icon, t, s }) => (
                <div key={t} className="p-5 rounded-3xl border border-border bg-card">
                  <Icon className="h-6 w-6 text-brand-strong" />
                  <p className="font-display font-extrabold mt-4">{t}</p>
                  <p className="text-sm text-muted-foreground mt-1">{s}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ===== Conseils ===== */}
        {articles.length > 0 && (
          <section className="pt-14 sm:pt-20 pb-14 sm:pb-20">
            <SectionHead kicker="Conseils & guides" title="Tout comprendre avant d’acheter" href="/articles" cta="Tous les articles" />
            <div className="flex gap-4 overflow-x-auto snap-x no-scrollbar -mx-4 px-4 lg:grid lg:grid-cols-4 lg:overflow-visible lg:mx-0 lg:px-0">
              {articles.map((a) => (
                <Link key={a.id} href={`/articles/${a.slug}`} className="snap-start shrink-0 w-[75%] sm:w-[45%] lg:w-auto group">
                  <ProductImage src={a.imageUrl} alt={a.title} sizes="(max-width: 1024px) 75vw, 25vw" className="aspect-[4/3] rounded-3xl" imgClassName="group-hover:scale-105 transition-transform duration-700" />
                  <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">{a.category} · {a.readTime} min</p>
                  <p className="font-display text-lg font-extrabold leading-snug mt-1 group-hover:underline underline-offset-4 decoration-brand decoration-2">{a.title}</p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      <ExpertContactForm />
      </div>
    </PageLayout>
  );
}

function SectionHead({ kicker, title, href, cta }: { kicker: string; title: string; href?: string; cta?: string }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-5 sm:mb-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-brand-strong">{kicker}</p>
        <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[0.95] mt-2">{title}</h2>
      </div>
      {href && cta && (
        <Link href={href} className="hidden sm:inline-flex shrink-0 items-center gap-1 h-10 px-4 rounded-full border border-border text-sm font-semibold hover:bg-muted">
          {cta} <ArrowRight className="h-4 w-4" />
        </Link>
      )}
      {href && (
        <Link href={href} className="sm:hidden shrink-0 h-10 w-10 rounded-full border border-border flex items-center justify-center" aria-label={cta}>
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}
