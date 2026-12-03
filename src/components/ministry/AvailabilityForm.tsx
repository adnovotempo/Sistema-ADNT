import { useState, type ReactNode } from 'react';
import { CalendarX2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/hooks/useToast';
import { addUnavailability, removeUnavailability, type MinistryUnavailability } from '@/services/ministry';
import { isoDateToBrazilian, todayIsoDate } from '@/utils/date';

interface AvailabilityFormProps {
  personId: string;
  items: MinistryUnavailability[];
  /** Nome exibido em cada período, quando a lista reúne várias pessoas. */
  nameOf?: (personId: string) => string;
  canEdit?: boolean;
  onChanged: () => Promise<void>;
  children?: ReactNode;
}

export function AvailabilityForm({ personId, items, nameOf, canEdit = true, onChanged, children }: AvailabilityFormProps) {
  const { showToast } = useToast();
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (task: () => Promise<void>, success: string) => {
    setBusy(true);
    try { await task(); await onChanged(); showToast(success, 'success'); }
    catch { showToast('Não foi possível atualizar a disponibilidade.', 'error'); }
    finally { setBusy(false); }
  };
  const add = () => {
    if (end && end < start) { showToast('A data final deve ser igual ou posterior à inicial.', 'error'); return; }
    void run(async () => {
      await addUnavailability({ pessoa_id: personId, inicio: start, fim: end || start, motivo: reason.trim() || null });
      setStart(''); setEnd(''); setReason('');
    }, 'Indisponibilidade registrada.');
  };

  return <div className="space-y-5">
    {canEdit && <div className="grid gap-4 sm:grid-cols-2">
      {children}
      <Input id="indisponivel-inicio" label="De *" type="date" min={todayIsoDate()} value={start} onChange={(event) => setStart(event.target.value)} />
      <Input id="indisponivel-fim" label="Até (opcional)" type="date" min={start || todayIsoDate()} value={end} onChange={(event) => setEnd(event.target.value)} />
      <Input id="indisponivel-motivo" label="Motivo (opcional)" maxLength={200} value={reason} onChange={(event) => setReason(event.target.value)} />
      <div className="flex items-end"><Button loading={busy} disabled={!personId || !start} onClick={add} className="h-11"><CalendarX2 size={17} />Registrar</Button></div>
    </div>}
    {!items.length ? <p className="text-sm text-surface-600">Nenhuma indisponibilidade registrada.</p> : <ul className="divide-y divide-surface-100">{items.map((item) => <li key={item.id} className="flex items-center gap-3 py-3"><div className="min-w-0 flex-1">{nameOf && <p className="truncate text-sm font-semibold text-surface-900">{nameOf(item.pessoa_id)}</p>}<p className="text-sm text-surface-700">{item.inicio === item.fim ? isoDateToBrazilian(item.inicio) : `${isoDateToBrazilian(item.inicio)} a ${isoDateToBrazilian(item.fim)}`}{item.motivo ? ` · ${item.motivo}` : ''}</p></div>{canEdit && <button type="button" disabled={busy} aria-label="Remover indisponibilidade" onClick={() => void run(() => removeUnavailability(item.id), 'Indisponibilidade removida.')} className="rounded-lg p-2 text-surface-500 transition hover:bg-error-50 hover:text-error-700"><Trash2 size={16} /></button>}</li>)}</ul>}
  </div>;
}
