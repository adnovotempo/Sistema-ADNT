import { useEffect, useState } from 'react';
import { CalendarCheck, ClipboardCheck, Eye } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { loadEbdLessonPanel, type EbdLessonPanelItem } from '@/services/ensino';

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
const STATUS: Record<NonNullable<EbdLessonPanelItem['status']>, { label: string; style: string }> = {
  planejada: { label: 'Chamada pendente', style: 'bg-warning-50 text-warning-800' },
  realizada: { label: 'Chamada feita', style: 'bg-success-100 text-success-800' },
  cancelada: { label: 'Cancelada', style: 'bg-surface-100 text-surface-600' },
};

/** Aula mais próxima de hoje de cada classe, com atalho para a chamada. */
export function EbdLessonsPanel({ canManage }: { canManage: boolean }) {
  const [items, setItems] = useState<EbdLessonPanelItem[] | null>(null);
  useEffect(() => {
    let active = true;
    void loadEbdLessonPanel().then((result) => { if (active) setItems(result); }).catch(() => { if (active) setItems([]); });
    return () => { active = false; };
  }, []);

  if (items === null) return <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((key) => <div key={key} className="h-36 animate-pulse rounded-2xl bg-surface-100" />)}</div>;
  if (!items.length) return <div className="mt-6"><EmptyState icon={CalendarCheck} title="Nenhuma classe ativa" description="Quando houver classes ativas, a aula da semana de cada uma aparece aqui." /></div>;

  return <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{items.map((item) => {
    const base = item.lider && !canManage ? '/dashboard/lideranca/turmas' : '/dashboard/ensino/turmas';
    const status = item.status ? STATUS[item.status] : null;
    return <Card key={item.turma_id} className="flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="truncate font-display text-lg font-bold text-surface-950">{item.turma_nome}</p>
          <p className="text-sm text-surface-600">{item.data_aula ? `${dateFormatter.format(new Date(`${item.data_aula}T00:00:00Z`))} · ${item.titulo || 'Aula'}` : 'Nenhuma aula nesta semana'}</p></div>
        {status && <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${status.style}`}>{status.label}</span>}
      </div>
      <p className="mt-3 text-sm text-surface-600">{item.alunos} aluno(s){item.status === 'realizada' ? ` · ${item.presentes} presente(s)` : ''}{item.visitantes ? ` · ${item.visitantes} visitante(s)` : ''}</p>
      <div className="mt-4 flex flex-wrap gap-2 pt-1">
        {item.aula_id && item.status !== 'cancelada' && (canManage || item.lider) && <Link to={`${base}/${item.turma_id}/aulas/${item.aula_id}/presenca`} className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-3.5 py-2 text-sm font-bold text-white hover:bg-primary-700"><ClipboardCheck size={16} />{item.status === 'realizada' ? 'Rever chamada' : 'Fazer chamada'}</Link>}
        <Link to={`${base}/${item.turma_id}`} className="inline-flex items-center gap-1.5 rounded-xl border border-surface-200 px-3.5 py-2 text-sm font-bold text-surface-700 hover:bg-surface-50"><Eye size={16} />Ver classe</Link>
      </div>
    </Card>;
  })}</div>;
}
