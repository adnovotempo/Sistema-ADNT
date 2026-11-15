import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Save } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useToast } from '@/hooks/useToast';
import { createAgendaEvent, getAgendaEventById, updateAgendaEvent } from '@/services/agenda';
import { listDepartments } from '@/services/departamentos';
import { listGroups } from '@/services/grupos';
import { listarPessoasParaSelecao } from '@/services/pessoas';
import type { AgendaEventInput, AgendaEventStatus, AgendaEventType } from '@/types/agenda';
import { AGENDA_STATUS_LABELS, AGENDA_TYPE_LABELS } from '@/types/agenda';
import type { Department, Group } from '@/types/organizacao';
import type { PessoaSelectOption } from '@/types/pessoa';
import { formatCongregationLabel } from '@/utils/format';

function toLocalInput(date: Date) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

const now = new Date();
now.setMinutes(Math.ceil(now.getMinutes() / 30) * 30, 0, 0);
const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);
const empty = { congregacao_id: '', departamento_id: '', grupo_id: '', responsavel_pessoa_id: '', titulo: '', tipo: 'culto' as AgendaEventType, descricao: '', local: '', data_inicio: toLocalInput(now), data_fim: toLocalInput(oneHourLater), dia_inteiro: false, status: 'agendado' as AgendaEventStatus, publico: true, destaque: false, observacoes: '' };
const nullable = (value: string) => value.trim() || null;

