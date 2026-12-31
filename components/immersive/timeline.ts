// Découpage du « film », en écrans de défilement. Partagé entre la scène 3D et les textes.
import type { GroupId } from './vehicle';

export type Chapter = {
  id: string;
  group: GroupId;
  /** Rayon du catalogue (partType) ; null = pas de rayon dédié, on oriente vers une demande. */
  type: string | null;
  title: string;
  text: string;
  /** Repères affichés sur la pièce : géométrie visée (voir vehicle.ts) et libellé. */
  labels: { geo: string; nth?: number; text: string }[];
};

export const CHAPTERS: Chapter[] = [
  { id: 'batterie', group: 'battery', type: 'Batteries', title: 'Batterie lithium', text: 'Seize cellules, une carte de gestion, des barres de cuivre. Un seul élément faiblit et c’est toute l’autonomie qui chute.', labels: [{ geo: 'bms', text: 'Carte BMS' }, { geo: 'cell', nth: 15, text: 'Cellules lithium' }, { geo: 'batLid', text: 'Capot étanche' }] },
  { id: 'chargeur', group: 'charger', type: 'Chargeurs', title: 'Chargeur', text: 'La bonne tension, la bonne courbe de charge, le bon connecteur : c’est lui qui décide de la durée de vie de la batterie.', labels: [{ geo: 'plug', text: 'Prise de charge' }, { geo: 'transfo', text: 'Transformateur' }, { geo: 'fan', nth: 1, text: 'Ventilation' }] },
  { id: 'puissance', group: 'power', type: 'Électronique de puissance', title: 'Électronique de puissance', text: 'Contrôleur, contacteur, fusibles, convertisseur : le cerveau et les nerfs du véhicule, là où se cachent la plupart des pannes.', labels: [{ geo: 'ctrlCover', text: 'Contrôleur' }, { geo: 'contactor', text: 'Contacteur' }, { geo: 'dcdc', text: 'Convertisseur DC/DC' }, { geo: 'fuse', nth: 3, text: 'Fusibles' }] },
  { id: 'moteur', group: 'motor', type: null, title: 'Moteur et transmission', text: 'Rotor, pignons, demi-arbres. Peu de pièces en mouvement, mais aucune n’a le droit à l’erreur.', labels: [{ geo: 'rotor', text: 'Rotor' }, { geo: 'gear0', text: 'Pignonnerie' }, { geo: 'halfShaft', nth: 1, text: 'Demi-arbre' }] },
  { id: 'roue', group: 'wheelFR', type: null, title: 'Roues et freinage', text: 'Disque, étrier, roulement, jante, pneu : du moyeu jusqu’au dernier écrou.', labels: [{ geo: 'disc', text: 'Disque' }, { geo: 'caliper', text: 'Étrier' }, { geo: 'rimSpokes', text: 'Jante' }] },
  { id: 'eclairage', group: 'light', type: 'Éclairage', title: 'Éclairage LED', text: 'Phares, feux, rampes de travail. Pour voir, être vu, et continuer à travailler quand la nuit tombe.', labels: [{ geo: 'barCase', text: 'Rampe LED' }, { geo: 'hlLensR', text: 'Phare avant' }, { geo: 'tailLens', text: 'Feu arrière' }] },
  { id: 'commandes', group: 'cockpit', type: 'Affichage & commandes', title: 'Affichage et commandes', text: 'Écran, contacteur à clé, pédales, volant : tout ce que vos mains touchent et que vos yeux surveillent.', labels: [{ geo: 'dispCase', text: 'Afficheur' }, { geo: 'wheel', text: 'Volant' }, { geo: 'key', text: 'Contacteur à clé' }] },
  { id: 'confort', group: 'seat', type: 'Carrosserie & confort', title: 'Sellerie et carrosserie', text: 'Assises, dossiers, housses, coques. Un véhicule qu’on a plaisir à retrouver chaque matin.', labels: [{ geo: 'back', nth: 1, text: 'Dossier' }, { geo: 'cushion', text: 'Assise' }, { geo: 'armLoop', nth: 1, text: 'Accoudoir' }] },
];

export const T = {
  /** Arrivée : le véhicule entier. */
  hero: 0,
  /** Travelling rapproché. */
  close: 0.9,
  /** Début de l'explosion. */
  burst: 1.7,
  /** Vue éclatée complète. */
  exploded: 3.0,
  /** On entre dans le nuage de pièces. */
  tunnel: 3.6,
  /** Premier gros plan. */
  chapters: 4.4,
  each: 1.05,
} as const;

export const CHAPTERS_END = T.chapters + CHAPTERS.length * T.each;
/** Les pièces convergent vers le moteur de recherche. */
export const END = CHAPTERS_END + 1.1;

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const span = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Présence (0→1) d'un chapitre à l'instant t. */
export const chapterWeight = (t: number, i: number) => {
  const a = T.chapters + i * T.each;
  return smooth(span(t, a - 0.22, a + 0.16)) * (1 - smooth(span(t, a + T.each - 0.22, a + T.each + 0.16)));
};
