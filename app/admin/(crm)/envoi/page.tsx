import { Card, Field, Notice, PageTitle, TextArea } from "@/components/crm/ui";
import { SubmitButton } from "@/components/crm/form-parts";
import { SendingSettings } from "@/components/crm/sending-settings";
import { marketingConfigured } from "@/lib/mail";
import { getSetting } from "@/lib/settings";
import { saveMarketing } from "@/app/admin/actions/marketing";

export const metadata = { title: "Réglages d'envoi" };

export default async function EnvoiPage({ searchParams }: { searchParams: { ok?: string; bounceErr?: string } }) {
  const m = await getSetting("marketing");
  return (
    <>
      <PageTitle title="Réglages d'envoi des e-mails" subtitle="Expéditeur, mentions obligatoires et rythme d'envoi des campagnes." />
      <Notice ok={searchParams.ok} />
      {searchParams.bounceErr && <p className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">Lecture des avis de non-remise impossible : {searchParams.bounceErr}</p>}
      {!marketingConfigured() && (
        <p className="mb-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          Aucun serveur d’envoi n’est configuré sur le serveur (variables <code>SMTP_*</code> ou <code>MARKETING_SMTP_*</code> du fichier .env) :
          les campagnes et devis peuvent être préparés mais pas envoyés.
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Expéditeur" className="lg:col-span-2">
          <form action={saveMarketing.bind(null, "/admin/envoi")} className="space-y-4">
            <Field label="Nom de l'expéditeur" name="senderName" defaultValue={m.senderName} required />
            <Field label="Adresse de réponse" name="replyTo" type="email" defaultValue={m.replyTo} hint="Les réponses des clients arrivent ici." />
            <TextArea label="Adresse postale (obligatoire en pied d'e-mail)" name="postalAddress" defaultValue={m.postalAddress} rows={2} />
            <SubmitButton />
          </form>
        </Card>
        <Card title="Rythme d'envoi des campagnes" className="lg:col-span-3">
          <SendingSettings back="/admin/envoi" />
        </Card>
      </div>
    </>
  );
}
