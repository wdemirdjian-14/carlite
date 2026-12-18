"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { getSetting, saveSetting } from "@/lib/settings";
import { int, str } from "./helpers";

/** Enregistre les réglages d'envoi (chaque formulaire n'envoie que ses champs). */
export async function saveMarketing(back: string, fd: FormData) {
  await requireAdmin();
  const cur = await getSetting("marketing");
  const next = { ...cur };
  for (const k of ["senderName", "replyTo", "postalAddress"] as const) if (fd.has(k)) next[k] = str(fd, k) ?? "";
  if (fd.has("dailyLimit")) next.dailyLimit = Math.min(10000, Math.max(1, int(fd, "dailyLimit")));
  if (fd.has("rateForm")) {
    const clamp = (k: string, min: number, max: number) => Math.min(max, Math.max(min, int(fd, k) || min));
    next.perHour = clamp("perHour", 1, 1000);
    next.warmup = fd.get("warmup") === "on";
    next.warmupStart = clamp("warmupStart", 5, 2000);
    next.warmupGrowth = clamp("warmupGrowth", 5, 100);
    next.weekdaysOnly = fd.get("weekdaysOnly") === "on";
    next.sendFrom = clamp("sendFrom", 0, 23);
    next.sendTo = Math.max(next.sendFrom + 1, clamp("sendTo", 1, 24));
    if (fd.get("resetWarmup") === "on") next.warmupStartedAt = "";
  }
  await saveSetting("marketing", next);
  redirect(`${back}${back.includes("?") ? "&" : "?"}ok=1`);
}

/** Lance tout de suite la lecture des avis de non-remise (adresses invalides). */
export async function checkBouncesNow(back: string) {
  await requireAdmin();
  const { processBounces } = await import("@/lib/bounces");
  const r = await processBounces({ force: true });
  redirect(`${back}${back.includes("?") ? "&" : "?"}${"error" in r ? `bounceErr=${encodeURIComponent(String(r.error).slice(0, 150))}` : "ok=1"}`);
}
