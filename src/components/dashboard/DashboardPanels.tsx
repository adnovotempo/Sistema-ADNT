import { useCallback, type ReactNode } from 'react';
import { ArrowUpRight, Cake, CheckCircle2, ClipboardList, CreditCard, GraduationCap, MessageCircle, UserMinus, UserPlus, Users, Wallet, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { CountUp } from '@/components/ui/CountUp';
import { useDashboardResource } from '@/hooks/useDashboardResource';
import { loadDashboardCards, loadDashboardClasses, loadDashboardFinance, loadDashboardPending, loadDashboardPeople } from '@/services/dashboard';
import { birthdayWhatsApp } from '@/utils/birthday';
import { dashboardMonths, isBirthdayToday, summarizeCards, summarizeFinance, summarizePeople } from '@/utils/dashboard';
import { FinanceChart, RegistrationChart, StatusDonut } from './DashboardCharts';

interface PanelProps { congregation: string; scopeKey: string; today: string; months: number }
const integer = new Intl.NumberFormat('pt-BR');
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function Metric({ label, value, hint, icon: Icon, tone = 'neutral' }: { label: string; value: number | string; hint: string; icon: LucideIcon; tone?: 'neutral' | 'primary' | 'green' | 'amber' | 'slate' }) {
  const accent = { neutral: '', slate: '', primary: 'text-primary-700', green: 'text-secondary-700', amber: 'text-warning-700' }[tone];
  return <Card className="group p-5 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-elevated sm:p-6">
    <div className="flex items-start justify-between gap-3">
      <p className="text-[13px] font-medium text-surface-500">{label}</p>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-100 text-surface-500 ring-1 ring-inset ring-black/[0.04] transition-colors duration-200 group-hover:bg-primary-50 group-hover:text-primary-600"><Icon size={17} strokeWidth={2} /></span>
    </div>
    <p className={`mt-3 break-words font-display text-[2rem] font-bold leading-[1.05] tracking-[-0.03em] tabular-nums sm:text-4xl ${accent || 'text-surface-950'}`}>{typeof value === 'number' ? <CountUp value={value} format={integer.format} /> : value}</p>
    <p className="mt-2 text-[13px] leading-5 text-surface-500">{hint}</p>
  </Card>;
}

function SectionHeader({ eyebrow, title, to, action }: { eyebrow: string; title: string; to: string; action: string }) {
  return <div className="flex flex-wrap items-end justify-between gap-3">
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-surface-500">{eyebrow}</p>
      <h2 className="mt-1.5 font-display text-2xl font-bold leading-[1.1] tracking-[-0.02em] text-surface-950">{title}</h2>
    </div>
    <SectionLink to={to}>{action}</SectionLink>
  </div>;
}

function SectionLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="group inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-surface-600 transition-all duration-200 ease-out hover:bg-white hover:text-primary-700 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 active:scale-[0.97]">{children}<ArrowUpRight size={15} className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link>;
}

function ResourceState({ loading, error, retry, label, children }: { loading: boolean; error: boolean; retry: () => void; label: string; children: ReactNode }) {
  if (loading) return <Card className="p-6" role="status" aria-label={`Carregando ${label}`}><div className="skeleton h-5 w-40" /><div className="skeleton mt-5 h-48 rounded-xl" /><p className="mt-3 text-sm text-surface-600">Carregando {label}…</p></Card>;
  if (error) return <Card className="p-6"><p role="alert" className="text-sm text-error-700">Não foi possível carregar {label}. Os demais indicadores continuam disponíveis.</p><Button variant="outline" className="mt-4" onClick={retry}>Tentar novamente</Button></Card>;
  return <>{children}</>;
}

