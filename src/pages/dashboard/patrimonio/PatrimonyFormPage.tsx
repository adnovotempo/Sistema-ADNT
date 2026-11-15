import { useEffect, useState } from 'react';
import { Archive, ArrowLeft, Save } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useToast } from '@/hooks/useToast';
import { createPatrimonyItem, getPatrimonyItemById, listPatrimonyCategories, updatePatrimonyItem } from '@/services/patrimonio';
import { listarPessoasParaSelecao } from '@/services/pessoas';
import type { PatrimonyAcquisition, PatrimonyCondition, PatrimonyInput, PatrimonyStatus } from '@/types/patrimonio';
import { PATRIMONY_ACQUISITION_LABELS, PATRIMONY_CONDITION_LABELS, PATRIMONY_STATUS_LABELS } from '@/types/patrimonio';
import type { PessoaSelectOption } from '@/types/pessoa';
import { formatCongregationLabel } from '@/utils/format';

const today = new Date().toISOString().slice(0, 10);
const empty = { congregacao_id: '', codigo: '', nome: '', categoria: '', descricao: '', marca: '', modelo: '', numero_serie: '', data_aquisicao: '', valor_aquisicao: '', forma_aquisicao: 'compra' as PatrimonyAcquisition, fornecedor: '', nota_fiscal: '', localizacao: '', responsavel_pessoa_id: '', estado_conservacao: 'bom' as PatrimonyCondition, status: 'ativo' as PatrimonyStatus, data_baixa: '', motivo_baixa: '', observacoes: '' };
const nullable = (value: string) => value.trim() || null;