export function AgendaEventFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { usuario } = useCurrentUser();
  const { showToast } = useToast();
  const isGlobal = usuario?.scope === 'global';
  const [form, setForm] = useState({ ...empty, congregacao_id: isGlobal ? congregacaoAtualId ?? '' : usuario?.congregacao_id ?? '' });
  const [departments, setDepartments] = useState<Department[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [people, setPeople] = useState<PessoaSelectOption[]>([]);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    void getAgendaEventById(id).then((event) => {
      if (!active || !event) { if (active) setLoadError(true); return; }
      setForm({ congregacao_id: event.congregacao_id, departamento_id: event.departamento_id ?? '', grupo_id: event.grupo_id ?? '', responsavel_pessoa_id: event.responsavel_pessoa_id ?? '', titulo: event.titulo, tipo: event.tipo, descricao: event.descricao ?? '', local: event.local ?? '', data_inicio: toLocalInput(new Date(event.data_inicio)), data_fim: toLocalInput(new Date(event.data_fim)), dia_inteiro: event.dia_inteiro, status: event.status, publico: event.publico, destaque: event.destaque, observacoes: event.observacoes ?? '' });
    }).catch(() => { if (active) setLoadError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!form.congregacao_id) { setDepartments([]); setGroups([]); setPeople([]); return; }
    let active = true;
    void Promise.allSettled([listDepartments(form.congregacao_id), listGroups(form.congregacao_id), listarPessoasParaSelecao(form.congregacao_id)]).then((results) => {
      if (!active) return;
      setDepartments(results[0].status === 'fulfilled' ? results[0].value.filter((item) => item.ativo) : []);
      setGroups(results[1].status === 'fulfilled' ? results[1].value.filter((item) => item.ativo) : []);
      setPeople(results[2].status === 'fulfilled' ? results[2].value : []);
    });
    return () => { active = false; };
  }, [form.congregacao_id]);

  const toggleAllDay = (checked: boolean) => {
    setForm((current) => {
      if (!checked) return { ...current, dia_inteiro: false };
      const startDate = current.data_inicio.slice(0, 10) || new Date().toISOString().slice(0, 10);
      const endDate = current.data_fim.slice(0, 10) || startDate;
      return { ...current, dia_inteiro: true, data_inicio: `${startDate}T00:00`, data_fim: `${endDate}T23:59` };
    });
  };

  const submit = async () => {
    if (!form.congregacao_id || !form.titulo.trim() || !form.data_inicio || !form.data_fim) { showToast('Informe a congregação, o título e o período do evento.', 'error'); return; }
    const start = new Date(form.data_inicio);
    const end = new Date(form.data_fim);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) { showToast('A data final deve ser igual ou posterior à data inicial.', 'error'); return; }
    const payload: AgendaEventInput = { congregacao_id: form.congregacao_id, departamento_id: form.departamento_id || null, grupo_id: form.grupo_id || null, responsavel_pessoa_id: form.responsavel_pessoa_id || null, titulo: form.titulo.trim(), tipo: form.tipo, descricao: nullable(form.descricao), local: nullable(form.local), data_inicio: start.toISOString(), data_fim: end.toISOString(), dia_inteiro: form.dia_inteiro, status: form.status, publico: form.publico, destaque: form.destaque, observacoes: nullable(form.observacoes) };
    setSaving(true);
    try { if (id) await updateAgendaEvent(id, payload); else await createAgendaEvent(payload); showToast(editing ? 'Evento atualizado.' : 'Evento cadastrado.', 'success'); navigate('/dashboard/agenda', { replace: true }); }
    catch { showToast('Não foi possível salvar o evento. Verifique os dados e as permissões.', 'error'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="container-page py-10"><div className="h-[620px] animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (loadError) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold">Evento não encontrado</h1><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/agenda')}>Voltar</Button></Card></div>;

  return <div className="container-page py-8 sm:py-10"><button type="button" onClick={() => navigate('/dashboard/agenda')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar à agenda</button><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><CalendarDays size={27} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Programação</p><h1 className="mt-1 text-3xl font-extrabold text-surface-950">{editing ? 'Editar evento' : 'Novo evento'}</h1></div></div>

    <Card className="mt-8 p-5 sm:p-7"><h2 className="text-lg font-bold text-surface-950">Informações principais</h2><div className="mt-5 grid gap-5 md:grid-cols-2">{isGlobal ? <Select label="Congregação *" name="congregacao" value={form.congregacao_id} onChange={(event) => setForm((current) => ({ ...current, congregacao_id: event.target.value, departamento_id: '', grupo_id: '', responsavel_pessoa_id: '' }))}><option value="">Selecione</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select> : <Input label="Congregação" value={congregacoes.find((item) => item.id === form.congregacao_id)?.nome_curto || 'Congregação do usuário'} disabled />}<Select label="Tipo" name="tipo" value={form.tipo} onChange={(event) => setForm((current) => ({ ...current, tipo: event.target.value as AgendaEventType }))}>{Object.entries(AGENDA_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><Input label="Título *" value={form.titulo} onChange={(event) => setForm((current) => ({ ...current, titulo: event.target.value }))} placeholder="Ex.: Culto da Família" containerClassName="md:col-span-2" /><Input label="Local" value={form.local} onChange={(event) => setForm((current) => ({ ...current, local: event.target.value }))} placeholder="Ex.: Templo sede" /><Select label="Status" name="status" value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as AgendaEventStatus }))}>{Object.entries(AGENDA_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><div className="md:col-span-2"><Textarea label="Descrição pública" rows={4} value={form.descricao} onChange={(event) => setForm((current) => ({ ...current, descricao: event.target.value }))} placeholder="Informações que podem aparecer na página pública da agenda." /></div></div></Card>

    <Card className="mt-6 p-5 sm:p-7"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-lg font-bold text-surface-950">Data e horário</h2><p className="mt-1 text-sm text-surface-500">Informe o período completo da programação.</p></div><label className="flex items-center gap-2 text-sm font-semibold text-surface-800"><input type="checkbox" checked={form.dia_inteiro} onChange={(event) => toggleAllDay(event.target.checked)} className="h-4 w-4 accent-primary-600" />Evento de dia inteiro</label></div><div className="mt-5 grid gap-5 md:grid-cols-2"><Input label="Início *" type="datetime-local" value={form.data_inicio} onChange={(event) => setForm((current) => ({ ...current, data_inicio: event.target.value }))} /><Input label="Término *" type="datetime-local" value={form.data_fim} onChange={(event) => setForm((current) => ({ ...current, data_fim: event.target.value }))} /></div></Card>

    <Card className="mt-6 p-5 sm:p-7"><h2 className="text-lg font-bold text-surface-950">Organização</h2><div className="mt-5 grid gap-5 md:grid-cols-3"><Select label="Departamento" name="departamento" value={form.departamento_id} onChange={(event) => setForm((current) => ({ ...current, departamento_id: event.target.value }))}><option value="">Evento geral</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</Select><Select label="Grupo" name="grupo" value={form.grupo_id} onChange={(event) => setForm((current) => ({ ...current, grupo_id: event.target.value }))}><option value="">Nenhum grupo específico</option>{groups.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</Select><Select label="Responsável" name="responsavel" value={form.responsavel_pessoa_id} onChange={(event) => setForm((current) => ({ ...current, responsavel_pessoa_id: event.target.value }))}><option value="">Não definido</option>{people.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select></div></Card>

    <Card className="mt-6 p-5 sm:p-7"><h2 className="text-lg font-bold text-surface-950">Publicação</h2><div className="mt-5 grid gap-4 md:grid-cols-2"><label className="flex items-start gap-3 rounded-xl border border-surface-200 p-4"><input type="checkbox" checked={form.publico} onChange={(event) => setForm((current) => ({ ...current, publico: event.target.checked, destaque: event.target.checked ? current.destaque : false }))} className="mt-0.5 h-4 w-4 accent-primary-600" /><span><span className="block text-sm font-bold text-surface-900">Publicar no site</span><span className="mt-1 block text-xs leading-5 text-surface-500">O evento aparecerá na página pública da agenda enquanto estiver agendado.</span></span></label><label className="flex items-start gap-3 rounded-xl border border-surface-200 p-4"><input type="checkbox" checked={form.destaque} disabled={!form.publico} onChange={(event) => setForm((current) => ({ ...current, destaque: event.target.checked }))} className="mt-0.5 h-4 w-4 accent-primary-600 disabled:opacity-50" /><span><span className="block text-sm font-bold text-surface-900">Evento em destaque</span><span className="mt-1 block text-xs leading-5 text-surface-500">Recebe maior evidência na agenda pública.</span></span></label></div><div className="mt-5"><Textarea label="Observações internas" rows={3} value={form.observacoes} onChange={(event) => setForm((current) => ({ ...current, observacoes: event.target.value }))} placeholder="Estas observações não são exibidas no site público." /></div></Card>

    <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button variant="outline" onClick={() => navigate('/dashboard/agenda')}>Cancelar</Button><Button onClick={() => void submit()} loading={saving}><Save size={17} />Salvar evento</Button></div>
  </div>;
}
