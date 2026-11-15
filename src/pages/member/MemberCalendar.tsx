import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin } from 'lucide-react';
import { listPublicAgendaEvents } from '@/services/agenda';
import type { PublicAgendaEvent } from '@/types/agenda';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

const zone = 'America/Sao_Paulo';
const dayKey = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const time = new Intl.DateTimeFormat('pt-BR', { timeZone: zone, dateStyle: 'short', timeStyle: 'short' });
const months = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, i, 1))));

export function MemberCalendar({ congregationId }: { congregationId?: string }) {
  const today = dayKey(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState<string | null>(null);
  const [events, setEvents] = useState<PublicAgendaEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [limited, setLimited] = useState(false);
  const [retry, setRetry] = useState(0);
  const [year, monthNumber] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const offset = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const move = (amount: number) => {
    const next = new Date(Date.UTC(year, monthNumber - 1 + amount, 1));
    setMonth(next.toISOString().slice(0, 7));
    setSelected(null);
  };
  useEffect(() => {
    let active = true;
    setEvents([]); setError(false); setLoading(true);
    if (!congregationId) { setLoading(false); return; }
    const first = month + '-01T00:00:00-03:00';
    const nextMonth = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);
    const last = new Date(new Date(nextMonth + 'T00:00:00-03:00').getTime() - 1).toISOString();
    void listPublicAgendaEvents(first, last, 500).then(items => {
      if (active) {
        setLimited(items.length >= 500);
        setEvents(items.filter(event => event.congregacao_id === congregationId).sort((a, b) => a.data_inicio.localeCompare(b.data_inicio)));
      }
    }).catch(() => { if (active) setError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [congregationId, month, year, monthNumber, retry]);

  const dates = useMemo(() => {
    const result = new Map<string, PublicAgendaEvent[]>();
    for (let d = 1; d <= days; d++) {
      const key = month + '-' + String(d).padStart(2, '0');
      result.set(key, events.filter(event => dayKey(new Date(event.data_inicio)) <= key && dayKey(new Date(event.data_fim)) >= key));
    }
    return result;
  }, [events, days, month]);
  const visible = selected ? dates.get(selected) ?? [] : events;
  return <section aria-label="Calendário da igreja" className="mt-6">
    <Card className="p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" aria-label="Mês anterior" onClick={() => move(-1)}><ChevronLeft size={20} /></Button>
        <h2 aria-live="polite" className="text-center text-lg font-extrabold capitalize">{months[monthNumber - 1]} {year}</h2>
        <Button variant="ghost" size="sm" aria-label="Próximo mês" onClick={() => move(1)}><ChevronRight size={20} /></Button>
      </div>
      <div className="mt-3 flex justify-center"><button type="button" onClick={() => { setMonth(today.slice(0, 7)); setSelected(today); }} className="rounded-full bg-primary-50 px-4 py-2 text-xs font-bold text-primary-800">Hoje</button></div>
      <div className="mt-5 grid grid-cols-7 text-center" aria-label="Dias do mês">
        {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(day => <span key={day} className="pb-3 text-[11px] font-bold text-surface-400">{day}</span>)}
        {Array.from({ length: offset }, (_, index) => <span key={'empty' + index} />)}
        {Array.from({ length: days }, (_, index) => {
          const day = index + 1;
          const key = month + '-' + String(day).padStart(2, '0');
          const count = dates.get(key)?.length || 0;
          return <button type="button" key={key} disabled={loading || error} aria-pressed={selected === key} aria-label={`${day}/${monthNumber}/${year}, ${count} evento(s)`} onClick={() => setSelected(key)} className={`relative mx-auto mb-1 flex h-11 w-full max-w-[48px] flex-col items-center justify-center rounded-xl text-sm font-semibold disabled:opacity-50 ${selected === key ? 'bg-primary-700 text-white' : key === today ? 'bg-primary-50 text-primary-800 ring-1 ring-inset ring-primary-200' : 'text-surface-700 hover:bg-surface-100'}`}>
            {day}<span className={`mt-1 h-1 w-1 rounded-full ${count ? selected === key ? 'bg-white' : 'bg-primary-600' : 'bg-transparent'}`} />
          </button>;
        })}
      </div>
      <p className="mt-3 text-center text-xs text-surface-500">O ponto indica uma programação. Toque no dia para ver.</p>
    </Card>
    {loading ? <p role="status" className="py-6 text-center text-sm text-surface-500">Carregando calendário...</p> : error ? <Card className="mt-4 p-5"><p>Não foi possível carregar este mês.</p><Button className="mt-3" variant="outline" onClick={() => setRetry(value => value + 1)}>Tentar novamente</Button></Card> : <>
      {limited && <p className="mt-3 text-sm text-warning-800">Há muitas programações neste mês. A lista pode estar incompleta.</p>}
      <div className="mt-6 flex items-center justify-between gap-3"><h3 className="font-bold">{selected ? 'Programação de ' + selected.split('-').reverse().join('/') : 'Programações do mês'}</h3>{selected && <button type="button" onClick={() => setSelected(null)} className="text-xs font-bold text-primary-700">Ver mês inteiro</button>}</div>
      {visible.length === 0 ? <p className="mt-3 rounded-xl bg-white p-5 text-sm text-surface-500">Nenhuma programação publicada para este período.</p> : <div className="mt-3 grid gap-3 md:grid-cols-2">{visible.map(event => <Card key={event.id} className={`p-5 ${event.destaque ? 'border-primary-200 bg-primary-50/50' : ''}`}>
        {event.destaque && <p className="mb-2 text-xs font-bold uppercase tracking-wide text-primary-700">Em destaque</p>}
        <h4 className="font-extrabold">{event.titulo}</h4>
        <p className="mt-2 flex items-start gap-2 text-xs text-surface-600"><Clock3 size={14} className="shrink-0" />{time.format(new Date(event.data_inicio))}{event.dia_inteiro ? ' · Dia inteiro' : ''}</p>
        <p className="mt-2 flex items-start gap-2 text-xs text-surface-600"><MapPin size={14} className="shrink-0" />{event.local || 'Local a confirmar'}</p>
        {event.descricao && <p className="mt-3 whitespace-pre-line text-sm leading-6 text-surface-600">{event.descricao}</p>}
      </Card>)}</div>}
    </>}
    <p className="mt-5 flex items-center gap-2 text-xs text-surface-400"><CalendarDays size={14} />Programação publicada da sua congregação · horário de Brasília.</p>
  </section>;
}
