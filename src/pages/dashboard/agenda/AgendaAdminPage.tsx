import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Filter, MapPin, Pencil, Plus, Search, Star, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { useCongregation } from '@/hooks/useCongregation';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { cancelAgendaEvent, listAgendaEvents } from '@/services/agenda';
import type { AgendaEvent, AgendaEventStatus, AgendaEventType, AgendaFilters } from '@/types/agenda';
import { AGENDA_STATUS_LABELS, AGENDA_TYPE_LABELS } from '@/types/agenda';
import { formatCongregationLabel } from '@/utils/format';

const monthTitle = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const fullDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });
const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function startOfGrid(month: Date) {
  const value = new Date(month.getFullYear(), month.getMonth(), 1);
  value.setDate(value.getDate() - value.getDay());
  value.setHours(0, 0, 0, 0);
  return value;
}

function calendarDays(month: Date) {
  const first = startOfGrid(month);
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(first);
    day.setDate(first.getDate() + index);
    return day;
  });
}

function sameDay(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth() && left.getDate() === right.getDate();
}

function occursOnDay(event: AgendaEvent, day: Date) {
  const start = new Date(event.data_inicio);
  const end = new Date(event.data_fim);
  const dayStart = new Date(day); dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(day); dayEnd.setHours(23, 59, 59, 999);
  return start <= dayEnd && end >= dayStart;
}

function eventTone(type: AgendaEventType) {
  const tones: Record<AgendaEventType, string> = {
    culto: 'bg-primary-100 text-primary-900 border-primary-200',
    reuniao: 'bg-surface-100 text-surface-800 border-surface-200',
    ensaio: 'bg-warning-100 text-warning-900 border-warning-200',
    ensino: 'bg-success-100 text-success-900 border-success-200',
    evento: 'bg-primary-600 text-white border-primary-700',
    atendimento: 'bg-surface-900 text-white border-surface-950',
    outro: 'bg-surface-100 text-surface-800 border-surface-200',
  };
  return tones[type];
}

