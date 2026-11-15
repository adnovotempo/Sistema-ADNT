import { useId, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { uploadSitePhoto } from '@/services/sitePhotos';
import { imageUrl } from '@/services/siteContent';

interface Props {
  label: string;
  value: string;
  onChange: (url: string) => void;
  onBusy: (busy: boolean) => void;
}
export function SitePhotoInput({ label, value, onChange, onBusy }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async (file: File) => {
    setBusy(true); onBusy(true); setError('');
    try { onChange(await uploadSitePhoto(file)); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível enviar a foto.'); }
    finally { setBusy(false); onBusy(false); }
  };
  return <div className="min-w-0 space-y-3">
    <p className="text-sm font-semibold text-surface-800">{label}</p>
    {imageUrl(value) && <img src={value} alt={`Prévia: ${label}`} className="max-h-48 w-full rounded-xl border border-surface-200 bg-surface-50 object-contain" />}
    <input ref={input} id={id} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={`Selecionar ${label}`} disabled={busy} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void send(file); }} />
    <div className="flex flex-wrap gap-2"><Button variant="outline" loading={busy} onClick={() => input.current?.click()}><Upload size={16} />{value ? 'Trocar foto' : 'Enviar foto'}</Button>{value && <Button variant="ghost" disabled={busy} onClick={() => onChange('')}>Remover foto</Button>}</div>
    <p className="text-xs leading-5 text-surface-500">JPG, PNG ou WebP, até 20 MB. Redução automática para até 1920 pixels. Após enviar, clique em Publicar conteúdo.</p>
    {busy && <p role="status" className="text-sm text-primary-700">Preparando e enviando foto…</p>}
    {error && <p role="alert" className="text-sm text-error-700">{error}</p>}
    <details><summary className="cursor-pointer text-xs font-semibold text-surface-500">Usar um link externo</summary><Input label={`Link de ${label}`} className="mt-2" value={value} onChange={event => onChange(event.target.value)} /></details>
  </div>;
}
