"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { contactForEmail } from "@/lib/direct-mail";
import { renderEmail } from "@/lib/email-template";
import { sendRichMail } from "@/lib/mail";
import { cleanLines, computeTotals, eur, nextQuoteNumber, quotePdf, quotePublicUrl, QUOTE_STATUS } from "@/lib/quotes";
import { getSetting } from "@/lib/settings";
import { str } from "./helpers";

const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

/** Crée ou met à jour un devis (lignes envoyées en JSON par l'éditeur). */
export async function saveQuote(id: string | null, fd: FormData) {
  const admin = await requireAdmin();
  const clientEmail = (str(fd, "clientEmail") ?? "").toLowerCase();
  const clientName = str(fd, "clientName") ?? "";
  if (!clientName || !isEmail(clientEmail)) throw new Error("Nom et e-mail du client obligatoires.");
  let lines;
  try {
    lines = cleanLines(JSON.parse(String(fd.get("lines") ?? "[]")));
  } catch {
    throw new Error("Lignes du devis illisibles.");
  }
  const totals = computeTotals(lines);
  const validUntil = str(fd, "validUntil");
  let contactId = str(fd, "contactId");
  if (!contactId) {
    const c = await contactForEmail(clientEmail, { firstName: clientName.split(" ")[0], lastName: clientName.split(" ").slice(1).join(" ") || null, company: str(fd, "clientCompany") });
    contactId = c.id;
  }
  const data = {
    clientName, clientEmail, clientCompany: str(fd, "clientCompany"), clientPhone: str(fd, "clientPhone"), clientAddress: str(fd, "clientAddress"),
    title: str(fd, "title"), intro: str(fd, "intro"), conditions: str(fd, "conditions"),
    validUntil: validUntil ? new Date(`${validUntil}T12:00:00Z`) : null,
    lines: lines as any, totalHt: totals.totalHt, totalTva: totals.totalTva, totalTtc: totals.totalTtc,
    contactId, requestId: str(fd, "requestId"),
  };
  let saved;
  if (id) {
    const cur = await db.quote.findUniqueOrThrow({ where: { id } });
    if (cur.status === "accepte") throw new Error("Un devis accepté ne peut plus être modifié : dupliquez-le.");
    saved = await db.quote.update({ where: { id }, data });
  } else {
    // Numéro unique : en cas de création simultanée, on retente avec le numéro suivant.
    for (let i = 0; ; i++) {
      try {
        saved = await db.quote.create({ data: { ...data, number: await nextQuoteNumber(), createdBy: admin.email } });
        break;
      } catch (e: any) {
        if (e?.code !== "P2002" || i > 4) throw e;
      }
    }
    await db.activity.create({ data: { contactId, type: "devis", title: `Devis ${saved.number} créé (${eur(saved.totalHt)} HT)`, author: admin.email, requestId: data.requestId } });
  }
  revalidatePath("/admin/devis");
  redirect(`/admin/devis/${saved.id}?ok=1`);
}

/** Envoie le devis par e-mail (PDF joint + lien de consultation et d'acceptation en ligne). */
export async function sendQuote(id: string, _prev: string | null, fd: FormData): Promise<string | null> {
  const admin = await requireAdmin();
  const q = await db.quote.findUniqueOrThrow({ where: { id } });
  const to = (str(fd, "to") ?? q.clientEmail).toLowerCase();
  const cc = str(fd, "cc") ?? "";
  if (!isEmail(to)) return "Adresse du destinataire invalide.";
  if (cc && !isEmail(cc)) return "Adresse en copie invalide.";
  if (!cleanLines(q.lines).length) return "Le devis ne contient aucune ligne.";
  const [s, m] = await Promise.all([getSetting("quote"), getSetting("marketing")]);
  const link = quotePublicUrl(q);
  const subject = str(fd, "subject") ?? `Votre devis ${q.number} – CARLITE`;
  const body =
    str(fd, "message") ??
    `Bonjour ${q.clientName},\n\nVeuillez trouver ci-joint notre devis **${q.number}**${q.title ? ` : ${q.title}` : ""}, d'un montant de **${eur(q.totalTtc)} TTC** (${eur(q.totalHt)} HT).\n\nVous pouvez le consulter et l'accepter en ligne en un clic.\n\nNous restons à votre disposition pour toute question.\n\nBien cordialement,\nL'équipe CARLITE`;
  const { html, text } = renderEmail({
    subject, body, merge: { prenom: q.clientName.split(" ")[0], nom: null, societe: q.clientCompany, ville: null },
    ctaLabel: "Consulter et accepter le devis", ctaUrl: link, senderName: m.senderName, postalAddress: m.postalAddress,
  });
  try {
    const pdf = await quotePdf(q, s);
    await sendRichMail({
      to, cc, subject, html, text, fromName: m.senderName, replyTo: m.replyTo || admin.email,
      attachments: [{ filename: `Devis-${q.number}.pdf`, content: pdf, contentType: "application/pdf" }],
    });
  } catch (e) {
    return e instanceof Error ? e.message : "Échec de l'envoi.";
  }
  const now = new Date();
  await db.quote.update({ where: { id }, data: { status: q.status === "brouillon" ? "envoye" : q.status, sentAt: now, sentTo: to } });
  if (q.contactId) {
    await db.activity.create({
      data: { contactId: q.contactId, type: "devis", title: `Devis ${q.number} envoyé à ${to} (${eur(q.totalTtc)} TTC)`, content: body, author: admin.email, requestId: q.requestId },
    });
    const c = await db.contact.findUnique({ where: { id: q.contactId }, select: { status: true } });
    if (c && ["nouveau", "a_contacter", "en_discussion"].includes(c.status))
      await db.contact.update({ where: { id: q.contactId }, data: { status: "devis_envoye", lastContactAt: now } });
  }
  if (q.requestId) {
    await db.requestNote.create({ data: { requestId: q.requestId, kind: "note", content: `Devis ${q.number} envoyé à ${to} (${eur(q.totalTtc)} TTC)`, authorId: admin.id || null, authorName: admin.name, authorEmail: admin.email } });
    await db.testDriveRequest.updateMany({ where: { id: q.requestId, status: "pending" }, data: { status: "in_progress" } });
  }
  revalidatePath(`/admin/devis/${id}`);
  return `ok:${to}`;
}

