import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Save, WalletCards } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { BrazilianDateInput } from '@/components/ui/BrazilianDateInput';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCongregation } from '@/hooks/useCongregation';
import { useToast } from '@/hooks/useToast';
import { createFinancialEntry, getFinancialEntryById, listFinancialCategories, updateFinancialEntry } from '@/services/financeiro';
import { listarPessoasParaSelecao } from '@/services/pessoas';
import type { FinancialEntry, FinancialEntryInput, FinancialEntryKind, FinancialPaymentMethod } from '@/types/financeiro';
import { FINANCIAL_PAYMENT_LABELS } from '@/types/financeiro';
import type { PessoaSelectOption } from '@/types/pessoa';
import { formatCongregationLabel } from '@/utils/format';
import { isoDateToBrazilian, parseBrazilianDate, todayIsoDate } from '@/utils/date';

const CATEGORY_SUGGESTIONS = ['Dízimo', 'Oferta', 'Contribuição', 'Doação', 'Evento', 'Manutenção', 'Água', 'Energia', 'Aluguel', 'Material', 'Transporte', 'Outros'];

interface FormState {
  congregacao_id: string;
  tipo: FinancialEntryKind;
  categoria: string;
  descricao: string;
  valor: string;
  data_lancamento: string;
  forma_pagamento: FinancialPaymentMethod;
  pessoa_id: string;
  observacoes: string;
}

