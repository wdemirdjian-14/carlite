import 'server-only';
import { sendMail } from './mail';
import { SITE_URL } from './site';

/**
 * Alertes de l'équipe (campagne terminée, envoi suspendu, « ne plus contacter »…).
 * Sur Alsimat il s'agit de notifications push ; sur CARLITE, d'un e-mail à EMAIL_TO_LEADS.
 */
export async function notifyAdmins(_topic: string, n: { title: string; body: string; url?: string; tag?: string }) {
  const to = (process.env.EMAIL_TO_LEADS || 'wd@carlite.fr').split(',').map((s) => s.trim()).filter(Boolean);
  if (!to.length) return 0;
  const ok = await sendMail({ to, subject: `[CARLITE] ${n.title}`, text: `${n.body}${n.url ? `\n\n${SITE_URL}${n.url}` : ''}` });
  return ok ? to.length : 0;
}
