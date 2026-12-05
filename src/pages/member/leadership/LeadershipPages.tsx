import { lazy, Suspense, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, BookOpen, Building2, HandHelping, Music2, Users } from 'lucide-react';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { LeaderScope } from '@/contexts/LeaderScope';
import { useLeaderships } from '@/hooks/useLeaderships';
import type { Leadership } from '@/services/leadership';
import { DepartmentNotices } from './DepartmentNotices';
import { DepartmentMembers } from './DepartmentMembers';

const PraisePage = lazy(() => import('@/pages/dashboard/louvor/PraisePage').then((module) => ({ default: module.PraisePage })));
const CoralPage = lazy(() => import('@/pages/dashboard/coral/CoralPage').then((module) => ({ default: module.CoralPage })));
const TeachingClassDetailPage = lazy(() => import('@/pages/dashboard/ensino/TeachingClassDetailPage').then((module) => ({ default: module.TeachingClassDetailPage })));
const DiaconatoPage = lazy(() => import('@/pages/dashboard/diaconato/DiaconatoPage').then((module) => ({ default: module.DiaconatoPage })));
const TeachingAttendancePage = lazy(() => import('@/pages/dashboard/ensino/TeachingAttendancePage').then((module) => ({ default: module.TeachingAttendancePage })));

const ICONS = { louvor: Music2, coral: Music2, diaconato: HandHelping, turma: BookOpen, departamento: Building2 };
const DESCRIPTIONS = { louvor: 'Escalas, repertório, equipe e chamada.', coral: 'Escalas, hinos, partituras e equipe.', diaconato: 'Escalas mensais e funções da equipe.', turma: 'Aulas, alunos, chamada e recados.', departamento: 'Comunicados para o departamento.' };
const describe = (item: Leadership) => item.tipo === 'departamento' && item.papel === 'Secretário(a)' ? 'Membros do grupo e dados faltando.' : DESCRIPTIONS[item.tipo];
export const leadershipPath = (item: Leadership) => item.tipo === 'turma' ? `/membro/lideranca/turmas/${item.id}` : item.tipo === 'departamento' ? `/membro/lideranca/departamentos/${item.id}` : `/membro/lideranca/${item.tipo}`;

export function LeadershipHub() {
  const { items, loading, error } = useLeaderships();
  if (loading) return <LoadingScreen message="Carregando suas lideranças..." />;
  return <div className="container-page py-8 sm:py-10">
    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-600">Portal do Membro</p>
    <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.025em] text-surface-950">Liderança</h1>
    <p className="mt-2 max-w-prose text-sm leading-relaxed text-surface-600">Gerencie aqui os grupos pelos quais você é responsável.</p>
    {error ? <p role="alert" className="mt-6 text-sm text-error-700">Não foi possível carregar suas lideranças. Atualize a página.</p>
      : !items.length ? <div className="mt-6"><EmptyState icon={Users} title="Nenhuma liderança" description="Quando a secretaria definir você como líder, maestro, professor, secretário de classe ou de departamento, o controle aparece aqui." /></div>
        : <ul className="stagger mt-6 grid gap-3 sm:grid-cols-2">{items.map((item) => { const Icon = ICONS[item.tipo]; return <li key={`${item.tipo}-${item.id}`}><Link to={leadershipPath(item)} className="group flex items-center gap-4 rounded-2xl border border-black/[0.06] bg-white p-4 shadow-card transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-elevated active:translate-y-0"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-100 text-surface-600 transition-colors group-hover:bg-primary-600 group-hover:text-white"><Icon size={20} /></span><span className="min-w-0 flex-1"><span className="block truncate font-display font-bold text-surface-950">{item.nome}</span><span className="block text-[13px] text-surface-600">{item.papel} · {describe(item)}</span></span><ArrowUpRight size={17} className="text-surface-400 transition group-hover:text-primary-600" /></Link></li>; })}</ul>}
  </div>;
}

function Scoped({ item, permissions, children }: { item: Leadership | undefined; permissions: string[]; children: ReactNode }) {
  const { loading } = useLeaderships();
  if (loading) return <LoadingScreen message="Carregando..." />;
  if (!item) return <Navigate to="/membro/lideranca" replace />;
  return <>
    <div className="container-page pt-6"><Link to="/membro/lideranca" className="inline-flex items-center gap-2 text-sm font-semibold text-surface-600 transition hover:text-primary-700"><ArrowLeft size={16} />Minhas lideranças</Link></div>
    <LeaderScope congregation={item.congregacao_id} permissions={permissions}><Suspense fallback={<LoadingScreen message="Carregando..." />}>{children}</Suspense></LeaderScope>
  </>;
}

export function LeadershipDiaconato() {
  const { items } = useLeaderships();
  return <Scoped item={items.find((item) => item.tipo === 'diaconato')} permissions={['diaconato.visualizar', 'diaconato.gerenciar']}><DiaconatoPage /></Scoped>;
}

export function LeadershipMinistry({ module }: { module: 'louvor' | 'coral' }) {
  const { items } = useLeaderships();
  return <Scoped item={items.find((item) => item.tipo === module)} permissions={[`${module}.visualizar`, `${module}.gerenciar`]}>{module === 'louvor' ? <PraisePage /> : <CoralPage />}</Scoped>;
}

export function LeadershipClass({ attendance = false }: { attendance?: boolean }) {
  const { id } = useParams();
  const { items } = useLeaderships();
  return <Scoped item={items.find((item) => item.tipo === 'turma' && item.id === id)} permissions={['ensino.visualizar', 'ensino.gerenciar']}>{attendance ? <TeachingAttendancePage /> : <TeachingClassDetailPage />}</Scoped>;
}

export function LeadershipDepartment() {
  const { id } = useParams();
  const { items } = useLeaderships();
  const item = items.find((entry) => entry.tipo === 'departamento' && entry.id === id);
  return <Scoped item={item} permissions={[]}>{item && (item.papel === 'Secretário(a)'
    ? <DepartmentMembers departmentId={item.id} congregationId={item.congregacao_id} name={item.nome} />
    : <DepartmentNotices departmentId={item.id} name={item.nome} />)}</Scoped>;
}

export function LeadershipCard() {
  const { items } = useLeaderships();
  if (!items.length) return null;
  return <Card className="mt-6 flex items-center justify-between gap-4 p-5"><div><p className="font-display font-bold text-surface-950">Você lidera {items.length === 1 ? items[0].nome : `${items.length} grupos`}</p><p className="mt-1 text-sm text-surface-600">Escalas, chamadas, aulas e comunicados ficam na aba Liderança.</p></div><Link to="/membro/lideranca" className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-primary-600 px-4 text-sm font-semibold text-white shadow-soft transition hover:bg-primary-700 active:scale-[0.98]">Abrir<ArrowUpRight size={16} /></Link></Card>;
}