export function PatrimonyFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { usuario } = useCurrentUser();
  const { showToast } = useToast();
  const isGlobal = usuario?.scope === 'global';
  const [form, setForm] = useState({ ...empty, congregacao_id: isGlobal ? congregacaoAtualId ?? '' : usuario?.congregacao_id ?? '' });
  const [people, setPeople] = useState<PessoaSelectOption[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    void listPatrimonyCategories().then((values) => { if (active) setCategories(values); }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!id) return;
    let active = true;
    void getPatrimonyItemById(id).then((item) => {
      if (!active || !item) { if (active) setLoadError(true); return; }
      setForm({ congregacao_id: item.congregacao_id, codigo: item.codigo, nome: item.nome, categoria: item.categoria, descricao: item.descricao ?? '', marca: item.marca ?? '', modelo: item.modelo ?? '', numero_serie: item.numero_serie ?? '', data_aquisicao: item.data_aquisicao ?? '', valor_aquisicao: item.valor_aquisicao?.toString() ?? '', forma_aquisicao: item.forma_aquisicao, fornecedor: item.fornecedor ?? '', nota_fiscal: item.nota_fiscal ?? '', localizacao: item.localizacao ?? '', responsavel_pessoa_id: item.responsavel_pessoa_id ?? '', estado_conservacao: item.estado_conservacao, status: item.status, data_baixa: item.data_baixa ?? '', motivo_baixa: item.motivo_baixa ?? '', observacoes: item.observacoes ?? '' });
    }).catch(() => { if (active) setLoadError(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!form.congregacao_id) { setPeople([]); return; }
    let active = true;
    void listarPessoasParaSelecao(form.congregacao_id).then((values) => { if (active) setPeople(values); }).catch(() => { if (active) setPeople([]); });
    return () => { active = false; };
  }, [form.congregacao_id]);

  const submit = async () => {
    if (!form.congregacao_id || !form.nome.trim() || !form.categoria.trim()) { showToast('Informe a congregação, o nome e a categoria.', 'error'); return; }
    if (form.valor_aquisicao && Number(form.valor_aquisicao) < 0) { showToast('O valor de aquisição não pode ser negativo.', 'error'); return; }
    if (form.status === 'baixado' && !form.motivo_baixa.trim()) { showToast('Informe o motivo da baixa.', 'error'); return; }
    const payload: PatrimonyInput = {
      congregacao_id: form.congregacao_id,
      codigo: form.codigo.trim(),
      nome: form.nome.trim(),
      categoria: form.categoria.trim(),
      descricao: nullable(form.descricao),
      marca: nullable(form.marca),
      modelo: nullable(form.modelo),
      numero_serie: nullable(form.numero_serie),
      data_aquisicao: form.data_aquisicao || null,
      valor_aquisicao: form.valor_aquisicao === '' ? null : Number(form.valor_aquisicao),
      forma_aquisicao: form.forma_aquisicao,
      fornecedor: nullable(form.fornecedor),
      nota_fiscal: nullable(form.nota_fiscal),
      localizacao: nullable(form.localizacao),
      responsavel_pessoa_id: form.responsavel_pessoa_id || null,
      estado_conservacao: form.estado_conservacao,
      status: form.status,
      data_baixa: form.status === 'baixado' ? form.data_baixa || today : null,
      motivo_baixa: form.status === 'baixado' ? nullable(form.motivo_baixa) : null,
      observacoes: nullable(form.observacoes),
    };
    setSaving(true);
    try {
      const item = id ? await updatePatrimonyItem(id, payload) : await createPatrimonyItem(payload);
      showToast(editing ? 'Patrimônio atualizado.' : 'Patrimônio cadastrado.', 'success');
      navigate(`/dashboard/patrimonio/${item.id}`, { replace: true });
    } catch {
      showToast('Não foi possível salvar. Verifique o código, os dados e as permissões.', 'error');
    } finally { setSaving(false); }
  };

  if (loading) return <div className="container-page py-10"><div className="h-[620px] animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (loadError) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold">Patrimônio não encontrado</h1><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/patrimonio')}>Voltar</Button></Card></div>;

  return <div className="container-page py-8 sm:py-10"><button type="button" onClick={() => navigate(id ? `/dashboard/patrimonio/${id}` : '/dashboard/patrimonio')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar ao patrimônio</button><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><Archive size={26} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Inventário</p><h1 className="mt-1 text-3xl font-extrabold text-surface-950">{editing ? 'Editar patrimônio' : 'Novo patrimônio'}</h1><p className="mt-1 text-sm text-surface-500">Alterações de situação, local, responsável e conservação entram automaticamente no histórico.</p></div></div>

    <Card className="mt-8 p-5 sm:p-7"><h2 className="text-lg font-bold text-surface-950">Identificação</h2><div className="mt-5 grid gap-5 md:grid-cols-2">
      {isGlobal ? <Select label="Congregação *" name="congregacao_id" value={form.congregacao_id} onChange={(event) => setForm((current) => ({ ...current, congregacao_id: event.target.value, responsavel_pessoa_id: '' }))}><option value="">Selecione</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select> : <Input label="Congregação" value={congregacoes.find((item) => item.id === form.congregacao_id)?.nome_curto || 'Congregação do usuário'} disabled />}
      <Input label="Código patrimonial" value={form.codigo} onChange={(event) => setForm((current) => ({ ...current, codigo: event.target.value.toUpperCase() }))} placeholder="Deixe vazio para gerar automaticamente" />
      <Input label="Nome do bem *" value={form.nome} onChange={(event) => setForm((current) => ({ ...current, nome: event.target.value }))} placeholder="Ex.: Caixa de som ativa" />
      <div><Input label="Categoria *" list="patrimonio_categorias" value={form.categoria} onChange={(event) => setForm((current) => ({ ...current, categoria: event.target.value }))} placeholder="Ex.: Som, Móveis, Informática" /><datalist id="patrimonio_categorias">{categories.map((category) => <option key={category} value={category} />)}</datalist></div>
      <Input label="Marca" value={form.marca} onChange={(event) => setForm((current) => ({ ...current, marca: event.target.value }))} />
      <Input label="Modelo" value={form.modelo} onChange={(event) => setForm((current) => ({ ...current, modelo: event.target.value }))} />
      <Input label="Número de série" value={form.numero_serie} onChange={(event) => setForm((current) => ({ ...current, numero_serie: event.target.value }))} />
      <Input label="Localização" value={form.localizacao} onChange={(event) => setForm((current) => ({ ...current, localizacao: event.target.value }))} placeholder="Ex.: Templo — lado direito" />
      <Select label="Responsável" name="responsavel" value={form.responsavel_pessoa_id} onChange={(event) => setForm((current) => ({ ...current, responsavel_pessoa_id: event.target.value }))}><option value="">Sem responsável definido</option>{people.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select>
      <Select label="Estado de conservação" name="conservacao" value={form.estado_conservacao} onChange={(event) => setForm((current) => ({ ...current, estado_conservacao: event.target.value as PatrimonyCondition }))}>{Object.entries(PATRIMONY_CONDITION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
      <Select label="Situação" name="status" value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value as PatrimonyStatus, data_baixa: event.target.value === 'baixado' ? current.data_baixa || today : '', motivo_baixa: event.target.value === 'baixado' ? current.motivo_baixa : '' }))}>{Object.entries(PATRIMONY_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
      <div className="md:col-span-2"><Textarea label="Descrição" rows={4} value={form.descricao} onChange={(event) => setForm((current) => ({ ...current, descricao: event.target.value }))} /></div>
    </div></Card>

    <Card className="mt-6 p-5 sm:p-7"><h2 className="text-lg font-bold text-surface-950">Aquisição</h2><div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3"><Input label="Data de aquisição" type="date" value={form.data_aquisicao} onChange={(event) => setForm((current) => ({ ...current, data_aquisicao: event.target.value }))} /><Input label="Valor de aquisição" type="number" min="0" step="0.01" value={form.valor_aquisicao} onChange={(event) => setForm((current) => ({ ...current, valor_aquisicao: event.target.value }))} placeholder="0,00" /><Select label="Forma de aquisição" name="aquisicao" value={form.forma_aquisicao} onChange={(event) => setForm((current) => ({ ...current, forma_aquisicao: event.target.value as PatrimonyAcquisition }))}>{Object.entries(PATRIMONY_ACQUISITION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><Input label="Fornecedor ou doador" value={form.fornecedor} onChange={(event) => setForm((current) => ({ ...current, fornecedor: event.target.value }))} /><Input label="Nota fiscal / documento" value={form.nota_fiscal} onChange={(event) => setForm((current) => ({ ...current, nota_fiscal: event.target.value }))} /></div></Card>

    {form.status === 'baixado' && <Card className="mt-6 border-error-200 p-5 sm:p-7"><h2 className="text-lg font-bold text-error-800">Baixa patrimonial</h2><p className="mt-1 text-sm text-surface-600">A baixa preserva o cadastro e todo o histórico do bem.</p><div className="mt-5 grid gap-5 md:grid-cols-2"><Input label="Data da baixa *" type="date" value={form.data_baixa} onChange={(event) => setForm((current) => ({ ...current, data_baixa: event.target.value }))} /><Input label="Motivo da baixa *" value={form.motivo_baixa} onChange={(event) => setForm((current) => ({ ...current, motivo_baixa: event.target.value }))} placeholder="Ex.: Item sem possibilidade de reparo" /></div></Card>}

    <Card className="mt-6 p-5 sm:p-7"><Textarea label="Observações" rows={4} value={form.observacoes} onChange={(event) => setForm((current) => ({ ...current, observacoes: event.target.value }))} /></Card>
    <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button variant="outline" onClick={() => navigate(id ? `/dashboard/patrimonio/${id}` : '/dashboard/patrimonio')}>Cancelar</Button><Button onClick={() => void submit()} loading={saving}><Save size={17} />Salvar patrimônio</Button></div>
  </div>;
}
