import { db } from './db';

/**
 * Tâches de fond du serveur : chaque minute, envoi du lot de campagnes de la minute ;
 * toutes les 30 minutes (géré dans processBounces), lecture des avis de non-remise.
 * Un verrou PostgreSQL (advisory lock) garantit qu'un seul passage tourne à la fois,
 * même si plusieurs processus démarrent (rechargement, ancienne version encore en ligne).
 */
const LOCK_ID = 7_340_211; // identifiant arbitraire propre à CARLITE
const g = globalThis as unknown as { __carliteScheduler?: NodeJS.Timeout };

export async function runScheduledJobs() {
  const [{ locked }] = await db.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_lock(${LOCK_ID}) AS locked`;
  if (!locked) return { skipped: 'déjà en cours' };
  try {
    const { processCampaigns } = await import('./campaign-sender');
    const { processBounces } = await import('./bounces');
    const campaigns = await processCampaigns();
    const bounces = await processBounces().catch((e) => ({ error: e instanceof Error ? e.message : String(e) }));
    return { campaigns, bounces };
  } finally {
    await db.$queryRaw`SELECT pg_advisory_unlock(${LOCK_ID})`;
  }
}

export function startScheduler() {
  if (g.__carliteScheduler) return;
  const tick = () => runScheduledJobs().catch((e) => console.error('[campagnes] passage en erreur', e));
  // Premier passage 20 s après le démarrage (le temps que le serveur soit prêt), puis chaque minute.
  setTimeout(tick, 20_000);
  g.__carliteScheduler = setInterval(tick, 60_000);
  console.info('[campagnes] envoi automatique actif (passage chaque minute)');
}
