import { useEffect, useState } from 'react';
import { Bell, CalendarDays, Church, Clock3, HeartHandshake, MapPin, Megaphone, Pin, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useAuth } from '@/hooks/useAuth';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { usePermissions } from '@/hooks/usePermissions';
import { listAgendaEvents } from '@/services/agenda';
import { listCommunicationNotices } from '@/services/comunicacao';
import type { AgendaEvent } from '@/types/agenda';
import type { CommunicationNotice } from '@/types/comunicacao';
import { formatCongregationLabel } from '@/utils/format';

const eventDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });
const eventTime = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function DashboardPage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const { usuario } = useCurrentUser();
  const { congregacaoAtual, congregacaoAtualId } = useCongregation();
  const { hasPermission } = usePermissions();
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [notices, setNotices] = useState<CommunicationNotice[]>([]);
  const [noticesLoading, setNoticesLoading] = useState(false);
  const name = usuario?.nome_exibicao || session?.user.name || session?.user.email || 'bem-vindo';
  const canViewAgenda = hasPermission('agenda.visualizar');
  const canViewCommunication = hasPermission('comunicacao.visualizar');
  const stats = [
    { label: 'Pessoas', icon: Users, value: 'Ativo', hint: 'Cadastros disponíveis' },
    { label: 'Famílias', icon: HeartHandshake, value: 'Ativo', hint: 'Núcleos familiares' },
    { label: 'Eventos', icon: CalendarDays, value: canViewAgenda ? String(events.length) : '—', hint: canViewAgenda ? 'Próximos 60 dias' : 'Acesso conforme permissão' },
    { label: 'Avisos', icon: Bell, value: canViewCommunication ? String(notices.length) : '—', hint: canViewCommunication ? 'Publicados agora' : 'Acesso conforme permissão' },
  ];

  useEffect(() => {
    if (!canViewAgenda) { setEvents([]); setEventsLoading(false); return; }
    let active = true;
    const start = new Date();
    const end = new Date(start.getTime() + 60 * 24 * 60 * 60 * 1000);
    setEventsLoading(true);
    void listAgendaEvents({ congregacaoId: congregacaoAtualId ?? undefined, dataInicio: start.toISOString(), dataFim: end.toISOString(), status: 'agendado' })
      .then((items) => { if (active) setEvents(items.slice(0, 4)); })
      .catch(() => { if (active) setEvents([]); })
      .finally(() => { if (active) setEventsLoading(false); });
    return () => { active = false; };
  }, [canViewAgenda, congregacaoAtualId]);

  useEffect(() => {
    if (!canViewCommunication) { setNotices([]); setNoticesLoading(false); return; }
    let active = true;
    setNoticesLoading(true);
    void listCommunicationNotices({ congregacaoId: congregacaoAtualId ?? undefined, situacao: 'ativos' })
      .then((items) => { if (active) setNotices(items.slice(0, 4)); })
      .catch(() => { if (active) setNotices([]); })
      .finally(() => { if (active) setNoticesLoading(false); });
    return () => { active = false; };
  }, [canViewCommunication, congregacaoAtualId]);

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-surface-500">Painel administrativo</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-surface-950 sm:text-4xl">Olá, {name.split(' ')[0]}</h1>
          <p className="mt-2 text-sm text-surface-600">Que bom ter você por aqui. Este é o centro de gestão da nossa igreja.</p>
        </div>
        <Badge tone="primary">Gestão integrada · Etapa 10</Badge>
      </div>

      <Card className="mt-8 flex flex-col gap-4 border-primary-100 bg-primary-50/60 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-700">Contexto atual</p>
          <p className="mt-1 text-sm font-semibold text-surface-900">{congregacaoAtual ? formatCongregationLabel(congregacaoAtual.nome_curto, congregacaoAtual.nome) : 'Nenhuma congregação selecionada'}</p>
        </div>
        <p className="text-xs leading-5 text-surface-600">A seleção é uma preferência de navegação. A autorização continua sendo controlada pelo banco de dados.</p>
      </Card>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, icon: Icon, value, hint }) => (
          <Card key={label} className="p-5">
            <div className="flex items-start justify-between"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-100 text-surface-600"><Icon size={19} /></div><span className={`text-sm font-extrabold ${value === 'Ativo' ? 'text-primary-700' : 'text-surface-300'}`}>{value}</span></div>
            <p className="mt-5 text-sm font-bold text-surface-900">{label}</p>
            <p className="mt-1 text-xs text-surface-500">{hint}</p>
          </Card>
        ))}
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <div><SectionHeading eyebrow="Comunicação" title="Comunicados ativos" />{noticesLoading ? <div className="mt-5 h-52 animate-pulse rounded-2xl bg-surface-100" /> : !canViewCommunication ? <div className="mt-5"><EmptyState title="Comunicação protegida" description="Os avisos aparecem para usuários com permissão de visualização da Comunicação." icon={Megaphone} /></div> : notices.length === 0 ? <div className="mt-5"><EmptyState title="Nenhum comunicado ativo" description="Não há avisos publicados para esta congregação no momento." icon={Megaphone} /></div> : <Card className="mt-5 divide-y divide-surface-100">{notices.map((notice) => <button type="button" key={notice.id} onClick={() => navigate('/dashboard/comunicacao')} className="flex w-full items-start gap-3 p-4 text-left transition hover:bg-surface-50"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700">{notice.fixado ? <Pin size={18} /> : <Megaphone size={18} />}</div><div className="min-w-0"><p className="truncate text-sm font-bold text-surface-950">{notice.titulo}</p><p className="mt-1 line-clamp-2 text-xs leading-5 text-surface-500">{notice.mensagem}</p></div></button>)}</Card>}</div>
        <div><SectionHeading eyebrow="Programação" title="Próximos eventos" />{eventsLoading ? <div className="mt-5 h-52 animate-pulse rounded-2xl bg-surface-100" /> : !canViewAgenda ? <div className="mt-5"><EmptyState title="Agenda protegida" description="Os próximos eventos aparecem para usuários com permissão de visualização da Agenda." icon={CalendarDays} /></div> : events.length === 0 ? <div className="mt-5"><EmptyState title="Nenhum evento próximo" description="Não há programações agendadas para os próximos 60 dias." icon={CalendarDays} /></div> : <Card className="mt-5 divide-y divide-surface-100">{events.map((event) => <button type="button" key={event.id} onClick={() => navigate('/dashboard/agenda')} className="flex w-full items-start gap-3 p-4 text-left transition hover:bg-surface-50"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><CalendarDays size={18} /></div><div className="min-w-0"><p className="truncate text-sm font-bold text-surface-950">{event.titulo}</p><p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-surface-500"><span className="inline-flex items-center gap-1"><Clock3 size={12} />{eventDate.format(new Date(event.data_inicio))}{event.dia_inteiro ? ' · dia inteiro' : ` · ${eventTime.format(new Date(event.data_inicio))}`}</span><span className="inline-flex items-center gap-1"><MapPin size={12} />{event.local || 'Local não informado'}</span></p></div></button>)}</Card>}</div>
      </div>

      <Card className="mt-8 flex flex-col gap-4 bg-surface-950 p-6 text-white sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary-400">Sistema em evolução</p><h2 className="mt-2 text-xl font-bold">Gestão integrada da igreja, da comunicação aos documentos.</h2><p className="mt-2 max-w-xl text-sm leading-6 text-surface-400">Os módulos compartilham a mesma estrutura de congregações e permissões, mantendo comunicados segmentados e arquivos institucionais protegidos.</p></div>
        <Church className="hidden text-primary-500 sm:block" size={42} />
      </Card>
    </div>
  );
}
