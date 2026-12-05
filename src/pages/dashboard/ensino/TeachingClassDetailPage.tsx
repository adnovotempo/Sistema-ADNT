import { useAreaContext } from '@/contexts/LeaderScope';
import { ClassMessageCard } from '@/components/ensino/ClassMessageCard';
import { PessoaAvatar } from '@/components/pessoas/PessoaAvatar';
import { BrazilianDateInput } from '@/components/ui/BrazilianDateInput';
import { todayIsoDate, isoDateToBrazilian, parseBrazilianDate } from '@/utils/date';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpenCheck, CalendarCheck, ClipboardCheck, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import {
  cancelTeachingEnrollment,
  createTeachingLesson,
  deleteTeachingLesson,
  enrollTeachingStudent,
  getTeachingClassById,
  listTeachingEnrollments,
  listTeachingLessons,
  updateTeachingLesson,
} from '@/services/ensino';
import { listarPessoasParaSelecao } from '@/services/pessoas';
import type { TeachingClass, TeachingEnrollment, TeachingLesson, TeachingLessonInput, TeachingLessonStatus } from '@/types/ensino';
import { TEACHING_CLASS_STATUS_LABELS, TEACHING_CLASS_TYPE_LABELS, TEACHING_LESSON_STATUS_LABELS, WEEKDAY_LABELS } from '@/types/ensino';
import type { PessoaSelectOption } from '@/types/pessoa';
import { formatCongregationLabel } from '@/utils/format';

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });
const emptyLesson = () => ({ titulo: '', data_aula: new Date().toISOString().slice(0, 10), conteudo: '', observacoes: '', status: 'planejada' as TeachingLessonStatus });

