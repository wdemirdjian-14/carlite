import { cache } from 'react';
import { db } from './db';
import { COMPANY_INFO } from './constants';

/** Réglages d'envoi des e-mails (campagnes et e-mails unitaires). */
export type Marketing = {
  senderName: string;
  replyTo: string;
  /** Adresse postale de l'expéditeur : obligatoire dans les e-mails de prospection. */
  postalAddress: string;
  /** Plafond absolu par jour (une fois la chauffe terminée). */
  dailyLimit: number;
  /** Nombre maximum d'e-mails de campagne par heure. */
  perHour: number;
  /** Chauffe progressive de l'adresse d'envoi. */
  warmup: boolean;
  warmupStart: number;
  /** Augmentation quotidienne, en %. */
  warmupGrowth: number;
  /** Date du premier jour de chauffe (AAAA-MM-JJ), fixée au premier envoi. */
  warmupStartedAt: string;
  weekdaysOnly: boolean;
  sendFrom: number;
  sendTo: number;
};

export const DEFAULT_MARKETING: Marketing = {
  senderName: 'CARLITE',
  replyTo: COMPANY_INFO.email,
  postalAddress: COMPANY_INFO.address,
  dailyLimit: 500,
  perHour: 60,
  warmup: true,
  warmupStart: 30,
  warmupGrowth: 25,
  warmupStartedAt: '',
  weekdaysOnly: true,
  sendFrom: 8,
  sendTo: 19,
};

/** Réglages des devis : mentions de l'entreprise et conditions par défaut. */
export type QuoteSettings = {
  companyName: string;
  address: string;
  phone: string;
  email: string;
  siren: string;
  vatNumber: string;
  validityDays: number;
  conditions: string;
  paymentTerms: string;
  bankDetails: string;
  footer: string;
};

export const DEFAULT_QUOTE: QuoteSettings = {
  companyName: COMPANY_INFO.name,
  address: COMPANY_INFO.address,
  phone: COMPANY_INFO.phone,
  email: COMPANY_INFO.email,
  siren: COMPANY_INFO.siren,
  vatNumber: '',
  validityDays: 30,
  conditions:
    "Véhicules neufs vendus en kit, non montés : l'assemblage peut être confié à l'un de nos partenaires monteurs en France (prestation distincte).\nDélais de livraison donnés à titre indicatif.",
  paymentTerms: "Acompte de 30 % à la commande, solde à la livraison.",
  bankDetails: '',
  footer: 'Devis gratuit. Prix exprimés en euros. TVA au taux en vigueur.',
};

type Settings = { marketing: Marketing; quote: QuoteSettings };
export type SettingKey = keyof Settings;
const DEFAULTS: Settings = { marketing: DEFAULT_MARKETING, quote: DEFAULT_QUOTE };

const loadAll = cache(async () => {
  const rows = await db.siteSetting.findMany();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
});

export async function getSetting<K extends SettingKey>(key: K): Promise<Settings[K]> {
  const raw = (await loadAll())[key];
  let stored: Partial<Settings[K]> = {};
  try {
    stored = raw ? JSON.parse(raw) : {};
  } catch {}
  const clean = Object.fromEntries(Object.entries(stored).filter(([, v]) => v !== null && v !== undefined));
  return { ...DEFAULTS[key], ...clean } as Settings[K];
}

export async function saveSetting<K extends SettingKey>(key: K, value: Settings[K]) {
  const json = JSON.stringify(value);
  await db.siteSetting.upsert({ where: { key }, update: { value: json }, create: { key, value: json } });
}

export const getCompany = async () => ({ ...COMPANY_INFO, notifyEmails: process.env.EMAIL_TO_LEADS || 'wd@carlite.fr' });