export function PeoplePanel({ congregation, scopeKey, today, months: monthCount }: PanelProps) {
  const load = useCallback(() => loadDashboardPeople(congregation), [congregation]);
  const resource = useDashboardResource(`${scopeKey}:people`, load);
  const months = dashboardMonths(today, monthCount);
  const summary = resource.data ? summarizePeople(resource.data, today, months) : null;
  const birthdays = summary ? [...summary.birthdaysToday, ...summary.birthdays.filter((person) => !isBirthdayToday(person.data_nascimento!, today) && person.data_nascimento!.slice(8) > today.slice(8)), ...summary.birthdays.filter((person) => person.data_nascimento!.slice(8) < today.slice(8))] : [];
  return <section aria-label="Indicadores da secretaria" className="space-y-5">
    <SectionHeader eyebrow="Secretaria" title="Pessoas e vida da igreja" to="/dashboard/pessoas" action="Gerenciar pessoas" />
    <ResourceState {...resource} label="os indicadores de pessoas">{summary && <>
      <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Users} label="Membros ativos" value={summary.status.ativo} hint="Pessoas com situação ativa hoje" />
        <Metric icon={UserPlus} label="Cadastros neste mês" value={summary.thisMonth} hint="Da data de cadastro até hoje" />
        <Metric icon={UserMinus} label="Inativos e saídas" value={summary.outsideActive} hint={`${summary.status.inativo} inativos · ${summary.status.transferido} transferidos · ${summary.status.falecido} falecidos`} />
        <Metric icon={Cake} tone={summary.birthdaysToday.length ? 'primary' : 'neutral'} label="Aniversariantes hoje" value={summary.birthdaysToday.length} hint={`${summary.birthdays.length} aniversariante(s) neste mês`} />
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
        <Card className="min-w-0 p-5 sm:p-6"><div className="mb-6 flex flex-wrap items-start justify-between gap-4"><div><h3 className="font-bold text-surface-950">Evolução dos cadastros</h3><p className="mt-1 text-sm text-surface-600">Últimos {monthCount} meses · mês atual até hoje</p></div><Badge tone="primary">{summary.totalPeriod} no período</Badge></div><RegistrationChart points={summary.monthly} /><p className="mt-4 text-sm leading-6 text-surface-600">Novos cadastros pela data informada no cadastro. Esse total não representa o saldo de entradas e saídas de membros.</p></Card>
        <Card className="p-5 sm:p-6"><h3 className="font-bold text-surface-950">Como está o rol de membros</h3><p className="mb-5 mt-1 text-sm text-surface-600">Distribuição atual por situação</p><StatusDonut entries={[{ label: 'Ativos', value: summary.status.ativo }, { label: 'Inativos', value: summary.status.inativo }, { label: 'Transferidos', value: summary.status.transferido }, { label: 'Falecidos', value: summary.status.falecido }]} /><p className="mt-5 border-t border-surface-100 pt-4 text-sm leading-6 text-surface-600">Inatividade, transferências e falecimentos são totais do cadastro atual, sem filtro por período.</p></Card>
      </div>
      <Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-100 p-5 sm:px-6"><div className="flex items-center gap-3"><span className="rounded-xl bg-warning-50 p-2.5 text-warning-700"><Cake size={20} /></span><div><h3 className="font-bold text-surface-950">Aniversariantes do mês</h3><p className="mt-1 text-sm text-surface-600">Uma oportunidade de acolher e celebrar</p></div></div><Badge tone="warning">{summary.birthdays.length} neste mês</Badge></div>
        {!birthdays.length ? <p className="p-6 text-sm text-surface-600">Nenhum aniversariante entre os membros ativos com data de nascimento informada.</p> : <ul className="grid max-h-80 grid-cols-1 divide-y divide-surface-100 overflow-y-auto overflow-x-hidden sm:grid-cols-2">{birthdays.map((person) => {
          const isToday = isBirthdayToday(person.data_nascimento!, today);
          const whatsapp = isToday ? birthdayWhatsApp(person) : null;
          return <li key={person.id} className={`flex flex-wrap items-center sm:flex-nowrap ${isToday ? 'bg-warning-50/60' : ''}`}><Link to={`/dashboard/pessoas/${person.id}`} className="flex min-w-0 flex-1 basis-60 items-center gap-3 p-4 transition hover:bg-surface-50 sm:px-6"><span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold ${isToday ? 'bg-warning-100 text-warning-800' : 'bg-surface-100 text-surface-700'}`}>{person.data_nascimento!.slice(8)}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-surface-900">{person.nome_completo}</span><span className="mt-1 block text-sm text-surface-600">{person.data_nascimento!.slice(8, 10)}/{person.data_nascimento!.slice(5, 7)}</span></span>{isToday && <Badge tone="warning">Hoje</Badge>}</Link>{isToday && (whatsapp
            ? <a href={whatsapp} target="_blank" rel="noreferrer" aria-label={`Enviar parabéns para ${person.nome_completo} pelo WhatsApp`} className="mb-4 ml-[72px] mr-4 inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-secondary-600 px-4 text-sm font-semibold text-white shadow-soft transition duration-200 hover:bg-secondary-700 active:scale-[0.98] sm:mb-0 sm:ml-0 sm:mr-6"><MessageCircle size={17} />Dar parabéns</a>
            : <span className="mb-4 ml-[72px] mr-4 shrink-0 text-[13px] text-surface-500 sm:mb-0 sm:ml-0 sm:mr-6">Sem WhatsApp no cadastro</span>)}</li>;
        })}</ul>}
      </Card>
    </>}</ResourceState>
  </section>;
}

export function CardsPanel({ congregation, scopeKey, today }: Omit<PanelProps, 'months'>) {
  const load = useCallback(() => loadDashboardCards(congregation), [congregation]);
  const resource = useDashboardResource(`${scopeKey}:cards`, load);
  const summary = resource.data ? summarizeCards(resource.data, today) : null;
  return <section aria-label="Validade dos cartões de membro"><ResourceState {...resource} label="a validade dos cartões">{summary && <Card className="overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-100 p-5 sm:px-6"><div className="flex items-center gap-3"><span className="rounded-xl bg-primary-50 p-2.5 text-primary-700"><CreditCard size={20} /></span><div><h2 className="font-bold text-surface-950">Atenção aos cartões de membro</h2><p className="mt-1 text-sm text-surface-600">Último cartão de cada pessoa, sem contar cancelados</p></div></div><SectionLink to="/dashboard/cartoes">Consultar cartões</SectionLink></div><div className="grid gap-4 p-5 sm:grid-cols-2 sm:px-6"><div className={`rounded-xl p-5 ${summary.expired.length ? 'bg-error-50' : 'bg-secondary-50'}`}><p className="text-sm font-bold text-surface-700">Cartões vencidos</p><p className={`mt-2 text-3xl font-extrabold ${summary.expired.length ? 'text-error-700' : 'text-secondary-700'}`}>{summary.expired.length}</p><p className="mt-2 text-sm text-surface-600">{summary.expired.length ? 'Renovação necessária para estes membros.' : 'Nenhum cartão vencido para renovar.'}</p></div><div className="rounded-xl bg-warning-50 p-5"><p className="text-sm font-bold text-surface-700">Vencem em até 30 dias</p><p className="mt-2 text-3xl font-extrabold text-warning-800">{summary.expiring.length}</p><p className="mt-2 text-sm text-surface-600">Antecipe as renovações, incluindo vencimentos de hoje.</p></div></div></Card>}</ResourceState></section>;
}

export function PendingPanel({ congregation, scopeKey }: Pick<PanelProps, 'congregation' | 'scopeKey'>) {
  const load = useCallback(() => loadDashboardPending(congregation), [congregation]);
  const resource = useDashboardResource(`${scopeKey}:pending`, load);
  const pending = resource.data ?? 0;
  return <ResourceState {...resource} label="os pré-cadastros pendentes">{resource.data !== undefined && <Link to="/dashboard/pre-cadastros" className={`group flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 active:translate-y-0 sm:px-5 ${pending ? 'border-primary-200 bg-primary-50' : 'border-black/[0.06] bg-white'}`}>
    <span className="flex items-center gap-3">
      <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${pending ? 'bg-primary-600 text-white shadow-glow' : 'bg-success-50 text-success-700'}`}>{pending ? <ClipboardList size={17} /> : <CheckCircle2 size={17} />}</span>
      <span><span className={`block font-semibold ${pending ? 'text-primary-900' : 'text-surface-900'}`}>{pending ? `${pending} pré-cadastro(s) aguardando análise` : 'Pré-cadastros em dia'}</span><span className="block text-[13px] text-surface-500">{pending ? 'Revise e aprove para incluir no rol de membros.' : 'Nenhum cadastro esperando aprovação.'}</span></span>
    </span>
    <span className="inline-flex items-center gap-1 font-semibold text-surface-600 transition-colors group-hover:text-primary-700">Abrir pré-cadastros<ArrowUpRight size={15} className="transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
  </Link>}</ResourceState>;
}

export function FinancePanel({ congregation, scopeKey, today, months: monthCount }: PanelProps) {
  const months = dashboardMonths(today, monthCount);
  const start = `${months[0].key}-01`;
  const load = useCallback(() => loadDashboardFinance(congregation, start, today), [congregation, start, today]);
  const resource = useDashboardResource(`${scopeKey}:finance:${start}:${today}`, load);
  const summary = resource.data ? summarizeFinance(resource.data, months) : null;
  const income = summary?.reduce((sum, month) => sum + month.income, 0) ?? 0;
  const expense = summary?.reduce((sum, month) => sum + month.expense, 0) ?? 0;
  return <section aria-label="Indicadores da tesouraria" className="space-y-5"><SectionHeader eyebrow="Tesouraria" title="Saúde financeira" to="/dashboard/financeiro" action="Abrir financeiro" /><ResourceState {...resource} label="os indicadores financeiros">{summary && <><div className="stagger grid gap-4 md:grid-cols-3"><Metric icon={Wallet} label="Entradas no período" value={currency.format(income)} hint={`Últimos ${monthCount} meses, até hoje`} /><Metric icon={Wallet} label="Saídas no período" value={currency.format(expense)} hint="Lançamentos confirmados" /><Metric icon={Wallet} tone={income >= expense ? 'green' : 'amber'} label="Resultado no período" value={currency.format(income - expense)} hint="Entradas menos saídas; não é saldo bancário" /></div><Card className="min-w-0 p-5 sm:p-6"><h3 className="font-bold text-surface-950">Movimentação mês a mês</h3><p className="mb-6 mt-1 text-sm text-surface-600">Somente lançamentos confirmados · mês atual até hoje</p><FinanceChart points={summary} />{!resource.data?.length && <p className="mt-4 text-sm text-surface-600">Nenhum lançamento confirmado no período.</p>}</Card></>}</ResourceState></section>;
}

export function TeachingPanel({ congregation, scopeKey }: Pick<PanelProps, 'congregation' | 'scopeKey'>) {
  const load = useCallback(() => loadDashboardClasses(congregation), [congregation]);
  const resource = useDashboardResource(`${scopeKey}:teaching`, load);
  const classes = resource.data?.map((item) => ({ ...item, total: item.matriculas?.[0]?.count ?? 0 })).sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'));
  const max = Math.max(1, ...(classes?.map((item) => item.total) ?? []));
  return <section aria-label="Indicadores da EBD" className="space-y-5"><SectionHeader eyebrow="Ensino" title="Escola Bíblica Dominical" to="/dashboard/ensino" action="Abrir EBD" /><ResourceState {...resource} label="os indicadores da EBD">{classes && <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1"><Metric icon={GraduationCap} label="Turmas ativas" value={classes.length} hint="Turmas de EBD em andamento" /><Metric icon={Users} label="Matrículas ativas" value={classes.reduce((sum, item) => sum + item.total, 0)} hint="Uma pessoa pode ter mais de uma matrícula" /></div><Card className="p-5 sm:p-6"><h3 className="font-bold text-surface-950">Matrículas por turma</h3><p className="mt-1 text-sm text-surface-600">Distribuição atual de matrículas ativas</p>{classes.length ? <ul className="mt-6 max-h-96 space-y-5 overflow-y-auto">{classes.map((item) => <li key={item.id}><div className="mb-2 flex justify-between gap-3 text-sm"><span className="font-semibold text-surface-700">{item.nome}</span><strong className="text-surface-950">{item.total}</strong></div><div className="h-2 overflow-hidden rounded-full bg-surface-100"><div className="h-full rounded-full bg-gradient-to-r from-surface-800 to-surface-600 transition-[width] duration-700 ease-out" style={{ width: `${item.total / max * 100}%` }} /></div></li>)}</ul> : <p className="mt-6 text-sm text-surface-600">Nenhuma turma ativa de EBD nesta congregação.</p>}</Card></div>}</ResourceState></section>;
}
