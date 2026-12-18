import { Card, Field, Notice, PageTitle, TextArea } from "@/components/crm/ui";
import { SubmitButton } from "@/components/crm/form-parts";
import Link from "next/link";
import { getSetting } from "@/lib/settings";
import { saveQuoteSettings } from "@/app/admin/actions/quotes";

export const metadata = { title: "Réglages des devis" };

export default async function QuoteSettingsPage({ searchParams }: { searchParams: { ok?: string } }) {
  const s = await getSetting("quote");
  return (
    <>
      <PageTitle title="Réglages des devis" subtitle="Mentions de l’entreprise et conditions reprises sur chaque devis (PDF et page client)." action={<Link href="/admin/devis" className="text-sm font-semibold text-brand-600">← Devis</Link>} />
      <Notice ok={searchParams.ok} />
      <form action={saveQuoteSettings} className="grid gap-6 lg:grid-cols-2">
        <Card title="Entreprise">
          <div className="grid gap-4">
            <Field label="Raison sociale" name="companyName" defaultValue={s.companyName} required />
            <TextArea label="Adresse" name="address" defaultValue={s.address} rows={2} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Téléphone" name="phone" defaultValue={s.phone} />
              <Field label="E-mail" name="email" defaultValue={s.email} />
              <Field label="SIREN / SIRET" name="siren" defaultValue={s.siren} />
              <Field label="N° de TVA intracommunautaire" name="vatNumber" defaultValue={s.vatNumber} />
            </div>
          </div>
        </Card>
        <Card title="Conditions">
          <div className="grid gap-4">
            <Field label="Durée de validité par défaut (jours)" name="validityDays" type="number" defaultValue={s.validityDays} />
            <TextArea label="Conditions par défaut (modifiables sur chaque devis)" name="conditions" defaultValue={s.conditions} rows={4} />
            <TextArea label="Règlement" name="paymentTerms" defaultValue={s.paymentTerms} rows={2} />
            <TextArea label="Coordonnées bancaires (IBAN / BIC)" name="bankDetails" defaultValue={s.bankDetails} rows={2} />
            <TextArea label="Mention en pied de page" name="footer" defaultValue={s.footer} rows={2} />
          </div>
        </Card>
        <div className="lg:col-span-2"><SubmitButton /></div>
      </form>
    </>
  );
}