export function TeachingClassDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const { ensinoBase, portal } = useAreaContext();
  const { showToast } = useToast();
  const [item, setItem] = useState<TeachingClass | null>(null);
  const [enrollments, setEnrollments] = useState<TeachingEnrollment[]>([]);
  const [lessons, setLessons] = useState<TeachingLesson[]>([]);
  const [people, setPeople] = useState<PessoaSelectOption[]>([]);
  const [personId, setPersonId] = useState('');
  const [enrollmentDate, setEnrollmentDate] = useState(isoDateToBrazilian(todayIsoDate()));
  const [enrollmentNotes, setEnrollmentNotes] = useState('');
  const [lessonForm, setLessonForm] = useState(emptyLesson);
  const [lessonFormOpen, setLessonFormOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<TeachingLesson | null>(null);
  const [selectedEnrollment, setSelectedEnrollment] = useState<TeachingEnrollment | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<TeachingLesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingStudent, setSavingStudent] = useState(false);
  const [savingLesson, setSavingLesson] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState(false);

  const requestId = useRef(0);

  const load = useCallback(async () => {
    if (!id) return;
    const request = ++requestId.current;
    setLoading(true);
    setError(false);
    setItem(null);
    try {
      const [classItem, enrollmentItems, lessonItems] = await Promise.all([getTeachingClassById(id), listTeachingEnrollments(id), listTeachingLessons(id)]);
      if (request !== requestId.current) return;
      setItem(classItem);
      setEnrollments(enrollmentItems);
      setLessons(lessonItems);
    } catch { if (request === requestId.current) setError(true); }
    finally { if (request === requestId.current) setLoading(false); }
  }, [id]);

  useEffect(() => { const counter = requestId; void load(); return () => { counter.current++; }; }, [load]);
  useEffect(() => {
    if (!item) return;
    let active = true;
    void listarPessoasParaSelecao(item.congregacao_id).then((results) => { if (active) setPeople(results); }).catch(() => { if (active) setPeople([]); });
    return () => { active = false; };
  }, [item]);

  const availablePeople = useMemo(() => {
    const enrolledIds = new Set(enrollments.map((entry) => entry.pessoa_id));
    return people.filter((person) => !enrolledIds.has(person.id));
  }, [enrollments, people]);

  const addStudent = async () => {
    if (!id || !personId) { showToast('Selecione uma pessoa.', 'error'); return; }
    if (!parseBrazilianDate(enrollmentDate).iso) { showToast('Informe uma data de matrícula válida.', 'error'); return; }
    setSavingStudent(true);
    try { await enrollTeachingStudent(id, personId, enrollmentNotes, parseBrazilianDate(enrollmentDate).iso ?? todayIsoDate()); setPersonId(''); setEnrollmentNotes(''); showToast('Aluno matriculado com sucesso.', 'success'); await load(); }
    catch { showToast('Não foi possível matricular esta pessoa.', 'error'); }
    finally { setSavingStudent(false); }
  };

  const removeStudent = async () => {
    if (!selectedEnrollment) return;
    setRemoving(true);
    try { await cancelTeachingEnrollment(selectedEnrollment.id); setSelectedEnrollment(null); showToast('Matrícula encerrada e histórico preservado.', 'success'); await load(); }
    catch { showToast('Não foi possível encerrar a matrícula.', 'error'); }
    finally { setRemoving(false); }
  };

  const openNewLesson = () => { setEditingLesson(null); setLessonForm(emptyLesson()); setLessonFormOpen(true); };
  const openEditLesson = (lesson: TeachingLesson) => { setEditingLesson(lesson); setLessonForm({ titulo: lesson.titulo, data_aula: lesson.data_aula, conteudo: lesson.conteudo ?? '', observacoes: lesson.observacoes ?? '', status: lesson.status }); setLessonFormOpen(true); };

  const saveLesson = async () => {
    if (!id || !lessonForm.titulo.trim() || !lessonForm.data_aula) { showToast('Informe o título e a data da aula.', 'error'); return; }
    const payload: TeachingLessonInput = { turma_id: id, titulo: lessonForm.titulo.trim(), data_aula: lessonForm.data_aula, conteudo: lessonForm.conteudo.trim() || null, observacoes: lessonForm.observacoes.trim() || null, status: lessonForm.status };
    setSavingLesson(true);
    try { if (editingLesson) await updateTeachingLesson(editingLesson.id, payload); else await createTeachingLesson(payload); setLessonFormOpen(false); setEditingLesson(null); setLessonForm(emptyLesson()); showToast(editingLesson ? 'Aula atualizada.' : 'Aula cadastrada.', 'success'); await load(); }
    catch { showToast('Não foi possível salvar a aula. Verifique se já existe uma aula igual na mesma data.', 'error'); }
    finally { setSavingLesson(false); }
  };

  const removeLesson = async () => {
    if (!selectedLesson) return;
    setRemoving(true);
    try { await deleteTeachingLesson(selectedLesson.id); setSelectedLesson(null); showToast('Aula excluída.', 'success'); await load(); }
    catch { showToast('Não foi possível excluir a aula.', 'error'); }
    finally { setRemoving(false); }
  };

  if (loading) return <div className="container-page py-10"><div className="h-48 animate-pulse rounded-2xl bg-surface-100" /><div className="mt-6 h-80 animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (error) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold">Não foi possível carregar a turma</h1><p className="mt-2 text-surface-600">Tente novamente para carregar os alunos e as aulas.</p><div className="mt-5 flex justify-center gap-3"><Button onClick={() => void load()}>Tentar novamente</Button><Button variant="outline" onClick={() => navigate(ensinoBase)}>Voltar à EBD</Button></div></Card></div>;
  if (!item || !id) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold">Turma não encontrada</h1><Button className="mt-5" variant="outline" onClick={() => navigate(ensinoBase)}>Voltar à EBD</Button></Card></div>;

  const schedule = item.dia_semana !== null ? `${WEEKDAY_LABELS[item.dia_semana]}${item.horario ? ` às ${item.horario.slice(0, 5)}` : ''}` : 'Não definido';
  const canManage = hasPermission('ensino.gerenciar');

  return <div className="container-page py-8 sm:py-10"><button type="button" onClick={() => navigate(ensinoBase)} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar à EBD</button><div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><BookOpenCheck size={27} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">{TEACHING_CLASS_TYPE_LABELS[item.tipo]}</p><h1 className="mt-1 text-3xl font-extrabold text-surface-950">{item.nome}</h1><p className="mt-1 text-sm text-surface-500">{item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : '—'}</p></div></div>{canManage && !portal && <Button variant="outline" onClick={() => navigate(`${ensinoBase}/turmas/${id}/editar`)}><Pencil size={16} />Editar turma</Button>}</div>

    <Card className="mt-8 p-5 sm:p-6"><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4"><Info label="Status" value={TEACHING_CLASS_STATUS_LABELS[item.status]} /><Info label="Professor" value={item.professor?.nome_completo || 'Não definido'} /><Info label="Dia e horário" value={schedule} /><Info label="Local" value={item.local || 'Não definido'} /></div>{item.descricao && <p className="mt-5 border-t border-surface-100 pt-5 text-sm leading-6 text-surface-700">{item.descricao}</p>}</Card>

    <div className="mt-9 flex items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Matrículas</p><h2 className="mt-2 text-2xl font-bold text-surface-950">Alunos da turma</h2><p className="mt-1 text-sm text-surface-600">{enrollments.length} matrícula(s) ativa(s).</p></div></div>
    {canManage && <Card className="mt-5 p-5"><div className="grid gap-4 lg:grid-cols-2 lg:items-start"><Select label="Pessoa" name="aluno" value={personId} onChange={(event) => setPersonId(event.target.value)}><option value="">Selecione</option>{availablePeople.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select><BrazilianDateInput name="data_matricula" label="Data da matrícula" value={enrollmentDate} onChange={setEnrollmentDate}/><Input label="Observação da matrícula" value={enrollmentNotes} onChange={(event) => setEnrollmentNotes(event.target.value)} placeholder="Opcional" /><Button onClick={() => void addStudent()} loading={savingStudent}><Plus size={16} />Matricular</Button></div></Card>}
    {enrollments.length === 0 ? <div className="mt-5"><EmptyState title="Nenhum aluno matriculado" description="Adicione pessoas cadastradas para formar esta turma." icon={Users} /></div> : <Card className="mt-5 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-5 py-3">Aluno</th><th className="px-5 py-3">Contato</th><th className="px-5 py-3">Matrícula</th><th className="px-5 py-3">Observação</th>{canManage && <th className="px-5 py-3 text-right">Ação</th>}</tr></thead><tbody className="divide-y divide-surface-100">{enrollments.map((enrollment) => <tr key={enrollment.id}><td className="px-5 py-4"><div className="flex items-center gap-3"><PessoaAvatar nome={enrollment.pessoa?.nome_completo || "Pessoa"} fotoUrl={enrollment.pessoa?.foto_url ?? null} className="h-9 w-9" /><span className="font-bold text-surface-950">{enrollment.pessoa?.nome_completo || 'Pessoa indisponível'}</span></div></td><td className="px-5 py-4 text-surface-600">{enrollment.pessoa?.whatsapp || enrollment.pessoa?.telefone || enrollment.pessoa?.email || '—'}</td><td className="px-5 py-4 text-surface-600">{dateFormatter.format(new Date(`${enrollment.data_matricula}T00:00:00Z`))}</td><td className="px-5 py-4 text-surface-600">{enrollment.observacoes || '—'}</td>{canManage && <td className="px-5 py-4 text-right"><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700" aria-label={`Encerrar matrícula de ${enrollment.pessoa?.nome_completo ?? 'aluno'}`} onClick={() => setSelectedEnrollment(enrollment)}><Trash2 size={17} /></button></td>}</tr>)}</tbody></table></div></Card>}

    <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Plano de ensino</p><h2 className="mt-2 text-2xl font-bold text-surface-950">Aulas e chamadas</h2><p className="mt-1 text-sm text-surface-600">Cadastre o conteúdo e registre a presença dos alunos.</p></div>{canManage && <Button onClick={openNewLesson}><Plus size={16} />Nova aula</Button>}</div>
    {lessonFormOpen && <Card className="mt-5 border-primary-200 p-5 sm:p-6"><h3 className="font-bold text-surface-950">{editingLesson ? 'Editar aula' : 'Cadastrar aula'}</h3><div className="mt-4 grid gap-4 md:grid-cols-2"><Input label="Título *" value={lessonForm.titulo} onChange={(event) => setLessonForm((current) => ({ ...current, titulo: event.target.value }))} placeholder="Ex.: Lição 1 — A fé" /><Input label="Data *" type="date" value={lessonForm.data_aula} onChange={(event) => setLessonForm((current) => ({ ...current, data_aula: event.target.value }))} /><Select label="Status" name="aula_status" value={lessonForm.status} onChange={(event) => setLessonForm((current) => ({ ...current, status: event.target.value as TeachingLessonStatus }))}>{Object.entries(TEACHING_LESSON_STATUS_LABELS).filter(([value]) => value !== 'realizada' || editingLesson?.status === 'realizada').map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><div /><div className="md:col-span-2"><Textarea label="Conteúdo" rows={4} value={lessonForm.conteudo} onChange={(event) => setLessonForm((current) => ({ ...current, conteudo: event.target.value }))} /></div><div className="md:col-span-2"><Textarea label="Observações" rows={3} value={lessonForm.observacoes} onChange={(event) => setLessonForm((current) => ({ ...current, observacoes: event.target.value }))} /></div></div><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => { setLessonFormOpen(false); setEditingLesson(null); }}>Cancelar</Button><Button onClick={() => void saveLesson()} loading={savingLesson}>Salvar aula</Button></div></Card>}
    {lessons.length === 0 ? <div className="mt-5"><EmptyState title="Nenhuma aula cadastrada" description="Cadastre a primeira aula para organizar o conteúdo e realizar a chamada." icon={CalendarCheck} /></div> : <Card className="mt-5 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-5 py-3">Data</th><th className="px-5 py-3">Aula / conteúdo</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Chamadas</th><th className="px-5 py-3 text-right">Ações</th></tr></thead><tbody className="divide-y divide-surface-100">{lessons.map((lesson) => <tr key={lesson.id}><td className="px-5 py-4 text-surface-600">{dateFormatter.format(new Date(`${lesson.data_aula}T00:00:00Z`))}</td><td className="px-5 py-4"><p className="font-bold text-surface-950">{lesson.titulo}</p><p className="mt-1 max-w-xl line-clamp-2 text-xs text-surface-500">{lesson.conteudo || 'Conteúdo não informado.'}</p></td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${lesson.status === 'realizada' ? 'bg-success-100 text-success-800' : lesson.status === 'cancelada' ? 'bg-error-50 text-error-700' : 'bg-surface-100 text-surface-700'}`}>{TEACHING_LESSON_STATUS_LABELS[lesson.status]}</span></td><td className="px-5 py-4 text-surface-600">{lesson.presencas?.length ?? 0} registro(s)</td><td className="px-5 py-4"><div className="flex justify-end gap-1"><Button size="sm" variant="outline" onClick={() => navigate(`${ensinoBase}/turmas/${id}/aulas/${lesson.id}/presenca`)}><ClipboardCheck size={15} />Chamada</Button>{canManage && <><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-primary-50 hover:text-primary-700" aria-label={`Editar ${lesson.titulo}`} onClick={() => openEditLesson(lesson)}><Pencil size={17} /></button><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700" aria-label={`Excluir ${lesson.titulo}`} onClick={() => setSelectedLesson(lesson)}><Trash2 size={17} /></button></>}</div></td></tr>)}</tbody></table></div></Card>}

    <ConfirmDialog open={Boolean(selectedEnrollment)} title="Encerrar matrícula?" description={selectedEnrollment ? `${selectedEnrollment.pessoa?.nome_completo ?? 'O aluno'} deixará de aparecer na turma ativa, mas o histórico será mantido.` : ''} confirmLabel="Encerrar matrícula" loading={removing} onCancel={() => setSelectedEnrollment(null)} onConfirm={() => void removeStudent()} />
    <ConfirmDialog open={Boolean(selectedLesson)} title="Excluir aula?" description={selectedLesson ? `A aula “${selectedLesson.titulo}” e seus registros de presença serão excluídos.` : ''} loading={removing} onCancel={() => setSelectedLesson(null)} onConfirm={() => void removeLesson()} />
  {canManage && <ClassMessageCard classId={id} />}</div>;
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs font-bold uppercase tracking-wide text-surface-400">{label}</p><p className="mt-1.5 text-sm font-bold text-surface-900">{value}</p></div>;
}