/** Statut saisi à la main (accord reçu par téléphone, refus…). */
export async function setQuoteStatus(id: string, fd: FormData) {
  const admin = await requireAdmin();
  const status = str(fd, "status") ?? "";
  if (!QUOTE_STATUS[status]) redirect(`/admin/devis/${id}`);
  const q = await db.quote.findUniqueOrThrow({ where: { id } });
  const now = new Date();
  await db.quote.update({
    where: { id },
    data: {
      status,
      acceptedAt: status === "accepte" ? q.acceptedAt ?? now : null,
      acceptedName: status === "accepte" ? q.acceptedName ?? `Saisi par ${admin.name}` : null,
      refusedAt: status === "refuse" ? q.refusedAt ?? now : null,
    },
  });
  if (q.contactId && q.status !== status) {
    await db.activity.create({ data: { contactId: q.contactId, type: "devis", title: `Devis ${q.number} : ${QUOTE_STATUS[q.status]?.label} → ${QUOTE_STATUS[status].label}`, author: admin.email } });
    if (status === "accepte") await db.contact.update({ where: { id: q.contactId }, data: { status: "gagne", segment: "client" } });
  }
  redirect(`/admin/devis/${id}?ok=1`);
}

export async function duplicateQuote(id: string) {
  const admin = await requireAdmin();
  const q = await db.quote.findUniqueOrThrow({ where: { id } });
  const s = await getSetting("quote");
  const copy = await db.quote.create({
    data: {
      number: await nextQuoteNumber(), contactId: q.contactId, requestId: q.requestId,
      clientName: q.clientName, clientCompany: q.clientCompany, clientEmail: q.clientEmail, clientPhone: q.clientPhone, clientAddress: q.clientAddress,
      title: q.title, intro: q.intro, lines: q.lines ?? [], conditions: q.conditions,
      validUntil: new Date(Date.now() + s.validityDays * 86400_000),
      totalHt: q.totalHt, totalTva: q.totalTva, totalTtc: q.totalTtc, createdBy: admin.email,
    },
  });
  redirect(`/admin/devis/${copy.id}?ok=1`);
}

export async function deleteQuote(id: string) {
  await requireAdmin();
  await db.quote.delete({ where: { id } });
  redirect("/admin/devis?ok=1");
}

/** Réglages des devis (mentions, conditions, règlement, RIB). */
export async function saveQuoteSettings(fd: FormData) {
  await requireAdmin();
  const cur = await getSetting("quote");
  const next = { ...cur };
  for (const k of ["companyName", "address", "phone", "email", "siren", "vatNumber", "conditions", "paymentTerms", "bankDetails", "footer"] as const)
    if (fd.has(k)) next[k] = str(fd, k) ?? "";
  if (fd.has("validityDays")) next.validityDays = Math.min(365, Math.max(1, Number(fd.get("validityDays")) || 30));
  const { saveSetting } = await import("@/lib/settings");
  await saveSetting("quote", next);
  redirect("/admin/devis/reglages?ok=1");
}
