'use client';
import { startTransition } from 'react';
import { Loader2, Send } from 'lucide-react';
import { useActionState } from '@/lib/use-action-state';

/** Envoi du devis par e-mail (PDF joint, lien d'acceptation en ligne). */
export function SendQuote({ action, defaultTo, defaultSubject, sent }: { action: (prev: string | null, fd: FormData) => Promise<string | null>; defaultTo: string; defaultSubject: string; sent: boolean }) {
  const [msg, run, pending] = useActionState(action, null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => run(fd));
      }}
      className="space-y-3"
    >
      <label className="block"><span className="label">Destinataire</span><input name="to" type="email" defaultValue={defaultTo} className="field" required /></label>
      <label className="block"><span className="label">Copie (facultatif)</span><input name="cc" type="email" className="field" /></label>
      <label className="block"><span className="label">Objet</span><input name="subject" defaultValue={defaultSubject} className="field" /></label>
      <label className="block">
        <span className="label">Message (facultatif)</span>
        <textarea name="message" rows={4} className="field" placeholder="Laissez vide pour le message standard : montant, lien d’acceptation en ligne et PDF joint." />
      </label>
      <button disabled={pending} className="btn-primary w-full">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {sent ? 'Renvoyer le devis' : 'Envoyer le devis'}
      </button>
      {msg && <p className={msg.startsWith('ok:') ? 'text-sm text-brand-700' : 'text-sm text-red-600'}>{msg.startsWith('ok:') ? `✓ Devis envoyé à ${msg.slice(3)} avec le PDF.` : msg}</p>}
    </form>
  );
}