function formatMoneyInput(value: string): string {
  const cents = Number(value.replace(/\D/g, '') || '0');
  return (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function valueFromMoneyInput(value: string): number {
  return Number(value.replace(/\D/g, '') || '0') / 100;
}

function initialState(congregacaoId = ''): FormState {
  return {
    congregacao_id: congregacaoId,
    tipo: 'entrada',
    categoria: '',
    descricao: '',
    valor: '0,00',
    data_lancamento: isoDateToBrazilian(todayIsoDate()),
    forma_pagamento: 'dinheiro',
    pessoa_id: '',
    observacoes: '',
  };
}

export function FinancialEntryFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { showToast } = useToast();
  const [form, setForm] = useState<FormState>(() => initialState(congregacaoAtualId ?? ''));
  const [original, setOriginal] = useState<FinancialEntry | null>(null);
  const [people, setPeople] = useState<PessoaSelectOption[]>([]);
  const [categories, setCategories] = useState<string[]>(CATEGORY_SUGGESTIONS);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    void getFinancialEntryById(id)
      .then((entry) => {
        if (!active) return;
        if (!entry || entry.origem !== 'manual') {
          setNotFound(true);
          return;
        }
        setOriginal(entry);
        setForm({
          congregacao_id: entry.congregacao_id,
          tipo: entry.tipo,
          categoria: entry.categoria,
          descricao: entry.descricao ?? '',
          valor: Number(entry.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          data_lancamento: isoDateToBrazilian(entry.data_lancamento),
          forma_pagamento: entry.forma_pagamento ?? 'outro',
          pessoa_id: entry.pessoa_id ?? '',
          observacoes: entry.observacoes ?? '',
        });
      })
      .catch(() => { if (active) setNotFound(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    void listFinancialCategories()
      .then((items) => setCategories(Array.from(new Set([...CATEGORY_SUGGESTIONS, ...items]))))
      .catch(() => setCategories(CATEGORY_SUGGESTIONS));
  }, []);

  useEffect(() => {
    if (!form.congregacao_id) {
      setPeople([]);
      return;
    }
    let active = true;
    void listarPessoasParaSelecao(form.congregacao_id)
      .then((items) => { if (active) setPeople(items); })
      .catch(() => { if (active) setPeople([]); });
    return () => { active = false; };
  }, [form.congregacao_id]);

  const selectedPerson = useMemo(() => people.find((person) => person.id === form.pessoa_id) ?? null, [form.pessoa_id, people]);

  const savingRef = useRef(false);
  const submit = async (saveAndNew = false) => {
    if (savingRef.current) return;
    const nextErrors: Record<string, string> = {};
    const numericValue = valueFromMoneyInput(form.valor);
    if (!form.congregacao_id) nextErrors.congregacao_id = 'Selecione a congregação.';
    if (!form.categoria.trim()) nextErrors.categoria = 'Informe a categoria.';
    if (numericValue <= 0) nextErrors.valor = 'Informe um valor maior que zero.';
    const launchDate = parseBrazilianDate(form.data_lancamento);
    if (!form.data_lancamento) nextErrors.data_lancamento = 'Informe a data.';
    else if (launchDate.error) nextErrors.data_lancamento = launchDate.error.replace('nascimento', 'lançamento');
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload: FinancialEntryInput = {
      congregacao_id: form.congregacao_id,
      tipo: form.tipo,
      categoria: form.categoria.trim(),
      descricao: form.descricao.trim() || null,
      valor: numericValue,
      data_lancamento: launchDate.iso ?? todayIsoDate(),
      forma_pagamento: form.forma_pagamento,
      pessoa_id: selectedPerson?.id ?? null,
      pessoa_nome: selectedPerson?.nome_completo ?? null,
      observacoes: form.observacoes.trim() || null,
      status: original?.status ?? 'confirmado',
    };

    savingRef.current = true;
    setSaving(true);
    try {
      if (id) await updateFinancialEntry(id, payload);
      else await createFinancialEntry(payload);
      showToast(editing ? 'Lançamento atualizado com sucesso.' : 'Lançamento criado com sucesso.', 'success');
      if (saveAndNew && !editing) {
        setForm((current) => ({ ...current, valor: '0,00', pessoa_id: '' }));
        setErrors({});
        document.querySelector<HTMLInputElement>('input[name=valor]')?.focus();
      } else navigate('/dashboard/financeiro');
    } catch {
      showToast('Não foi possível salvar o lançamento. Verifique os dados e suas permissões.', 'error');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (loading) return <div className="container-page py-10"><div className="h-9 w-72 animate-pulse rounded-lg bg-surface-200" /><div className="mt-7 h-[500px] animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (notFound) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold text-surface-950">Lançamento não disponível para edição</h1><p className="mt-2 text-sm text-surface-600">Somente lançamentos manuais podem ser alterados. Registros Pix permanecem protegidos.</p><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/financeiro')}>Voltar ao financeiro</Button></Card></div>;

  return (
    <div className="container-page py-8 sm:py-10">
      <button type="button" onClick={() => navigate('/dashboard/financeiro')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar ao financeiro</button>
      <div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><WalletCards size={26} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Tesouraria</p><h1 className="mt-1 text-3xl font-extrabold tracking-tight text-surface-950">{editing ? 'Editar lançamento' : 'Novo lançamento manual'}</h1></div></div>

      <Card className="mt-8 p-5 sm:p-7">
        <fieldset disabled={saving} className="grid gap-5 md:grid-cols-2">
          <Select label="Tipo *" name="tipo" value={form.tipo} onChange={(event) => setForm((current) => ({ ...current, tipo: event.target.value as FinancialEntryKind }))}><option value="entrada">Entrada</option><option value="saida">Saída</option></Select>
          <Select label="Congregação *" name="congregacao_id" value={form.congregacao_id} error={errors.congregacao_id} onChange={(event) => setForm((current) => ({ ...current, congregacao_id: event.target.value, pessoa_id: '' }))}><option value="">Selecione</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select>
          <Select label="Categoria *" name="categoria" value={form.categoria} error={errors.categoria} onChange={(event) => setForm((current) => ({ ...current, categoria: event.target.value }))}><option value="">Selecione a categoria</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</Select>
          <BrazilianDateInput label="Data *" name="data_lancamento" value={form.data_lancamento} error={errors.data_lancamento} autoComplete="off" onChange={(value) => setForm((current) => ({ ...current, data_lancamento: value }))} />
          <Input label="Descrição (opcional)" name="descricao" value={form.descricao} onChange={(event) => setForm((current) => ({ ...current, descricao: event.target.value }))} placeholder="Descreva a movimentação, se necessário" />
          <Input label="Valor *" name="valor" inputMode="numeric" value={`R$ ${form.valor}`} error={errors.valor} onChange={(event) => setForm((current) => ({ ...current, valor: formatMoneyInput(event.target.value) }))} />
          <Select label="Forma de pagamento *" name="forma_pagamento" value={form.forma_pagamento} onChange={(event) => setForm((current) => ({ ...current, forma_pagamento: event.target.value as FinancialPaymentMethod }))}>{Object.entries(FINANCIAL_PAYMENT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
          <Select label="Pessoa vinculada (opcional)" name="pessoa_id" value={form.pessoa_id} disabled={!form.congregacao_id} onChange={(event) => setForm((current) => ({ ...current, pessoa_id: event.target.value }))}><option value="">Não vincular a uma pessoa</option>{people.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select>
          <div className="md:col-span-2"><Textarea label="Observações" name="observacoes" rows={4} value={form.observacoes} onChange={(event) => setForm((current) => ({ ...current, observacoes: event.target.value }))} placeholder="Informações adicionais, comprovante, responsável ou finalidade" /></div>
        </fieldset>
        {original?.status === 'cancelado' && <p className="mt-5 rounded-xl bg-error-50 px-4 py-3 text-sm font-semibold text-error-700">Este lançamento está cancelado. A edição não o reativa.</p>}
        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button variant="outline" onClick={() => navigate('/dashboard/financeiro')} disabled={saving}>Cancelar</Button>{!editing && <Button variant="outline" onClick={() => void submit(true)} disabled={saving}><Save size={17} />Salvar e novo</Button>}<Button onClick={() => void submit()} loading={saving}><Save size={17} />Salvar lançamento</Button></div>
      </Card>
    </div>
  );
}
