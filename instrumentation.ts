/**
 * Démarrage du serveur Next : lance l'envoi automatique des campagnes e-mail
 * (équivalent du cron « chaque minute » d'Alsimat, sans tâche à installer sur le VPS).
 * Le test sur NEXT_RUNTIME doit encadrer l'import pour qu'il soit exclu du bundle « edge ».
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    if (process.env.CAMPAIGN_SCHEDULER !== 'off') {
      const { startScheduler } = await import('./lib/scheduler');
      startScheduler();
    }
  }
}
