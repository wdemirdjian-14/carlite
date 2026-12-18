import 'server-only';
import path from 'node:path';
import { existsSync } from 'node:fs';
import PDFDocument from 'pdfkit';
import type { Quote } from '@prisma/client';
import { db } from './db';
import { SITE_URL } from './site';
import type { QuoteSettings } from './settings';

export type QuoteLine = {
  label: string;
  description?: string;
  /** Référence catalogue (id de pièce / véhicule) ou référence libre */
  ref?: string;
  qty: number;
  unitHt: number;
  discountPct: number;
  vatRate: number;
  /** Prix d'achat HT unitaire (privé : sert au calcul de marge dans l'admin, jamais affiché au client). */
  costHt?: number;
};

export const QUOTE_STATUS: Record<string, { label: string; tone: 'neutral' | 'green' | 'amber' | 'red' | 'blue' }> = {
  brouillon: { label: 'Brouillon', tone: 'neutral' },
  envoye: { label: 'Envoyé', tone: 'blue' },
  accepte: { label: 'Accepté', tone: 'green' },
  refuse: { label: 'Refusé', tone: 'red' },
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Nettoie les lignes saisies (valeurs numériques, bornes) et ignore les lignes vides. */
export function cleanLines(raw: unknown): QuoteLine[] {
  const arr = Array.isArray(raw) ? raw : [];
  return arr
    .map((l: any) => ({
      label: String(l?.label ?? '').trim().slice(0, 300),
      description: String(l?.description ?? '').trim().slice(0, 2000) || undefined,
      ref: String(l?.ref ?? '').trim().slice(0, 100) || undefined,
      qty: Math.max(0, Number(l?.qty) || 0),
      unitHt: round2(Math.max(0, Number(l?.unitHt) || 0)),
      discountPct: Math.min(100, Math.max(0, Number(l?.discountPct) || 0)),
      vatRate: [0, 5.5, 10, 20].includes(Number(l?.vatRate)) ? Number(l?.vatRate) : 20,
      costHt: Number(l?.costHt) > 0 ? round2(Number(l.costHt)) : undefined,
    }))
    .filter((l) => l.label && l.qty > 0);
}

export const lineTotalHt = (l: QuoteLine) => round2(l.qty * l.unitHt * (1 - l.discountPct / 100));

export function computeTotals(lines: QuoteLine[]) {
  const totalHt = round2(lines.reduce((a, l) => a + lineTotalHt(l), 0));
  const byRate = new Map<number, number>();
  for (const l of lines) byRate.set(l.vatRate, (byRate.get(l.vatRate) ?? 0) + lineTotalHt(l));
  const vat = [...byRate].map(([rate, base]) => ({ rate, base: round2(base), amount: round2((base * rate) / 100) }));
  const totalTva = round2(vat.reduce((a, v) => a + v.amount, 0));
  return { totalHt, totalTva, totalTtc: round2(totalHt + totalTva), vat };
}

/** Prochain numéro : DEV-2026-0001 (séquence par année). */
export async function nextQuoteNumber(now = new Date()) {
  const prefix = `DEV-${now.getFullYear()}-`;
  const last = await db.quote.findFirst({ where: { number: { startsWith: prefix } }, orderBy: { number: 'desc' }, select: { number: true } });
  const n = last ? parseInt(last.number.slice(prefix.length), 10) + 1 : 1;
  return `${prefix}${String(n).padStart(4, '0')}`;
}

/** Montant au format français, sans espaces insécables (non gérés par les polices du PDF). */
export function eur(n: number) {
  return (
    n
      .toFixed(2)
      .replace('.', ',')
      .replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' €'
  );
}

export const frDate = (d: Date | string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Paris' });

export const quotePublicUrl = (q: Pick<Quote, 'token'>) => `${SITE_URL}/devis/${q.token}`;

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------
const INK = '#0b1020';
const MUTED = '#6b7080';
const GREEN = '#16a34a';
const LIME = '#b8f227';

/** Génère le PDF du devis (A4). */
export async function quotePdf(q: Quote, s: QuoteSettings): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', bufferPages: true, margins: { top: 48, bottom: 24, left: 48, right: 48 }, info: { Title: `Devis ${q.number}`, Author: s.companyName } });
  const chunks: Buffer[] = [];
  doc.on('data', (c) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  const lines = cleanLines(q.lines);
  const t = computeTotals(lines);
  const W = doc.page.width - 96;
  const left = 48;

  // En-tête : bandeau, logo et coordonnées
  doc.rect(0, 0, doc.page.width, 96).fill(INK);
  const logo = path.join(process.cwd(), 'public', 'email', 'logo-carlite.png');
  if (existsSync(logo)) doc.image(logo, left, 18, { height: 60 });
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text('DEVIS', left, 26, { width: W, align: 'right' });
  doc.font('Helvetica').fontSize(10).fillColor(LIME).text(`N° ${q.number}`, left, 52, { width: W, align: 'right' });
  doc.fillColor('#ffffff').text(`du ${frDate(q.sentAt ?? q.createdAt)}`, left, 66, { width: W, align: 'right' });

  // Émetteur / client
  let y = 120;
  doc.fillColor(MUTED).fontSize(8).font('Helvetica-Bold').text('ÉMETTEUR', left, y);
  doc.text('CLIENT', left + W / 2 + 10, y);
  y += 12;
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(11).text(s.companyName, left, y, { width: W / 2 - 10 });
  doc.font('Helvetica').fontSize(9.5).fillColor(INK);
  const emitter = [s.address, s.phone && `Tél. ${s.phone}`, s.email, s.siren && `SIREN ${s.siren}`, s.vatNumber && `TVA ${s.vatNumber}`].filter(Boolean).join('\n');
  doc.text(emitter, left, y + 15, { width: W / 2 - 10, lineGap: 1 });
  const cx = left + W / 2 + 10;
  doc.font('Helvetica-Bold').fontSize(11).text(q.clientCompany || q.clientName, cx, y, { width: W / 2 - 10 });
  const client = [q.clientCompany ? q.clientName : null, q.clientAddress, q.clientEmail, q.clientPhone].filter(Boolean).join('\n');
  doc.font('Helvetica').fontSize(9.5).text(client, cx, y + 15, { width: W / 2 - 10, lineGap: 1 });
  y = Math.max(doc.y, y + 70) + 18;

  // Objet + validité
  if (q.title) {
    doc.font('Helvetica-Bold').fontSize(12).fillColor(INK).text(q.title, left, y, { width: W });
    y = doc.y + 4;
  }
  if (q.validUntil) {
    doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(`Devis valable jusqu'au ${frDate(q.validUntil)}`, left, y);
    y = doc.y + 6;
  }
  if (q.intro) {
    doc.font('Helvetica').fontSize(10).fillColor(INK).text(q.intro, left, y + 4, { width: W, lineGap: 2 });
    y = doc.y + 10;
  }

  // Tableau des lignes
  const cols = [
    { k: 'label', w: W - 290, t: 'Désignation', a: 'left' as const },
    { k: 'qty', w: 40, t: 'Qté', a: 'right' as const },
    { k: 'unit', w: 75, t: 'PU HT', a: 'right' as const },
    { k: 'disc', w: 45, t: 'Remise', a: 'right' as const },
    { k: 'vat', w: 45, t: 'TVA', a: 'right' as const },
    { k: 'total', w: 85, t: 'Total HT', a: 'right' as const },
  ];
  const header = () => {
    doc.rect(left, y, W, 22).fill('#f1f2f4');
    let x = left + 6;
    doc.fillColor(MUTED).font('Helvetica-Bold').fontSize(8.5);
    for (const c of cols) {
      doc.text(c.t.toUpperCase(), x, y + 7, { width: c.w - 12, align: c.a });
      x += c.w;
    }
    y += 28;
  };
  header();
  for (const l of lines) {
    const label = l.label + (l.ref && !/^c[a-z0-9]{20,}$/.test(l.ref) ? `  (réf. ${l.ref})` : '');
    doc.font('Helvetica-Bold').fontSize(9.5);
    const h1 = doc.heightOfString(label, { width: cols[0].w - 12 });
    doc.font('Helvetica').fontSize(8.5);
    const h2 = l.description ? doc.heightOfString(l.description, { width: cols[0].w - 12 }) + 2 : 0;
    const rowH = Math.max(h1 + h2, 12) + 10;
    if (y + rowH > doc.page.height - 150) {
      doc.addPage();
      y = 48;
      header();
    }
    let x = left + 6;
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(9.5).text(label, x, y, { width: cols[0].w - 12 });
    if (l.description) doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(l.description, x, y + h1 + 2, { width: cols[0].w - 12 });
    x += cols[0].w;
    const vals = [String(l.qty).replace('.', ','), eur(l.unitHt), l.discountPct ? `${String(l.discountPct).replace('.', ',')} %` : '—', `${String(l.vatRate).replace('.', ',')} %`, eur(lineTotalHt(l))];
    doc.font('Helvetica').fontSize(9.5).fillColor(INK);
    vals.forEach((v, i) => {
      doc.text(v, x, y, { width: cols[i + 1].w - 12, align: 'right' });
      x += cols[i + 1].w;
    });
    y += rowH;
    doc.moveTo(left, y - 5).lineTo(left + W, y - 5).lineWidth(0.5).strokeColor('#e3e5e8').stroke();
  }

  // Totaux
  if (y > doc.page.height - 200) {
    doc.addPage();
    y = 48;
  }
  y += 6;
  const tx = left + W - 230;
  const row = (label: string, value: string, bold = false) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 11 : 9.5).fillColor(INK);
    doc.text(label, tx, y, { width: 130 });
    doc.text(value, tx + 130, y, { width: 100, align: 'right' });
    y += bold ? 20 : 15;
  };
  row('Total HT', eur(t.totalHt));
  for (const v of t.vat) row(`TVA ${String(v.rate).replace('.', ',')} %`, eur(v.amount));
  doc.rect(tx - 8, y - 3, 238, 24).fill(INK);
  doc.fillColor(LIME).font('Helvetica-Bold').fontSize(11).text('Total TTC', tx, y + 4, { width: 130 });
  doc.text(eur(t.totalTtc), tx + 130, y + 4, { width: 100, align: 'right' });
  y += 36;

  // Conditions
  const blocks = [
    q.conditions && { t: 'Conditions', v: q.conditions },
    s.paymentTerms && { t: 'Règlement', v: s.paymentTerms },
    s.bankDetails && { t: 'Coordonnées bancaires', v: s.bankDetails },
  ].filter(Boolean) as { t: string; v: string }[];
  for (const b of blocks) {
    if (y > doc.page.height - 140) {
      doc.addPage();
      y = 48;
    }
    doc.fillColor(MUTED).font('Helvetica-Bold').fontSize(8).text(b.t.toUpperCase(), left, y);
    doc.fillColor(INK).font('Helvetica').fontSize(9).text(b.v, left, y + 11, { width: W, lineGap: 1.5 });
    y = doc.y + 10;
  }

  // Acceptation
  if (y > doc.page.height - 130) {
    doc.addPage();
    y = 48;
  }
  doc.roundedRect(left, y + 4, W, 62, 8).lineWidth(1).strokeColor('#d9dce1').stroke();
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(9.5).text('Bon pour accord', left + 12, y + 14);
  if (q.acceptedAt) {
    doc.font('Helvetica').fontSize(9).fillColor(GREEN).text(`Accepté en ligne le ${frDate(q.acceptedAt)} par ${q.acceptedName ?? 'le client'}`, left + 12, y + 30, { width: W - 24 });
  } else {
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(`Date, nom et signature — ou acceptation en ligne : ${quotePublicUrl(q)}`, left + 12, y + 30, { width: W - 24 });
  }

  // Pied de page sur chaque page
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const fy = doc.page.height - 40;
    doc.font('Helvetica').fontSize(7.5).fillColor(MUTED).text(
      [s.companyName, s.address, s.siren && `SIREN ${s.siren}`, s.footer].filter(Boolean).join(' · '),
      left, fy, { width: W - 60, height: 10, lineBreak: false, ellipsis: true }
    );
    doc.text(`${i + 1} / ${range.count}`, left + W - 50, fy, { width: 50, align: 'right', lineBreak: false });
  }
  doc.end();
  return done;
}