export function AgendaAdminPage() {
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [filters, setFilters] = useState<AgendaFilters>({ congregacaoId: congregacaoAtualId ?? undefined });
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AgendaEvent | null>(null);
  const [canceling, setCanceling] = useState(false);
  const canManage = hasPermission('agenda.gerenciar');
  const days = useMemo(() => calendarDays(month), [month]);

  useEffect(() => {
    setFilters((current) => ({ ...current, congregacaoId: congregacaoAtualId ?? undefined }));
  }, [congregacaoAtualId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const gridDays = calendarDays(month);
      const start = new Date(gridDays[0]);
      const end = new Date(gridDays[gridDays.length - 1]); end.setHours(23, 59, 59, 999);
      setEvents(await listAgendaEvents({ ...filters, dataInicio: start.toISOString(), dataFim: end.toISOString() }));
    } catch { showToast('Não foi possível carregar a agenda.', 'error'); }
    finally { setLoading(false); }
  }, [filters, month, showToast]);

  useEffect(() => { void load(); }, [load]);

  const cancel = async () => {
    if (!selected) return;
    setCanceling(true);
    try { await cancelAgendaEvent(selected.id); setSelected(null); showToast('Evento cancelado e preservado na agenda.', 'success'); await load(); }
    catch { showToast('Não foi possível cancelar o evento.', 'error'); }
    finally { setCanceling(false); }
  };

  const activeEvents = events.filter((event) => event.status !== 'cancelado');
  const todayEvents = activeEvents.filter((event) => occursOnDay(event, new Date())).length;
  const publicEvents = activeEvents.filter((event) => event.publico).length;

  return <div className="container-page py-8 sm:py-10">
    <SectionHeading eyebrow="Programação da igreja" title="Agenda" description="Organize cultos, reuniões, ensaios, aulas e eventos. As programações marcadas como públicas aparecem automaticamente no site." action={canManage ? <Button onClick={() => navigate('/dashboard/agenda/novo')}><Plus size={17} />Novo evento</Button> : undefined} />

    <div className="mt-7 grid gap-4 sm:grid-cols-3"><Summary label="Eventos no período" value={activeEvents.length} /><Summary label="Eventos hoje" value={todayEvents} /><Summary label="Publicados no site" value={publicEvents} /></div>

    <Card className="mt-7 p-5 sm:p-6"><div className="flex items-center gap-2"><Filter size={18} className="text-primary-600" /><h2 className="font-bold text-surface-950">Filtros</h2></div><div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-5"><Input label="Buscar" value={filters.busca ?? ''} onChange={(event) => setFilters((current) => ({ ...current, busca: event.target.value || undefined }))} placeholder="Título, descrição ou local" icon={<Search size={16} />} /><Select label="Congregação" name="congregacao" value={filters.congregacaoId ?? ''} onChange={(event) => setFilters((current) => ({ ...current, congregacaoId: event.target.value || undefined }))}><option value="">Todas permitidas</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select><Select label="Tipo" name="tipo" value={filters.tipo ?? ''} onChange={(event) => setFilters((current) => ({ ...current, tipo: event.target.value as AgendaEventType || undefined }))}><option value="">Todos</option>{Object.entries(AGENDA_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><Select label="Status" name="status" value={filters.status ?? ''} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value as AgendaEventStatus || undefined }))}><option value="">Todos</option>{Object.entries(AGENDA_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><div className="flex items-end"><Button variant="outline" fullWidth onClick={() => setFilters({ congregacaoId: congregacaoAtualId ?? undefined })}>Limpar filtros</Button></div></div></Card>

    <Card className="mt-6 overflow-hidden"><div className="flex items-center justify-between border-b border-surface-200 p-4 sm:px-6"><button type="button" className="rounded-lg p-2 text-surface-600 hover:bg-surface-100" onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))} aria-label="Mês anterior"><ChevronLeft size={20} /></button><div className="text-center"><h2 className="text-lg font-extrabold capitalize text-surface-950">{monthTitle.format(month)}</h2><button type="button" className="mt-1 text-xs font-semibold text-primary-700" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Voltar para hoje</button></div><button type="button" className="rounded-lg p-2 text-surface-600 hover:bg-surface-100" onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))} aria-label="Próximo mês"><ChevronRight size={20} /></button></div>
      {loading ? <div className="h-[620px] animate-pulse bg-surface-50" /> : <div className="hidden lg:block"><div className="grid grid-cols-7 border-b border-surface-200 bg-surface-50">{WEEKDAYS.map((weekday) => <div key={weekday} className="px-3 py-2 text-center text-xs font-bold uppercase tracking-wide text-surface-500">{weekday}</div>)}</div><div className="grid grid-cols-7">{days.map((day) => { const dayEvents = events.filter((event) => occursOnDay(event, day)); const outside = day.getMonth() !== month.getMonth(); const isToday = sameDay(day, new Date()); return <div key={day.toISOString()} className={`min-h-32 border-b border-r border-surface-100 p-2 ${outside ? 'bg-surface-50/70' : 'bg-white'}`}><div className={`mb-2 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${isToday ? 'bg-primary-600 text-white' : outside ? 'text-surface-300' : 'text-surface-700'}`}>{day.getDate()}</div><div className="space-y-1">{dayEvents.slice(0, 3).map((event) => { const classes = `block w-full truncate rounded-md border px-2 py-1 text-left text-[11px] font-bold ${eventTone(event.tipo)} ${event.status === 'cancelado' ? 'line-through opacity-50' : ''}`; return canManage ? <button key={event.id} type="button" title={event.titulo} className={classes} onClick={() => navigate(`/dashboard/agenda/${event.id}/editar`)}>{event.destaque && <Star size={10} className="mr-1 inline fill-current" />}{event.dia_inteiro ? '' : `${time.format(new Date(event.data_inicio))} `}{event.titulo}</button> : <div key={event.id} title={event.titulo} className={classes}>{event.dia_inteiro ? '' : `${time.format(new Date(event.data_inicio))} `}{event.titulo}</div>; })}{dayEvents.length > 3 && <p className="px-1 text-[10px] font-semibold text-surface-400">+ {dayEvents.length - 3} evento(s)</p>}</div></div>; })}</div></div>}
    </Card>

    <div className="mt-9"><h2 className="text-2xl font-bold text-surface-950">Eventos do período</h2><p className="mt-1 text-sm text-surface-600">Lista completa do mês exibido no calendário.</p></div>
    {!loading && events.length === 0 ? <div className="mt-5"><EmptyState title="Nenhum evento encontrado" description="Cadastre uma programação ou altere o mês e os filtros." icon={CalendarDays} /></div> : <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{events.map((event) => <Card key={event.id} className={`p-5 ${event.status === 'cancelado' ? 'opacity-65' : ''}`}><div className="flex items-start justify-between gap-3"><span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${eventTone(event.tipo)}`}>{AGENDA_TYPE_LABELS[event.tipo]}</span>{event.destaque && <Star size={17} className="fill-primary-500 text-primary-500" />}</div><h3 className={`mt-4 text-lg font-extrabold text-surface-950 ${event.status === 'cancelado' ? 'line-through' : ''}`}>{event.titulo}</h3><p className="mt-2 flex items-center gap-2 text-sm text-surface-600"><Clock3 size={15} />{formatEventDate(event)}</p><p className="mt-2 flex items-center gap-2 text-sm text-surface-600"><MapPin size={15} />{event.local || 'Local não informado'}</p><p className="mt-2 text-xs font-semibold text-surface-400">{event.congregacao ? formatCongregationLabel(event.congregacao.nome_curto, event.congregacao.nome) : '—'} · {event.publico ? 'Publicado no site' : 'Somente interno'}</p><div className="mt-5 flex justify-end gap-1 border-t border-surface-100 pt-4">{canManage && <><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-primary-50 hover:text-primary-700" aria-label={`Editar ${event.titulo}`} onClick={() => navigate(`/dashboard/agenda/${event.id}/editar`)}><Pencil size={17} /></button>{event.status === 'agendado' && <button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700" aria-label={`Cancelar ${event.titulo}`} onClick={() => setSelected(event)}><XCircle size={17} /></button>}</>}</div></Card>)}</div>}

    <ConfirmDialog open={Boolean(selected)} title="Cancelar evento?" description={selected ? `O evento “${selected.titulo}” será marcado como cancelado e continuará no histórico da agenda. Eventos cancelados deixam de aparecer no site público.` : ''} confirmLabel="Cancelar evento" loading={canceling} onCancel={() => setSelected(null)} onConfirm={() => void cancel()} />
  </div>;
}

function Summary({ label, value }: { label: string; value: number }) {
  return <Card className="p-5"><p className="text-xs font-semibold text-surface-500">{label}</p><p className="mt-1 text-2xl font-extrabold text-surface-950">{value}</p></Card>;
}

function formatEventDate(event: AgendaEvent) {
  const start = new Date(event.data_inicio);
  const end = new Date(event.data_fim);
  if (event.dia_inteiro) return `${fullDate.format(start)} · dia inteiro`;
  if (sameDay(start, end)) return `${fullDate.format(start)} · ${time.format(start)}–${time.format(end)}`;
  return `${fullDate.format(start)} ${time.format(start)} até ${fullDate.format(end)} ${time.format(end)}`;
}
