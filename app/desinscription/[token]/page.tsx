import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { unsubscribeByToken } from "@/lib/unsubscribe";
import { PageLayout } from "@/components/page-layout";

export const metadata: Metadata = { title: "Désinscription", robots: { index: false, follow: false } };

export default async function UnsubscribePage({ params, searchParams }: { params: { token: string }; searchParams: { ok?: string } }) {
  const { token } = await params;
  const done = (await searchParams).ok;
  const r = await db.campaignRecipient.findUnique({ where: { token }, include: { contact: true } });
  async function confirm(fd: FormData) {
    "use server";
    const scope = fd.get("scope") === "all" ? "all" : "emails";
    await unsubscribeByToken(token, { scope, reason: String(fd.get("reason") ?? "") });
    redirect(`/desinscription/${token}?ok=${scope}`);
  }
  const optedOut = r?.contact.doNotContact;
  return (
    <PageLayout>
    <div className="mx-auto max-w-xl px-4 pt-12 pb-16 text-ink">
      {!r ? (
        <p className="text-center text-lg">Ce lien n'est plus valide.</p>
      ) : done || optedOut ? (
        <div className="text-center">
          <h1 className="text-3xl font-extrabold">C'est fait.</h1>
          <p className="mt-4 text-ink/65">
            {optedOut || done === "all"
              ? <>Nous ne contacterons plus <strong>{r.contact.email}</strong>, ni par e-mail ni par téléphone. Si vous nous écrivez un jour, nous vous répondrons bien sûr.</>
              : <>L'adresse <strong>{r.contact.email}</strong> ne recevra plus nos e-mails d'information. Vous pouvez toujours nous contacter quand vous le souhaitez.</>}
          </p>
        </div>
      ) : (
        <>
          <h1 className="text-center text-3xl font-extrabold">Gérer vos préférences</h1>
          <p className="mt-4 text-center text-ink/65">Adresse concernée : <strong>{r.contact.email}</strong></p>
          <form action={confirm} className="mt-8 space-y-3">
            {r.contact.unsubscribed && <p className="rounded-2xl bg-brand-50 p-4 text-sm text-brand-800">Vous êtes déjà désinscrit des e-mails d'information.</p>}
            <label className="flex cursor-pointer gap-3 rounded-2xl border border-ink/10 p-4 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
              <input type="radio" name="scope" value="emails" defaultChecked={!r.contact.unsubscribed} disabled={r.contact.unsubscribed} className="mt-1 accent-brand-500" />
              <span><span className="block font-semibold text-ink">Ne plus recevoir les e-mails d'information</span><span className="text-sm text-ink/65">Vous ne recevrez plus nos présentations et offres par e-mail.</span></span>
            </label>
            <label className="flex cursor-pointer gap-3 rounded-2xl border border-ink/10 p-4 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
              <input type="radio" name="scope" value="all" defaultChecked={r.contact.unsubscribed} className="mt-1 accent-brand-500" />
              <span><span className="block font-semibold text-ink">Ne plus être contacté du tout</span><span className="text-sm text-ink/65">Ni e-mail, ni appel téléphonique de la part de CARLITE.</span></span>
            </label>
            <label className="block pt-2">
              <span className="label">Une raison ? (facultatif)</span>
              <select name="reason" className="field" defaultValue="">
                <option value="">—</option>
                <option>Je ne suis pas concerné</option>
                <option>Je reçois trop d'e-mails</option>
                <option>Je suis déjà équipé</option>
                <option>Je ne suis plus la bonne personne</option>
                <option>Autre</option>
              </select>
            </label>
            <div className="pt-4 text-center"><button className="btn-primary">Confirmer</button></div>
          </form>
        </>
      )}
    </div>
    </PageLayout>
  );
}
