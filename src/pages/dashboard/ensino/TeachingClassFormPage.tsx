import { useEffect, useState } from 'react';
import { ArrowLeft, GraduationCap, Save } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useEbdCongregation } from '@/hooks/useEbdCongregation';
import { useToast } from '@/hooks/useToast';
import { listDepartments } from '@/services/departamentos';
import { createTeachingClass, getTeachingClassById, updateTeachingClass } from '@/services/ensino';
import { listarPessoasParaSelecao } from '@/services/pessoas';
import type { TeachingClassInput, TeachingClassStatus, TeachingClassType } from '@/types/ensino';
import { TEACHING_CLASS_STATUS_LABELS, WEEKDAY_LABELS } from '@/types/ensino';
import type { Department } from '@/types/organizacao';
import type { PessoaSelectOption } from '@/types/pessoa';
import { formatCongregationLabel } from '@/utils/format';

export function TeachingClassFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useEbdCongregation();
  const { showToast } = useToast();
  const [form, setForm] = useState({ congregacao_id: congregacaoAtualId ?? '', departamento_id: '', professor_pessoa_id: '', secretario_pessoa_id: '', nome: '', tipo: 'ebd' as TeachingClassType, descricao: '', local: '', dia_semana: '', horario: '', data_inicio: '', data_fim: '', idade_minima: '', idade_maxima: '', status: 'ativa' as TeachingClassStatus });
  const [people, setPeople] = useState<PessoaSelectOption[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    void getTeachingClassById(id).then((item) => {
      if (!active || !item) { if (active) setNotFound(true); return; }
      setForm({ congregacao_id: item.congregacao_id, departamento_id: item.departamento_id ?? '', professor_pessoa_id: item.professor_pessoa_id ?? '', secretario_pessoa_id: item.secretario_pessoa_id ?? '', nome: item.nome, tipo: item.tipo, descricao: item.descricao ?? '', local: item.local ?? '', dia_semana: item.dia_semana?.toString() ?? '', horario: item.horario?.slice(0, 5) ?? '', data_inicio: item.data_inicio ?? '', data_fim: item.data_fim ?? '', idade_minima: item.idade_minima?.toString() ?? '', idade_maxima: item.idade_maxima?.toString() ?? '', status: item.status });
    }).catch(() => { if (active) setNotFound(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!form.congregacao_id) { setPeople([]); setDepartments([]); return; }
    let active = true;
    void Promise.all([listarPessoasParaSelecao(form.congregacao_id), listDepartments(form.congregacao_id)])
      .then(([peopleItems, departmentItems]) => { if (active) { setPeople(peopleItems); setDepartments(departmentItems.filter((item) => item.ativo)); } })
      .catch(() => { if (active) { setPeople([]); setDepartments([]); } });
    return () => { active = false; };
  }, [form.congregacao_id]);

  const submit = async () => {
    if (!form.congregacao_id || !form.nome.trim()) { showToast('Informe a congregação e o nome da turma.', 'error'); return; }
    if (form.data_inicio && form.data_fim && form.data_inicio > form.data_fim) { showToast('A data final não pode ser anterior à data inicial.', 'error'); return; }
    const ageMin = form.idade_minima === '' ? null : Number(form.idade_minima);
    const ageMax = form.idade_maxima === '' ? null : Number(form.idade_maxima);
    if ([ageMin, ageMax].some((age) => age !== null && (!Number.isInteger(age) || age < 0 || age > 120)) || (ageMin !== null && ageMax !== null && ageMin > ageMax)) { showToast('Confira a faixa etária: idades de 0 a 120, e a mínima não pode passar da máxima.', 'error'); return; }
    const payload: TeachingClassInput = { congregacao_id: form.congregacao_id, departamento_id: form.departamento_id || null, professor_pessoa_id: form.professor_pessoa_id || null, secretario_pessoa_id: form.secretario_pessoa_id || null, nome: form.nome.trim(), tipo: 'ebd', descricao: form.descricao.trim() || null, local: form.local.trim() || null, dia_semana: form.dia_semana === '' ? null : Number(form.dia_semana), horario: form.horario || null, data_inicio: form.data_inicio || null, data_fim: form.data_fim || null, idade_minima: ageMin, idade_maxima: ageMax, status: form.status };
    setSaving(true);
    try { if (id) await updateTeachingClass(id, payload); else await createTeachingClass(payload); showToast(editing ? 'Turma atualizada.' : 'Turma criada.', 'success'); navigate('/dashboard/ensino'); }
    catch { showToast('Não foi possível salvar a turma. Verifique os dados e se o nome já existe.', 'error'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="container-page py-10"><div className="h-[600px] animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (notFound) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold">Turma não encontrada</h1><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/ensino')}>Voltar à EBD</Button></Card></div>;

  return <div className="container-page py-8 sm:py-10"><button type="button" onClick={() => navigate('/dashboard/ensino')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar à EBD</button><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><GraduationCap size={27} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Formação cristã</p><h1 className="mt-1 text-3xl font-extrabold text-surface-950">{editing ? 'Editar turma' : 'Nova turma'}</h1></div></div><Card className="mt-8 p-5 sm:p-7"><div className="grid gap-5 md:grid-cols-2"><Select label="Congregação *" name="congregacao_id" value={form.congregacao_id} onChange={(event) => setForm((current) => ({ ...current, congregacao_id: event.target.value, departamento_id: '', professor_pessoa_id: '' }))}><option value="">Selecione</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select><Input label="Nome da turma *" name="nome" value={form.nome} onChange={(event) => setForm((current) => ({ ...current, nome: event.target.value }))} placeholder="Ex.: EBD — Jovens" /><Input label="Modalidade" value="Escola Bíblica Dominical" readOnly /><Select label="Status" name="status" value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as TeachingClassStatus }))}>{Object.entries(TEACHING_CLASS_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><Select label="Professor(a)" name="professor_pessoa_id" value={form.professor_pessoa_id} onChange={(event) => setForm((current) => ({ ...current, professor_pessoa_id: event.target.value }))}><option value="">Não definido</option>{people.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select><Select label="Secretário(a) da classe" name="secretario_pessoa_id" value={form.secretario_pessoa_id} onChange={(event) => setForm((current) => ({ ...current, secretario_pessoa_id: event.target.value }))}><option value="">Não definido</option>{people.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select><Select label="Departamento relacionado" name="departamento_id" value={form.departamento_id} onChange={(event) => setForm((current) => ({ ...current, departamento_id: event.target.value }))}><option value="">Nenhum / vários departamentos</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</Select><Select label="Dia da semana" name="dia_semana" value={form.dia_semana} onChange={(event) => setForm((current) => ({ ...current, dia_semana: event.target.value }))}><option value="">Não definido</option>{Object.entries(WEEKDAY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><Input label="Horário" name="horario" type="time" value={form.horario} onChange={(event) => setForm((current) => ({ ...current, horario: event.target.value }))} /><Input label="Local" name="local" value={form.local} onChange={(event) => setForm((current) => ({ ...current, local: event.target.value }))} placeholder="Ex.: Sala 2" /><div /><Input label="Data inicial" name="data_inicio" type="date" value={form.data_inicio} onChange={(event) => setForm((current) => ({ ...current, data_inicio: event.target.value }))} /><Input label="Data final" name="data_fim" type="date" value={form.data_fim} onChange={(event) => setForm((current) => ({ ...current, data_fim: event.target.value }))} /><Input label="Idade mínima dos alunos" name="idade_minima" type="number" min={0} max={120} value={form.idade_minima} onChange={(event) => setForm((current) => ({ ...current, idade_minima: event.target.value }))} placeholder="Ex.: 18" /><Input label="Idade máxima dos alunos" name="idade_maxima" type="number" min={0} max={120} value={form.idade_maxima} onChange={(event) => setForm((current) => ({ ...current, idade_maxima: event.target.value }))} placeholder="Ex.: 35" /><p className="-mt-3 text-xs text-surface-500 md:col-span-2">A faixa etária serve para recomendar alunos na hora da matrícula. Deixe em branco se a classe é para todas as idades.</p><div className="md:col-span-2"><Textarea label="Descrição / objetivo" name="descricao" rows={5} value={form.descricao} onChange={(event) => setForm((current) => ({ ...current, descricao: event.target.value }))} placeholder="Conteúdo, público-alvo e objetivo da turma" /></div></div><div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button variant="outline" onClick={() => navigate('/dashboard/ensino')}>Cancelar</Button><Button onClick={() => void submit()} loading={saving}><Save size={17} />Salvar turma</Button></div></Card></div>;
}
