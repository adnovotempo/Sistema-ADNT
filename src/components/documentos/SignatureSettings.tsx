import { useCallback, useEffect, useRef, useState } from 'react';
import { PenLine, ShieldCheck, TriangleAlert, Upload } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/hooks/useToast';
import {
  SIGNATURE_SLOTS,
  loadSignatureInfo,
  protectCurrentSignature,
  uploadSignature,
  type LoadedSignature,
  type SignatureSlot,
} from '@/services/assinaturas';

type Loaded = Partial<Record<SignatureSlot, LoadedSignature>>;

/**
 * Assinaturas usadas no cartão de membro e nos certificados. Ficam em área
 * protegida do armazenamento: só quem está logado consegue carregá-las.
 */
export function SignatureSettings() {
  const { showToast } = useToast();
  const [loaded, setLoaded] = useState<Loaded>({});
  const [busy, setBusy] = useState<SignatureSlot | 'todas' | null>(null);
  const inputs = useRef<Partial<Record<SignatureSlot, HTMLInputElement | null>>>({});

  const refresh = useCallback(async () => {
    const entries = await Promise.all(SIGNATURE_SLOTS.map(async ({ slot }) => [slot, await loadSignatureInfo(slot)] as const));
    setLoaded(Object.fromEntries(entries) as Loaded);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const run = async (target: SignatureSlot | 'todas', action: () => Promise<void>, success: string) => {
    if (busy) return;
    setBusy(target);
    try {
      await action();
      await refresh();
      showToast(success, 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Não foi possível guardar a assinatura.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const pending = SIGNATURE_SLOTS.filter(({ slot }) => loaded[slot] && !loaded[slot]?.protegida);
  const protectAll = () => run('todas', async () => {
    for (const { slot } of pending) await protectCurrentSignature(slot);
  }, 'Assinaturas guardadas na área protegida.');

  return (
    <Card className="mt-7 p-5 sm:p-7">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><PenLine size={21} /></span>
        <div className="min-w-0">
          <h2 className="text-xl font-bold">Assinaturas · cartões e certificados</h2>
          <p className="mt-1 text-sm leading-6 text-surface-600">Ficam em área protegida: só quem está logado no sistema consegue carregá-las. Valem para todas as congregações. Use imagem PNG com fundo transparente.</p>
        </div>
      </div>

      {pending.length > 0 && (
        <div role="status" className="mt-5 flex flex-col gap-3 rounded-xl border border-warning-200 bg-warning-50 p-4 text-sm leading-6 text-warning-900 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex gap-2"><TriangleAlert size={18} className="mt-0.5 shrink-0" />{pending.length === 1 ? 'Uma assinatura ainda está' : `${pending.length} assinaturas ainda estão`} na pasta pública do site, aberta a qualquer pessoa.</p>
          <Button className="shrink-0" loading={busy === 'todas'} disabled={busy !== null} onClick={() => void protectAll()}><ShieldCheck size={16} />Proteger agora</Button>
        </div>
      )}

      <ul className="mt-5 grid gap-4 lg:grid-cols-3">
        {SIGNATURE_SLOTS.map(({ slot, label }) => {
          const signature = loaded[slot];
          return (
            <li key={slot} className="flex flex-col rounded-2xl border border-surface-200 p-4">
              <p className="text-sm font-bold text-surface-950">{label}</p>
              <div className="mt-3 flex h-24 items-center justify-center rounded-xl border border-dashed border-surface-300 bg-surface-50 p-2">
                {signature ? <img src={signature.src} alt={`Assinatura: ${label}`} className="max-h-full max-w-full object-contain" /> : <div className="skeleton h-12 w-40" />}
              </div>
              {signature && (
                <p className={`mt-3 flex items-center gap-1.5 text-xs font-semibold ${signature.protegida ? 'text-success-700' : 'text-warning-800'}`}>
                  {signature.protegida ? <ShieldCheck size={14} /> : <TriangleAlert size={14} />}
                  {signature.protegida ? 'Guardada na área protegida' : 'Ainda na pasta pública do site'}
                </p>
              )}
              <input
                ref={(element) => { inputs.current[slot] = element; }}
                type="file"
                accept="image/png"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void run(slot, () => uploadSignature(slot, file), 'Assinatura trocada.');
                }}
              />
              <Button className="mt-4" variant="outline" loading={busy === slot} disabled={busy !== null} onClick={() => inputs.current[slot]?.click()}><Upload size={16} />Trocar imagem</Button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
