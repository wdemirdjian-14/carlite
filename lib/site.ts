import { COMPANY_INFO } from '@/lib/constants';

/** URL publique du site (liens des e-mails, désinscription, suivi). */
export const SITE_URL = (process.env.SITE_URL || process.env.NEXTAUTH_URL || 'https://carlite.fr').replace(/\/$/, '');
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, '');

export const telHref = (phone: string) => 'tel:' + phone.replace(/[^\d+]/g, '').replace(/^0/, '+33');

export { COMPANY_INFO };
