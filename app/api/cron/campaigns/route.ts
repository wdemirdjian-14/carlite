import { runScheduledJobs } from "@/lib/scheduler";

export const dynamic = "force-dynamic";

/**
 * Déclenchement manuel / externe du passage d'envoi (l'envoi tourne déjà chaque minute dans le serveur).
 * Protégé par CRON_SECRET : Authorization: Bearer <CRON_SECRET>.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  return Response.json(await runScheduledJobs());
}
