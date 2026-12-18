/** Types de contacts CARLITE : libellés et normalisation des valeurs importées. */
export const CATEGORY_LABELS: Record<string, string> = {
  particulier: 'Particuliers',
  camping: 'Campings & hôtellerie de plein air',
  golf: 'Golfs',
  hotel: 'Hôtels & domaines',
  collectivite: 'Mairies & collectivités',
  entreprise: 'Entreprises & industrie',
  garage: 'Garages & réparateurs',
  revendeur: 'Revendeurs',
  sante: 'Santé & EHPAD',
  loueur: 'Loueurs',
  evenementiel: 'Événementiel',
};

const SYNONYMS: Record<string, string> = {
  campings: 'camping', 'hotellerie-de-plein-air': 'camping', 'village-vacances': 'camping', prl: 'camping',
  golfs: 'golf', hotels: 'hotel', hotellerie: 'hotel', domaine: 'hotel', chateau: 'hotel',
  mairie: 'collectivite', mairies: 'collectivite', collectivites: 'collectivite', commune: 'collectivite', communes: 'collectivite',
  entreprises: 'entreprise', industrie: 'entreprise', garages: 'garage', reparateur: 'garage', concessionnaire: 'revendeur',
  revendeurs: 'revendeur', distributeur: 'revendeur', ehpad: 'sante', hopital: 'sante', location: 'loueur', loueurs: 'loueur', particuliers: 'particulier',
};

const slug = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function normalizeCategory(v?: string | null) {
  if (!v) return null;
  const s = slug(v);
  return s ? SYNONYMS[s] ?? s : null;
}

export const categoryLabel = (k?: string | null) =>
  !k ? 'Sans catégorie' : CATEGORY_LABELS[k] ?? k.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** « camping,camping-3-etoiles,taille-petit » ou « Camping » + « 3 étoiles » → catégorie, étoiles, taille, étiquettes. */
export function classify(categoryCell?: string, classementCell?: string) {
  const parts = (categoryCell ?? '').split(/[,;|]/).map((x) => x.trim()).filter(Boolean);
  const category = normalizeCategory(parts[0]);
  let stars: number | null = null;
  let size: string | null = null;
  const tags = new Set<string>();
  for (const p of [...parts, classementCell ?? ''].filter(Boolean)) {
    const s = slug(p);
    const m = s.match(/(?:^|-)([1-5])-etoiles?$/);
    if (m) stars = Number(m[1]);
    const t = s.match(/^taille-(petit|moyen|grand)$/);
    if (t) size = t[1];
    if (s && p !== classementCell) tags.add(SYNONYMS[s] ?? s);
  }
  if (category && stars) tags.add(`${category}-${stars}-etoiles`);
  return { category, stars, size, tags: [...tags] };
}

export const SIZES = [
  { key: 'petit', label: 'Petit' },
  { key: 'moyen', label: 'Moyen' },
  { key: 'grand', label: 'Grand' },
];
