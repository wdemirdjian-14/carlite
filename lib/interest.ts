import 'server-only';
import { syncRequestToContact } from './crm';
import { db } from './db';
import { DEFAULT_FLYER, type Flyer } from './email-template';
import { notifyAdmins } from './push';

/** Nombre de véhicules (question posée sur la page « Je suis intéressé »). */
export const FLEET = ['1 véhicule', '2 à 5', '6 à 15', 'Plus de 15'];

/** Destinataire d'une campagne à partir du jeton de son e-mail. */
export const recipientByToken = (token: string) =>
  db.campaignRecipient.findUnique({ where: { token }, include: { contact: true, campaign: true } });

/**
 * « Je suis intéressé » confirmé depuis un e-mail : crée une demande de devis (visible dans Admin → Demandes),
 * l'associe au contact, met le contact « À contacter » et prévient l'équipe.
 */
export async function registerInterest(token: string, o: { phone?: string; fleet?: string; when?: string; message?: string }) {
  const r = await recipientByToken(token);
  if (!r) return null;
  if (r.interestedAt) return r;
  const f = { ...DEFAULT_FLYER, ...((r.campaign.flyer ?? {}) as Flyer) };
  const topic = r.campaign.layout === 'flyer' ? f.interestTopic : r.campaign.name;
  const c = r.contact;
  const phone = o.phone?.trim().slice(0, 30) || c.phone || '';
  const request = await db.testDriveRequest.create({
    data: {
      type: 'quote',
      firstName: c.firstName || c.company || '',
      lastName: c.lastName || '',
      email: c.email,
      phone,
      vehicleName: topic,
      message: [
        `A cliqué « Je suis intéressé » dans l'e-mail « ${r.campaign.subject} » et demande à être rappelé.`,
        c.company && `Société : ${c.company}`,
        o.fleet && `Nombre de véhicules : ${o.fleet}`,
        o.when && `Meilleur moment pour rappeler : ${o.when}`,
        o.message?.trim() && `Message : ${o.message.trim().slice(0, 2000)}`,
        `Provenance : e-mailing / ${r.campaign.name}`,
      ].filter(Boolean).join('\n'),
    },
  });
  await syncRequestToContact(request.id).catch((e) => console.error('[crm] synchronisation impossible', e));
  const now = new Date();
  await db.campaignRecipient.update({ where: { id: r.id }, data: { interestedAt: now, clickedAt: r.clickedAt ?? now, openedAt: r.openedAt ?? now } });
  if (phone && !c.phone) await db.contact.update({ where: { id: c.id }, data: { phone } });
  await notifyAdmins('demandes', {
    title: `🔥 Intéressé · ${c.company || [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email}`,
    body: `${topic}\nTéléphone : ${phone || '—'}${o.fleet ? `\nVéhicules : ${o.fleet}` : ''}${o.when ? `\nRappel : ${o.when}` : ''}${o.message ? `\n\n${o.message}` : ''}`,
    url: '/admin/demandes',
  }).catch(() => {});
  return r;
}
