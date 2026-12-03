import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { CalendarX2, Check, X } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/hooks/useToast';
import { answerScale, listMemberScales, listUnavailability, type MemberScaleEntry, type MinistryModule, type MinistryUnavailability } from '@/services/ministry';
import { AvailabilityForm } from './AvailabilityForm';

const MemberScalesContext = createContext<{ module: MinistryModule; entries: MemberScaleEntry[]; reload: () => Promise<void> } | null>(null);

/** Respostas e colegas de escala no Portal. Sem a atualização do banco, fica oculto. */
export function MemberScalesProvider({ module, children }: { module: MinistryModule; children: ReactNode }) {
  const [entries, setEntries] = useState<MemberScaleEntry[]>([]);
  const reload = useCallback(async () => setEntries(await listMemberScales(module)), [module]);
  useEffect(() => { void reload().catch(() => setEntries([])); }, [reload]);
  return <MemberScalesContext.Provider value={{ module, entries, reload }}>{children}</MemberScalesContext.Provider>;
}

export function MemberScaleAnswer({ eventId, start }: { eventId: string; start: string }) {
  const context = useContext(MemberScalesContext);
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const entries = context?.entries.filter((entry) => entry.ensaio_id === eventId) ?? [];
  const mine = entries.find((entry) => entry.minha);
  if (!context || !entries.length) return null;

  const answer = async (value: 'confirmado' | 'recusado') => {
    setBusy(true);
    try {
      await answerScale(context.module, eventId, value, reason);
      await context.reload();
      setDeclining(false); setReason('');
      showToast(value === 'confirmado' ? 'Presença confirmada.' : 'Ausência informada à liderança.', 'success');
    } catch { showToast('Não foi possível registrar sua resposta.', 'error'); }
    finally { setBusy(false); }
  };

  return <div className="border-b border-surface-100 p-5 sm:p-6">
    {mine && new Date(start).getTime() > Date.now() && <div className="mb-5 rounded-2xl bg-surface-50 p-4 ring-1 ring-inset ring-black/[0.05]">
      <p className="text-sm font-bold text-surface-950">{mine.resposta === 'confirmado' ? 'Sua presença está confirmada.' : mine.resposta === 'recusado' ? 'Você informou que não poderá participar.' : 'Você poderá participar?'}</p>
      {declining ? <div className="mt-3 space-y-3"><Input id={`motivo-${eventId}`} label="Motivo (opcional)" maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} /><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setDeclining(false)}>Voltar</Button><Button variant="secondary" loading={busy} onClick={() => void answer('recusado')}>Informar ausência</Button></div></div>
        : <div className="mt-3 flex flex-wrap gap-2">{mine.resposta !== 'confirmado' && <Button loading={busy} onClick={() => void answer('confirmado')}><Check size={16} />Confirmar presença</Button>}{mine.resposta !== 'recusado' && <Button variant="outline" disabled={busy} onClick={() => setDeclining(true)}><X size={16} />Não poderei</Button>}</div>}
    </div>}
    <h4 className="text-sm font-bold text-surface-950">Equipe escalada</h4>
    <ul className="mt-2 divide-y divide-surface-100">{entries.map((entry, index) => <li key={index} className="flex items-center justify-between gap-3 py-2 text-sm"><span className="min-w-0"><span className="font-semibold text-surface-900">{entry.nome}</span><span className="text-surface-600"> · {entry.funcao}</span></span><Badge tone={entry.resposta === 'confirmado' ? 'success' : entry.resposta === 'recusado' ? 'error' : 'neutral'}>{entry.resposta === 'confirmado' ? 'Confirmado' : entry.resposta === 'recusado' ? 'Não poderá' : 'Aguardando'}</Badge></li>)}</ul>
  </div>;
}

export function MemberAvailability({ personId }: { personId: string }) {
  const [items, setItems] = useState<MinistryUnavailability[] | null>(null);
  const load = useCallback(async () => setItems(await listUnavailability([personId])), [personId]);
  useEffect(() => { void load().catch(() => setItems(null)); }, [load]);
  if (!items) return null;
  return <Card className="mt-6 p-5 sm:p-6"><h3 className="flex items-center gap-2 text-lg font-bold text-surface-950"><CalendarX2 size={19} className="text-surface-500" />Minhas indisponibilidades</h3><p className="mb-5 mt-1 text-sm leading-6 text-surface-600">Informe quando não poderá servir. Vale para o Louvor e o Coral.</p><AvailabilityForm personId={personId} items={items} onChanged={load} /></Card>;
}
