import { useCallback, useState } from 'react';
import { Bell, CalendarDays, Clock3, MapPin, Megaphone, Pin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { CardsPanel, FinancePanel, PendingPanel, PeoplePanel, TeachingPanel } from '@/components/dashboard/DashboardPanels';
import { useAuth } from '@/hooks/useAuth';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useDashboardResource } from '@/hooks/useDashboardResource';
import { usePermissions } from '@/hooks/usePermissions';
import { NAV_ITEMS } from '@/lib/navigation';
import { listAgendaEvents } from '@/services/agenda';
import { listCommunicationNotices } from '@/services/comunicacao';
import { ROLE_LABELS } from '@/types/usuario';
import { dashboardToday } from '@/utils/dashboard';
import { formatCongregationLabel } from '@/utils/format';

const eventDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'America/Sao_Paulo' });
const eventTime = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

export function DashboardPage() {
  const { session } = useAuth();
  const { usuario } = useCurrentUser();
  const { congregacaoAtual, congregacaoAtualId, loading: congregationLoading } = useCongregation();
  const { hasPermission } = usePermissions();
  const [months, setMonths] = useState(6);
  const [today] = useState(() => dashboardToday());
  const name = usuario?.nome_exibicao || session?.user.name || session?.user.email || 'bem-vindo';
  const canViewPeople = hasPermission('pessoas.visualizar');
  const canViewCards = hasPermission('cartoes.visualizar');
  const canViewPending = hasPermission('pre_cadastros.visualizar');
  const canViewFinance = hasPermission('financeiro.visualizar');
  const canViewTeaching = hasPermission('ensino.visualizar');
  const canViewAgenda = hasPermission('agenda.visualizar');
  const canViewCommunication = hasPermission('comunicacao.visualizar');
  const scopeKey = session && congregacaoAtualId && !congregationLoading ? `${session.user.id}:${congregacaoAtualId}` : null;
  const quickLinks = NAV_ITEMS.filter((item) => item.enabled && item.requiredPermission && hasPermission(item.requiredPermission));
  const loadEvents = useCallback(() => {
    const start = new Date();
    const end = new Date(start.getTime() + 60 * 24 * 60 * 60 * 1000);
    return listAgendaEvents({ congregacaoId: congregacaoAtualId!, dataInicio: start.toISOString(), dataFim: end.toISOString(), status: 'agendado' });
  }, [congregacaoAtualId]);
  const loadNotices = useCallback(() => listCommunicationNotices({ congregacaoId: congregacaoAtualId!, situacao: 'ativos' }), [congregacaoAtualId]);
  const events = useDashboardResource(scopeKey && canViewAgenda ? `${scopeKey}:agenda` : null, loadEvents);
  const notices = useDashboardResource(scopeKey && canViewCommunication ? `${scopeKey}:notices` : null, loadNotices);
  const props = { congregation: congregacaoAtualId!, scopeKey: scopeKey!, today, months };
  const financeFirst = usuario?.role === 'tesouraria_geral' || usuario?.role === 'tesouraria_congregacao';

  return <div className="container-page space-y-8 py-6 sm:py-8">
    <header className="relative overflow-hidden rounded-3xl bg-surface-950 p-6 text-white sm:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full bg-primary-600/20 blur-3xl" />
      <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-primary-300">Panorama da igreja</p><h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Olá, {name.split(' ')[0]}</h1><p className="mt-3 max-w-xl text-sm leading-6 text-surface-300">Pessoas, cuidado e gestão. Acompanhe os indicadores e as prioridades das suas áreas.</p><div className="mt-5 flex flex-wrap gap-2"><span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-sm font-semibold">{usuario ? ROLE_LABELS[usuario.role] : 'Painel de gestão'}</span><span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-surface-200">{congregationLoading ? 'Carregando congregação…' : congregacaoAtual ? formatCongregationLabel(congregacaoAtual.nome_curto, congregacaoAtual.nome) : 'Selecione uma congregação'}</span></div></div>
        <div className="shrink-0"><p className="mb-2 text-sm text-surface-300">{new Date(`${today}T12:00:00Z`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' })}</p><label htmlFor="dashboard-period" className="mb-2 block text-sm font-semibold text-surface-200">Período dos gráficos</label><select id="dashboard-period" value={months} onChange={(event) => setMonths(Number(event.target.value))} className="w-full cursor-pointer rounded-xl border border-white/20 bg-surface-900 px-4 py-3 text-sm font-semibold text-white transition duration-200 hover:border-white/40 focus:outline-none focus:ring-4 focus:ring-primary-400/40"><option value={6}>Últimos 6 meses</option><option value={12}>Últimos 12 meses</option></select></div>
      </div>
    </header>

    {!scopeKey ? <Card className="p-6"><p role="status" className="text-sm text-surface-600">{congregationLoading ? 'Carregando o contexto da congregação…' : 'Selecione uma congregação no cabeçalho para acompanhar seus indicadores.'}</p></Card> : <>
      {canViewPending && <PendingPanel {...props} />}
      {canViewFinance && financeFirst && <FinancePanel {...props} />}
      {canViewPeople && <PeoplePanel {...props} />}
      {canViewCards && <CardsPanel {...props} />}
      {canViewFinance && !financeFirst && <FinancePanel {...props} />}
      {canViewTeaching && <TeachingPanel {...props} />}

      {(canViewAgenda || canViewCommunication) && <div className={`grid gap-5 ${canViewAgenda && canViewCommunication ? 'xl:grid-cols-2' : ''}`}>
        {canViewAgenda && <Card className="min-w-0 overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-100 p-5 sm:px-6"><h2 className="flex items-center gap-2 font-bold text-surface-950"><CalendarDays size={19} className="text-primary-600" />Próximos eventos</h2><Link to="/dashboard/agenda" className="text-sm font-bold text-primary-700 hover:underline">Ver agenda</Link></div>
          {events.loading ? <p role="status" className="p-6 text-sm text-surface-600">Carregando programação…</p> : events.error ? <div className="p-6"><p role="alert" className="text-sm text-error-700">Não foi possível carregar a agenda.</p><Button onClick={events.retry} variant="outline" className="mt-3">Tentar novamente</Button></div> : !events.data?.length ? <p className="p-6 text-sm text-surface-600">Nenhum evento agendado para os próximos 60 dias.</p> : <><p className="px-6 pt-4 text-sm text-surface-600">{events.data.length} evento(s) nos próximos 60 dias</p><ul className="divide-y divide-surface-100">{events.data.slice(0, 4).map((event) => <li key={event.id}><Link to="/dashboard/agenda" className="flex items-start gap-3 p-5 transition hover:bg-surface-50 sm:px-6"><span className="rounded-xl bg-primary-50 p-2.5 text-primary-700"><CalendarDays size={19} /></span><div className="min-w-0"><h3 className="text-sm font-bold text-surface-950">{event.titulo}</h3><p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-surface-600"><Clock3 size={13} />{eventDate.format(new Date(event.data_inicio))}{event.dia_inteiro ? ' · dia inteiro' : ` · ${eventTime.format(new Date(event.data_inicio))}`}</p><p className="mt-1 flex items-center gap-1.5 text-sm text-surface-600"><MapPin size={13} />{event.local || 'Local não informado'}</p></div></Link></li>)}</ul></>}
        </Card>}
        {canViewCommunication && <Card className="min-w-0 overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-100 p-5 sm:px-6"><h2 className="flex items-center gap-2 font-bold text-surface-950"><Bell size={19} className="text-primary-600" />Comunicados</h2><Link to="/dashboard/comunicacao" className="text-sm font-bold text-primary-700 hover:underline">Ver comunicados</Link></div>
          {notices.loading ? <p role="status" className="p-6 text-sm text-surface-600">Carregando comunicados…</p> : notices.error ? <div className="p-6"><p role="alert" className="text-sm text-error-700">Não foi possível carregar os comunicados.</p><Button onClick={notices.retry} variant="outline" className="mt-3">Tentar novamente</Button></div> : !notices.data?.length ? <p className="p-6 text-sm text-surface-600">Nenhum comunicado ativo nesta congregação.</p> : <><p className="px-6 pt-4 text-sm text-surface-600">{notices.data.length} comunicado(s) ativo(s)</p><ul className="divide-y divide-surface-100">{notices.data.slice(0, 4).map((notice) => <li key={notice.id}><Link to="/dashboard/comunicacao" className="flex items-start gap-3 p-5 transition hover:bg-surface-50 sm:px-6"><span className="rounded-xl bg-primary-50 p-2.5 text-primary-700">{notice.fixado ? <Pin size={19} /> : <Megaphone size={19} />}</span><div className="min-w-0"><h3 className="text-sm font-bold text-surface-950">{notice.titulo}</h3><p className="mt-2 line-clamp-3 text-sm leading-6 text-surface-600">{notice.mensagem}</p></div></Link></li>)}</ul></>}
        </Card>}
      </div>}
    </>}

    <section aria-label="Acesso rápido"><div className="mb-4 flex flex-wrap items-end justify-between gap-3"><h2 className="text-xl font-extrabold text-surface-950">Seu espaço de trabalho</h2><Badge tone="neutral">Áreas disponíveis para você</Badge></div>{quickLinks.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{quickLinks.map(({ path, label, icon: Icon }) => <Link key={path} to={path} className="flex items-center gap-3 rounded-xl border border-surface-200 bg-white p-4 text-sm font-semibold text-surface-800 shadow-sm transition hover:border-primary-300 hover:bg-primary-50"><Icon size={19} className="shrink-0 text-primary-700" />{label}</Link>)}</div> : <Card className="p-6"><p className="text-sm text-surface-600">Nenhuma área habilitada para seu acesso no momento.</p></Card>}</section>
  </div>;
}
