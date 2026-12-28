import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock3, MapPin, RefreshCw, Star } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PublicPageHero } from '@/components/public/PublicPageHero';
import { WeeklyServices } from '@/components/public/WeeklyServices';
import { useCongregation } from '@/hooks/useCongregation';
import { fixedServices, getSiteContent, type FixedService } from '@/services/siteContent';
import { listPublicAgendaEvents } from '@/services/agenda';
import type { PublicAgendaEvent } from '@/types/agenda';
import { AGENDA_TYPE_LABELS } from '@/types/agenda';
import { formatCongregationLabel } from '@/utils/format';

const monthTitle = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' });
const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit' });
const shortMonth = new Intl.DateTimeFormat('pt-BR', { month: 'short' });

export function AgendaPage() {
  const [events, setEvents] = useState<PublicAgendaEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  // Cultos fixos da semana: aparecem mesmo sem evento e mesmo se a agenda falhar.
  const [services, setServices] = useState<FixedService[]>([]);
  const { congregacoes } = useCongregation();

  useEffect(() => {
    let active = true;
    getSiteContent()
      .then((site) => { if (active) setServices(fixedServices(site)); })
      .catch(() => { /* Sem os cultos fixos, a agenda segue normalmente. */ });
    return () => { active = false; };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try { setEvents(await listPublicAgendaEvents()); }
    catch { setError(true); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const grouped = useMemo(() => {
    const groups = new Map<string, { date: Date; events: PublicAgendaEvent[] }>();
    events.forEach((event) => {
      const start = new Date(event.data_inicio);
      const key = `${start.getFullYear()}-${start.getMonth()}`;
      const current = groups.get(key) ?? { date: new Date(start.getFullYear(), start.getMonth(), 1), events: [] };
      current.events.push(event);
      groups.set(key, current);
    });
    return Array.from(groups.values());
  }, [events]);

  return <div><PublicPageHero eyebrow="Programação" title="Agenda da igreja" description="Acompanhe cultos, encontros, estudos e momentos especiais da AD Novo Tempo." /><div className="container-page pb-16 pt-2 sm:pb-20">
    {services.length > 0 && <section className="mt-10"><div className="flex items-center gap-3"><span className="h-px flex-1 bg-surface-200" /><h2 className="text-sm font-extrabold uppercase tracking-[0.18em] text-primary-700">Toda semana</h2><span className="h-px flex-1 bg-surface-200" /></div><WeeklyServices services={services} congregacoes={congregacoes} className="mt-6" /></section>}
    {loading ? <div className="mt-10 grid gap-5 md:grid-cols-2"><div className="h-52 animate-pulse rounded-2xl bg-surface-100" /><div className="h-52 animate-pulse rounded-2xl bg-surface-100" /></div> : error ? <Card className="mt-10 p-8 text-center"><CalendarDays size={32} className="mx-auto text-surface-300" /><h2 className="mt-4 text-lg font-bold text-surface-950">Não foi possível carregar a agenda</h2><p className="mt-2 text-sm text-surface-600">Tente novamente em alguns instantes.</p><Button className="mt-5" variant="outline" onClick={() => void load()}><RefreshCw size={16} />Tentar novamente</Button></Card> : events.length === 0 ? (services.length > 0 ? <p className="mt-10 text-center text-sm text-surface-500">Nenhum evento especial publicado no momento.</p> : <div className="mt-10"><EmptyState title="Nenhum evento publicado" description="As próximas programações aparecerão aqui assim que forem cadastradas pela igreja." icon={CalendarDays} /></div>) : <div className="mt-12 space-y-12">{grouped.map((group) => <section key={group.date.toISOString()}><div className="flex items-center gap-3"><span className="h-px flex-1 bg-surface-200" /><h2 className="text-sm font-extrabold uppercase tracking-[0.18em] text-primary-700">{monthTitle.format(group.date)}</h2><span className="h-px flex-1 bg-surface-200" /></div><div className="mt-6 grid gap-5 md:grid-cols-2">{group.events.map((event) => <PublicEventCard key={event.id} event={event} />)}</div></section>)}</div>}
  </div></div>;
}

function PublicEventCard({ event }: { event: PublicAgendaEvent }) {
  const start = new Date(event.data_inicio);
  const end = new Date(event.data_fim);
  const sameDate = start.toDateString() === end.toDateString();
  return <Card className={`relative overflow-hidden p-5 sm:p-6 ${event.destaque ? 'border-primary-200 bg-primary-50/40' : ''}`}>{event.destaque && <div className="absolute right-0 top-0 flex items-center gap-1 rounded-bl-xl bg-primary-600 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-white"><Star size={11} className="fill-current" />Destaque</div>}<div className="flex gap-4"><div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-surface-950 text-white"><span className="text-2xl font-extrabold leading-none">{day.format(start)}</span><span className="mt-1 text-[10px] font-bold uppercase tracking-wide text-primary-400">{shortMonth.format(start).replace('.', '')}</span></div><div className="min-w-0 pt-1"><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary-700">{AGENDA_TYPE_LABELS[event.tipo]}</p><h3 className="mt-1 text-xl font-extrabold text-surface-950">{event.titulo}</h3><p className="mt-1 text-xs font-semibold capitalize text-surface-500">{weekday.format(start)}</p></div></div>{event.descricao && <p className="mt-5 line-clamp-3 text-sm leading-6 text-surface-600">{event.descricao}</p>}<div className="mt-5 space-y-2 border-t border-surface-200 pt-4 text-sm text-surface-600"><p className="flex items-center gap-2"><Clock3 size={16} className="text-primary-600" />{event.dia_inteiro ? 'Evento de dia inteiro' : sameDate ? `${time.format(start)} às ${time.format(end)}` : `${start.toLocaleDateString('pt-BR')} ${time.format(start)} até ${end.toLocaleDateString('pt-BR')} ${time.format(end)}`}</p><p className="flex items-center gap-2"><MapPin size={16} className="text-primary-600" />{event.local || formatCongregationLabel(event.congregacao_nome_curto, event.congregacao_nome)}</p></div><p className="mt-4 text-xs font-semibold text-surface-400">{formatCongregationLabel(event.congregacao_nome_curto, event.congregacao_nome)}</p></Card>;
}
