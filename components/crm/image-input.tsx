'use client';
import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';

/**
 * Image d'une campagne : URL saisie ou fichier envoyé (même circuit que les photos de l'admin :
 * bucket S3 si configuré, sinon stockage sur le serveur sous /media/).
 */
export function ImageInput({ name, defaultValue = [] }: { name: string; defaultValue?: string[] }) {
  const [url, setUrl] = useState(defaultValue[0] ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const upload = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    setError('');
    try {
      const pre = await fetch('/api/admin/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fileName: f.name, contentType: f.type }) });
      const { uploadUrl, publicUrl, error: err } = await pre.json();
      if (!pre.ok) throw new Error(err || 'Envoi impossible');
      const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': f.type }, body: f });
      if (!put.ok) throw new Error('Envoi impossible');
      setUrl(publicUrl);
    } catch (e: any) {
      setError(e?.message || 'Envoi impossible');
    }
    setBusy(false);
    if (input.current) input.current.value = '';
  };

  return (
    <div>
      <input type="hidden" name={name} value={url} />
      {url && (
        <div className="relative mb-2 inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className="h-28 rounded-xl border border-ink/10 object-cover" />
          <button type="button" onClick={() => setUrl('')} className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-white text-red-600 shadow" aria-label="Retirer l'image">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://… ou /images/…" className="field flex-1 !py-2.5" />
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="btn-ghost !py-2.5 text-ink">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Envoyer une image
        </button>
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
