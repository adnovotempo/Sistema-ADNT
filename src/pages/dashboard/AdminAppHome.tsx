import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, BookOpenCheck, CalendarCheck, LayoutDashboard } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { usePermissions } from '@/hooks/usePermissions';
import { NAV_ITEMS } from '@/lib/navigation';
import { loadEbdLessonPanel, type EbdLessonPanelItem } from '@/services/ensino';
import { todayIsoDate } from '@/utils/date';

const dayFormatter = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
const STATUS = { planejada: 'Chamada pendente', realizada: 'Chamada feita', cancelada: 'Cancelada' } as const;

/**
 * Tela inicial do aplicativo instalado da área administrativa, no estilo do
 * Portal do Membro: aulas da EBD de quem acompanha classes e atalhos para os
 * módulos que a pessoa pode abrir. No navegador continua o painel completo.
 */
export function AdminAppHome() {
  const { usuario } = useCurrentUser();
  const { hasPermission } = usePermissions();
  const [lessons, setLessons] = useState<EbdLessonPanelItem[] | null>(null);
  const shortcuts = useMemo(() => NAV_ITEMS.filter((item) => item.path !== '/dashboard' && item.enabled && !item.locked && (!item.requiredPermission || hasPermission(item.requiredPermission))), [hasPermission]);
  const canTeach = hasPermission('ensino.gerenciar');

  useEffect(() => {
    let active = true;
    // Mostra só as classes que a pessoa acompanha; sem aulas, o bloco some.
    void loadEbdLessonPanel().then((items) => { if (active) setLessons(items); }).catch(() => { if (active) setLessons([]); });
    return () => { active = false; };
  }, []);

  const lessonLink = (item: EbdLessonPanelItem) => {
    const base = hasPermission('ensino.visualizar') ? '/dashboard/ensino' : '/dashboard/lideranca';
    if (item.aula_id && item.status !== 'cancelada' && (canTeach || item.lider)) return `${base}/turmas/${item.turma_id}/aulas/${item.aula_id}/presenca`;
    return `${base}/turmas/${item.turma_id}`;
  };
  const firstName = (usuario?.nome_exibicao ?? '').split(' ')[0];
  const today = todayIsoDate();

  return <div className="container-page py-6 sm:py-8">
    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-600">Área administrativa</p>
    <h1 className="mt-1 font-display text-3xl font-bold tracking-[-0.025em] text-surface-950">{firstName ? `Olá, ${firstName}` : 'Olá'}</h1>

    {lessons === null ? <div className="mt-6 h-32 animate-pulse rounded-2xl bg-surface-100" /> : lessons.length > 0 && <section aria-labelledby="aulas-ebd" className="mt-6">
      <div className="flex items-end justify-between gap-3"><h2 id="aulas-ebd" className="font-display text-lg font-bold text-surface-950">Aulas da EBD</h2>{hasPermission('ensino.visualizar') && <Link to="/dashboard/ensino" className="text-sm font-semibold text-primary-700">Ver classes</Link>}</div>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">{lessons.map((item) => <li key={item.turma_id}><Link to={lessonLink(item)} className="group flex items-center gap-4 rounded-2xl border border-black/[0.06] bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-elevated">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.status === 'planejada' && item.data_aula === today ? 'bg-primary-600 text-white' : 'bg-surface-100 text-surface-600'}`}>{item.status === 'realizada' ? <CalendarCheck size={20} /> : <BookOpenCheck size={20} />}</span>
        <span className="min-w-0 flex-1"><span className="block truncate font-display font-bold text-surface-950">{item.turma_nome}</span>
          <span className="block text-[13px] text-surface-600">{item.aula_id && item.data_aula && item.status ? `${dayFormatter.format(new Date(`${item.data_aula}T00:00:00Z`))} · ${STATUS[item.status]}${item.status === 'realizada' ? ` · ${item.presentes} de ${item.alunos}` : ` · ${item.alunos} aluno(s)`}` : `Sem aula nesta semana · ${item.alunos} aluno(s)`}</span></span>
        <ArrowUpRight size={17} className="text-surface-400 transition group-hover:text-primary-600" /></Link></li>)}</ul>
    </section>}

    <section aria-labelledby="atalhos" className="mt-8">
      <h2 id="atalhos" className="font-display text-lg font-bold text-surface-950">Atalhos</h2>
      <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        <li><Shortcut to="/dashboard?painel=1" label="Painel" icon={LayoutDashboard} /></li>
        {shortcuts.map((item) => <li key={item.path}><Shortcut to={item.path} label={item.label} icon={item.icon} /></li>)}
      </ul>
    </section>
    {!shortcuts.length && !lessons?.length && lessons !== null && <Card className="mt-6 p-5 text-sm text-surface-600">Seu acesso ainda não tem módulos liberados. Fale com a secretaria.</Card>}
  </div>;
}

function Shortcut({ to, label, icon: Icon }: { to: string; label: string; icon: typeof LayoutDashboard }) {
  return <Link to={to} className="group flex h-full flex-col items-center gap-2 rounded-2xl border border-black/[0.06] bg-white px-2 py-4 text-center shadow-card transition hover:-translate-y-0.5 hover:shadow-elevated">
    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-700 transition group-hover:bg-primary-600 group-hover:text-white"><Icon size={21} /></span>
    <span className="text-xs font-bold leading-tight text-surface-800">{label}</span>
  </Link>;
}
