import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { ArrowUp, ArrowDown, BookOpenCheck, CalendarCheck, Eye, GraduationCap, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { EbdLessonsPanel } from '@/components/ensino/EbdLessonsPanel';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { EbdMagazinesPage } from '@/pages/dashboard/ensino/EbdMagazinesPage';
import { EbdReportsPage } from '@/pages/dashboard/ensino/EbdReportsPage';
import { AutoLessonsCard } from '@/components/ensino/AutoLessonsCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { useEbdCongregation } from '@/hooks/useEbdCongregation';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { deleteTeachingClass, listTeachingClasses, reorderTeachingClasses } from '@/services/ensino';
import type { TeachingClass, TeachingClassStatus } from '@/types/ensino';
import { TEACHING_CLASS_STATUS_LABELS, TEACHING_CLASS_TYPE_LABELS, WEEKDAY_LABELS } from '@/types/ensino';
import { formatCongregationLabel } from '@/utils/format';

const EBD_TABS = [
  { id: 'classes', label: 'Classes' },
  { id: 'aulas', label: 'Aulas e chamadas' },
  { id: 'alunos', label: 'Alunos' },
  { id: 'relatorios', label: 'Relatórios' },
] as const;
type EbdTab = (typeof EBD_TABS)[number]['id'];

export function TeachingPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get('aba');
  const tab: EbdTab = EBD_TABS.some((item) => item.id === requestedTab) ? requestedTab as EbdTab : 'classes';
  const setTab = (next: EbdTab) => setParams(next === 'classes' ? {} : { aba: next }, { replace: true });
  const { congregacaoAtualId, congregacoes, setCongregacaoAtual } = useEbdCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [items, setItems] = useState<TeachingClass[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<TeachingClassStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [ordering, setOrdering] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [selected, setSelected] = useState<TeachingClass | null>(null);

  const currentCongregation = useRef(congregacaoAtualId);
  currentCongregation.current = congregacaoAtualId;
  const request = useRef(0);
  const load = useCallback(async () => {
    const version = ++request.current;
    setItems([]);
    setLoading(true);
    try { const result = congregacaoAtualId ? await listTeachingClasses(congregacaoAtualId, status || undefined) : []; if (version === request.current) setItems(result); }
    catch { showToast('Não foi possível carregar as classes da EBD.', 'error'); }
    finally { if (version === request.current) setLoading(false); }
  }, [congregacaoAtualId, showToast, status]);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const value = search.trim().toLocaleLowerCase('pt-BR');
    if (!value) return items;
    return items.filter((item) => `${item.nome} ${item.professor?.nome_completo ?? ''} ${item.descricao ?? ''}`.toLocaleLowerCase('pt-BR').includes(value));
  }, [items, search]);

  const move = async (id: string, offset: number) => {
    if (ordering || !congregacaoAtualId || search || status) return;
    const next = [...items], index = next.findIndex(item => item.id === id), to = index + offset;
    if (index < 0 || to < 0 || to >= next.length) return;
    [next[index], next[to]] = [next[to], next[index]];
    setOrdering(true);
    try { await reorderTeachingClasses(congregacaoAtualId, next.map(item => item.id)); if (currentCongregation.current === congregacaoAtualId) await load(); }
    catch { showToast('Não foi possível salvar a ordem das classes. Tente novamente.', 'error'); }
    finally { setOrdering(false); }
  };

  const remove = async () => {
    if (!selected) return;
    setDeleting(true);
    try { await deleteTeachingClass(selected.id); setSelected(null); showToast('Turma excluída com sucesso.', 'success'); await load(); }
    catch { showToast('Não foi possível excluir esta turma.', 'error'); }
    finally { setDeleting(false); }
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <SectionHeading eyebrow="Formação cristã" title="EBD" description="Escola Bíblica Dominical: classes, aulas e chamadas, alunos e relatórios. As revistas ficam na Loja." action={hasPermission('ensino.gerenciar') ? <Button onClick={() => navigate('/dashboard/ensino/turmas/nova')}><Plus size={17} />Nova turma</Button> : undefined} />

      <SegmentedTabs className="mt-6" label="Áreas da EBD" value={tab} onChange={setTab} items={EBD_TABS} />

      {tab === 'classes' && <>
      <Card className="mt-6 p-4 sm:p-5"><div className="grid gap-4 md:grid-cols-3"><Select label="Congregação da EBD" name="ebd_congregacao" value={congregacaoAtualId ?? ''} disabled={ordering || congregacoes.length < 2} onChange={e => setCongregacaoAtual(e.target.value)}>{congregacoes.map(c => <option key={c.id} value={c.id}>{formatCongregationLabel(c.nome_curto,c.nome)}</option>)}</Select><Input label="Buscar turma" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Turma, professor ou descrição" icon={<Search size={16} />} /><Select label="Status" name="ensino_status" value={status} onChange={(event) => setStatus(event.target.value as TeachingClassStatus | '')}><option value="">Todos</option>{Object.entries(TEACHING_CLASS_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></div></Card>

      {hasPermission('ensino.gerenciar') && <p className="mt-3 text-sm text-surface-500">Use as setas para ordenar as classes. A ordem é salva para esta congregação. Limpe a busca e o status para reorganizar.</p>}
      {loading ? <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-64 animate-pulse rounded-2xl bg-surface-100" />)}</div> : filtered.length === 0 ? <div className="mt-6"><EmptyState title="Nenhuma turma encontrada" description="Cadastre uma classe da Escola Bíblica Dominical." icon={GraduationCap} /></div> : <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map((item, index) => {
        const students = item.matriculas?.filter((entry) => entry.status === 'ativa').length ?? 0;
        const lessons = item.aulas?.filter((lesson) => lesson.status !== 'cancelada').length ?? 0;
        const schedule = item.dia_semana !== null ? `${WEEKDAY_LABELS[item.dia_semana]}${item.horario ? `, ${item.horario.slice(0, 5)}` : ''}` : 'Horário não definido';
        return <Card key={item.id} className="p-5">{hasPermission('ensino.gerenciar') && <div className="mb-4 flex items-center justify-between border-b pb-3"><span className="text-xs text-surface-500">Posição {index + 1}</span><div className="flex gap-2"><Button size="sm" variant="outline" aria-label={`Mover ${item.nome} para antes`} disabled={ordering || !!search || !!status || index === 0} onClick={() => void move(item.id,-1)}><ArrowUp size={16}/></Button><Button size="sm" variant="outline" aria-label={`Mover ${item.nome} para depois`} disabled={ordering || !!search || !!status || index === filtered.length-1} onClick={() => void move(item.id,1)}><ArrowDown size={16}/></Button></div></div>}<div className="flex items-start justify-between gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><BookOpenCheck size={21} /></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.status === 'ativa' ? 'bg-success-100 text-success-800' : item.status === 'cancelada' ? 'bg-error-50 text-error-700' : 'bg-surface-100 text-surface-700'}`}>{TEACHING_CLASS_STATUS_LABELS[item.status]}</span></div><p className="mt-4 text-xs font-bold uppercase tracking-wide text-primary-600">{TEACHING_CLASS_TYPE_LABELS[item.tipo]}</p><h2 className="mt-1 text-xl font-bold text-surface-950">{item.nome}</h2><p className="mt-1 text-xs font-semibold text-surface-500">{item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : '—'}</p><div className="mt-4 space-y-2 text-sm text-surface-600"><p><strong className="text-surface-800">Professor:</strong> {item.professor?.nome_completo || 'Não definido'}</p><p><strong className="text-surface-800">Quando:</strong> {schedule}</p><p><strong className="text-surface-800">Local:</strong> {item.local || 'Não definido'}</p></div><div className="mt-5 flex gap-3 border-t border-surface-100 pt-4 text-xs font-bold text-surface-600"><span className="inline-flex items-center gap-1.5"><Users size={15} />{students} aluno(s)</span><span className="inline-flex items-center gap-1.5"><CalendarCheck size={15} />{lessons} aula(s)</span><div className="ml-auto flex gap-1"><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-surface-100 hover:text-surface-900" aria-label={`Abrir ${item.nome}`} onClick={() => navigate(`/dashboard/ensino/turmas/${item.id}`)}><Eye size={17} /></button>{hasPermission('ensino.gerenciar') && <><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-primary-50 hover:text-primary-700" aria-label={`Editar ${item.nome}`} onClick={() => navigate(`/dashboard/ensino/turmas/${item.id}/editar`)}><Pencil size={17} /></button><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700" aria-label={`Excluir ${item.nome}`} onClick={() => setSelected(item)}><Trash2 size={17} /></button></>}</div></div></Card>;
      })}</div>}
      </>}

      {tab === 'aulas' && <>
        {hasPermission('ensino.gerenciar') && congregacaoAtualId && <AutoLessonsCard congregacaoId={congregacaoAtualId} />}
        <EbdLessonsPanel canManage={hasPermission('ensino.gerenciar')} />
      </>}
      {tab === 'alunos' && <div className="mt-6"><EbdMagazinesPage section="alunos" /></div>}
      {tab === 'relatorios' && <div className="mt-6"><EbdReportsPage embedded /></div>}

      <ConfirmDialog open={Boolean(selected)} title="Excluir turma?" description={selected ? `A turma ${selected.nome}, suas aulas, matrículas e chamadas serão excluídas.` : ''} loading={deleting} onCancel={() => setSelected(null)} onConfirm={() => void remove()} />
    </div>
  );
}
