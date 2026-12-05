import { LOGO_URL } from '@/lib/appPaths';
import { ReportExport } from '@/components/ui/ReportExport';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, FileBarChart, Filter, Loader2, Printer } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { BrazilianDateInput } from '@/components/ui/BrazilianDateInput';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { useCongregation } from '@/hooks/useCongregation';
import { useToast } from '@/hooks/useToast';
import { listFinancialCategories, listFinancialEntries, listMonthlyTithers } from '@/services/financeiro';
import { listarPessoasParaSelecao } from '@/services/pessoas';
import type { FinancialEntry, FinancialFilters } from '@/types/financeiro';
import { FINANCIAL_PAYMENT_LABELS } from '@/types/financeiro';
import type { PessoaSelectOption } from '@/types/pessoa';
import { formatCongregationLabel } from '@/utils/format';
import { isoDateToBrazilian, parseBrazilianDate } from '@/utils/date';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateFormatter = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

function monthBounds() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();
  return { dataInicio: `${year}-${month}-01`, dataFim: `${year}-${month}-${String(lastDay).padStart(2, '0')}` };
}

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

const monthTitle = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });

function csvCell(value: unknown): string {
  let text = String(value ?? '');
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function FinancialReportsPage() {
  const navigate = useNavigate();
  const { congregacoes } = useCongregation();
  const { showToast } = useToast();
  const [filters, setFilters] = useState<FinancialFilters>(() => ({ ...monthBounds(), status: 'confirmado' }));
  const [dateInputs, setDateInputs] = useState(() => {
    const bounds = monthBounds();
    return { inicio: isoDateToBrazilian(bounds.dataInicio), fim: isoDateToBrazilian(bounds.dataFim) };
  });
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [people, setPeople] = useState<PessoaSelectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [titherCongregationId, setTitherCongregationId] = useState('');
  // O lembrete do dia 1 abre aqui já no mês que acabou de fechar.
  const [searchParams] = useSearchParams();
  const reminderMonth = searchParams.get('dizimistas');
  const [titherMonth, setTitherMonth] = useState(reminderMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(reminderMonth) ? reminderMonth : currentMonth());
  useEffect(() => { if (reminderMonth) document.getElementById('lista-dizimistas')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [reminderMonth]);
  const [titherNames, setTitherNames] = useState<string[]>([]);
  const [tithersLoading, setTithersLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setEntries(await listFinancialEntries(filters, 10000));
    } catch {
      showToast('Não foi possível gerar o relatório com estes filtros.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, showToast]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    void listFinancialCategories().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    void listarPessoasParaSelecao(filters.congregacaoId)
      .then(setPeople)
      .catch(() => setPeople([]));
  }, [filters.congregacaoId]);

  useEffect(() => {
    if (titherCongregationId || congregacoes.length === 0) return;
    setTitherCongregationId(congregacoes[0].id);
  }, [congregacoes, titherCongregationId]);

  useEffect(() => {
    let active = true;
    if (!titherCongregationId || !titherMonth) {
      setTitherNames([]);
      return () => { active = false; };
    }
    setTithersLoading(true);
    void listMonthlyTithers(titherCongregationId, titherMonth)
      .then((names) => { if (active) setTitherNames(names); })
      .catch(() => { if (active) { setTitherNames([]); showToast('Não foi possível carregar a lista mensal de dizimistas.', 'error'); } })
      .finally(() => { if (active) setTithersLoading(false); });
    return () => { active = false; };
  }, [showToast, titherCongregationId, titherMonth]);

  const totals = useMemo(() => {
    const confirmed = entries.filter((entry) => entry.status === 'confirmado');
    const entradas = confirmed.filter((entry) => entry.tipo === 'entrada').reduce((sum, entry) => sum + Number(entry.valor), 0);
    const saidas = confirmed.filter((entry) => entry.tipo === 'saida').reduce((sum, entry) => sum + Number(entry.valor), 0);
    return { entradas, saidas, saldo: entradas - saidas };
  }, [entries]);

  const byCategory = useMemo(() => {
    const summary = new Map<string, { entradas: number; saidas: number; quantidade: number }>();
    for (const entry of entries.filter((item) => item.status === 'confirmado')) {
      const current = summary.get(entry.categoria) ?? { entradas: 0, saidas: 0, quantidade: 0 };
      current[entry.tipo === 'entrada' ? 'entradas' : 'saidas'] += Number(entry.valor);
      current.quantidade += 1;
      summary.set(entry.categoria, current);
    }
    return Array.from(summary.entries()).sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));
  }, [entries]);

  const exportCsv = () => {
    const header = ['Data', 'Tipo', 'Categoria', 'Descrição', 'Pessoa', 'Congregação', 'Forma de pagamento', 'Origem', 'Status', 'Valor'];
    const rows = entries.map((entry) => [
      dateFormatter.format(new Date(`${entry.data_lancamento}T00:00:00Z`)),
      entry.tipo === 'entrada' ? 'Entrada' : 'Saída',
      entry.categoria,
      entry.descricao ?? '',
      entry.pessoa_nome ?? '',
      entry.congregacao ? formatCongregationLabel(entry.congregacao.nome_curto, entry.congregacao.nome) : '',
      entry.forma_pagamento ? FINANCIAL_PAYMENT_LABELS[entry.forma_pagamento] : '',
      entry.origem === 'pix_portal_membro' ? 'Pix — Portal do Membro' : 'Manual',
      entry.status === 'confirmado' ? 'Confirmado' : 'Cancelado',
      Number(entry.valor).toFixed(2).replace('.', ','),
    ]);
    const csv = `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-financeiro-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    const bounds = monthBounds();
    setFilters({ ...bounds, status: 'confirmado' });
    setDateInputs({ inicio: isoDateToBrazilian(bounds.dataInicio), fim: isoDateToBrazilian(bounds.dataFim) });
  };

  const selectedTitherCongregation = congregacoes.find((item) => item.id === titherCongregationId);
  const titherMonthLabel = titherMonth
    ? monthTitle.format(new Date(`${titherMonth}-01T12:00:00`))
    : '';


  return (
    <div id="financial-report" className="container-page py-8 sm:py-10">
      <div className="print:hidden"><button type="button" onClick={() => navigate('/dashboard/relatorios')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar aos relatórios</button></div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Tesouraria</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-surface-950">Relatórios financeiros</h1><p className="mt-2 text-sm text-surface-600">Filtre por período, categoria, pessoa, tipo, origem e congregação.</p></div>
        <div className="flex flex-wrap gap-2 print:hidden"><Button variant="outline" onClick={exportCsv} disabled={entries.length === 0}><Download size={16} />Exportar CSV</Button><ReportExport target="financial-report" filename="relatorio-financeiro" landscape width={1200} disabled={loading || entries.length === 0} /></div>
      </div>

      <Card className="mt-7 p-5 sm:p-6 print:hidden">
        <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><Filter size={18} className="text-primary-600" /><h2 className="font-bold text-surface-950">Filtros do relatório</h2></div><button type="button" onClick={resetFilters} className="text-xs font-bold text-primary-700 hover:text-primary-900">Restaurar mês atual</button></div>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Select label="Congregação" name="rel_congregacao" value={filters.congregacaoId ?? ''} onChange={(event) => setFilters((current) => ({ ...current, congregacaoId: event.target.value || undefined, pessoaId: undefined }))}><option value="">Todas permitidas</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select>
          <BrazilianDateInput label="Data inicial" name="rel_inicio" value={dateInputs.inicio} autoComplete="off" onChange={(value) => { setDateInputs((current) => ({ ...current, inicio: value })); const parsed = parseBrazilianDate(value); setFilters((current) => ({ ...current, dataInicio: parsed.iso ?? undefined })); }} />
          <BrazilianDateInput label="Data final" name="rel_fim" value={dateInputs.fim} autoComplete="off" onChange={(value) => { setDateInputs((current) => ({ ...current, fim: value })); const parsed = parseBrazilianDate(value); setFilters((current) => ({ ...current, dataFim: parsed.iso ?? undefined })); }} />
          <Select label="Categoria" name="rel_categoria" value={filters.categoria ?? ''} onChange={(event) => setFilters((current) => ({ ...current, categoria: event.target.value || undefined }))}><option value="">Todas</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</Select>
          <Select label="Pessoa" name="rel_pessoa" value={filters.pessoaId ?? ''} onChange={(event) => setFilters((current) => ({ ...current, pessoaId: event.target.value || undefined }))}><option value="">Todas as pessoas</option>{people.map((item) => <option key={item.id} value={item.id}>{item.nome_completo}</option>)}</Select>
          <Select label="Tipo" name="rel_tipo" value={filters.tipo ?? ''} onChange={(event) => setFilters((current) => ({ ...current, tipo: event.target.value === 'entrada' || event.target.value === 'saida' ? event.target.value : undefined }))}><option value="">Entradas e saídas</option><option value="entrada">Somente entradas</option><option value="saida">Somente saídas</option></Select>
          <Select label="Origem" name="rel_origem" value={filters.origem ?? ''} onChange={(event) => setFilters((current) => ({ ...current, origem: event.target.value === 'manual' || event.target.value === 'pix_portal_membro' ? event.target.value : undefined }))}><option value="">Todas</option><option value="manual">Lançamento manual</option><option value="pix_portal_membro">Pix — Portal do Membro</option></Select>
          <Select label="Status" name="rel_status" value={filters.status ?? ''} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value === 'confirmado' || event.target.value === 'cancelado' ? event.target.value : undefined }))}><option value="">Todos</option><option value="confirmado">Confirmados</option><option value="cancelado">Cancelados</option></Select>
        </div>
      </Card>

      <Card id="lista-dizimistas" className="mt-7 scroll-mt-24 overflow-hidden print:hidden">
        <div className="border-b border-surface-200 bg-gradient-to-r from-primary-50 to-white px-5 py-5 sm:px-6"><div className="flex items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><Printer size={21} /></span><div><h2 className="text-lg font-extrabold text-surface-950">Lista mensal de dizimistas</h2><p className="mt-1 text-sm leading-6 text-surface-600">A arte mostra somente os nomes, sem valores, datas ou outras informações financeiras.</p></div></div></div>
        <div className="grid gap-4 p-5 sm:grid-cols-[2fr_1fr_1fr] sm:items-start sm:p-6">
          <Select label="Congregação" name="dizimistas_congregacao" value={titherCongregationId} onChange={(event) => setTitherCongregationId(event.target.value)}><option value="">Selecione</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select>
          <Select label="Mês de referência" name="dizimistas_mes" value={titherMonth.slice(5)} onChange={event => setTitherMonth(`${titherMonth.slice(0,4)}-${event.target.value}`)}>{Array.from({length:12},(_,i) => <option key={i} value={String(i+1).padStart(2,'0')}>{new Intl.DateTimeFormat('pt-BR',{month:'long'}).format(new Date(2026,i,1))}</option>)}</Select>
          <Select label="Ano" name="dizimistas_ano" value={titherMonth.slice(0,4)} onChange={event => setTitherMonth(`${event.target.value}-${titherMonth.slice(5)}`)}>{Array.from({length:new Date().getFullYear()-1900+6},(_,i) => new Date().getFullYear()+5-i).map(year => <option key={year} value={year}>{year}</option>)}</Select>
          <div className="sm:col-span-3"><ReportExport target="tithers-report" filename={`dizimistas-${titherMonth}`} width={820} disabled={!titherCongregationId || tithersLoading || titherNames.length === 0} /></div>
        </div>
        <p className="border-t border-surface-100 px-5 py-3 text-xs font-semibold text-surface-500 sm:px-6">{tithersLoading ? 'Carregando nomes...' : `${titherNames.length} dizimista(s) encontrado(s) para o mês selecionado.`}</p>
      </Card>

      <section id="tithers-report" data-export-hide className="tither-print-area mx-auto mt-7 max-w-[820px] overflow-hidden rounded-2xl border border-primary-200 bg-white shadow-card">
        <div className="relative overflow-hidden bg-surface-950 px-8 py-8 text-white sm:px-12">
          <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary-500/20" />
          <div className="relative flex items-center gap-5"><img src={LOGO_URL} alt="AD Novo Tempo" className="h-20 w-auto object-contain brightness-0 invert" /><div><p className="text-xs font-extrabold uppercase tracking-[0.24em] text-primary-300">Gratidão e fidelidade</p><h2 className="mt-2 text-3xl font-extrabold">Dizimistas do mês</h2><p className="mt-1 text-sm text-surface-300">{selectedTitherCongregation ? formatCongregationLabel(selectedTitherCongregation.nome_curto, selectedTitherCongregation.nome) : 'Selecione a congregação'} · <span className="capitalize">{titherMonthLabel || 'Selecione o mês'}</span></p></div></div>
        </div>
        <div className="px-8 py-8 sm:px-12 sm:py-10"><p className="text-center text-sm leading-6 text-surface-600">“Deus ama quem dá com alegria.” <span className="font-bold text-primary-700">2 Coríntios 9:7</span></p>{titherNames.length === 0 ? <p className="py-16 text-center text-sm text-surface-500">Nenhum dizimista encontrado neste mês.</p> : <ol className="mt-8 grid grid-cols-2 gap-x-12">{titherNames.map((name, index) => <li key={name} className="mb-3 break-inside-avoid border-b border-surface-100 pb-2 text-sm font-bold text-surface-900"><span className="mr-2 text-primary-600">{String(index + 1).padStart(2, '0')}.</span>{name}</li>)}</ol>}<div className="mt-10 border-t border-primary-200 pt-5 text-center"><p className="text-sm font-extrabold uppercase tracking-[0.16em] text-primary-700">AD Novo Tempo</p><p className="mt-1 text-xs text-surface-500">Servindo a Deus com amor, fidelidade e gratidão.</p></div></div>
      </section>

      <div className="mt-7 grid gap-4 sm:grid-cols-3"><Total label="Entradas confirmadas" value={totals.entradas} className="text-success-700" /><Total label="Saídas confirmadas" value={totals.saidas} className="text-error-700" /><Total label="Saldo do relatório" value={totals.saldo} className={totals.saldo >= 0 ? 'text-primary-700' : 'text-error-700'} /></div>

      {byCategory.length > 0 && <Card className="mt-6 overflow-hidden"><div className="border-b border-surface-200 px-5 py-4"><h2 className="font-bold text-surface-950">Resumo por categoria</h2></div><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-5 py-3">Categoria</th><th className="px-5 py-3 text-right">Movimentações</th><th className="px-5 py-3 text-right">Entradas</th><th className="px-5 py-3 text-right">Saídas</th><th className="px-5 py-3 text-right">Resultado</th></tr></thead><tbody className="divide-y divide-surface-100">{byCategory.map(([category, values]) => <tr key={category}><td className="px-5 py-3 font-bold text-surface-900">{category}</td><td className="px-5 py-3 text-right text-surface-600">{values.quantidade}</td><td className="px-5 py-3 text-right text-success-700">{currency.format(values.entradas)}</td><td className="px-5 py-3 text-right text-error-700">{currency.format(values.saidas)}</td><td className="px-5 py-3 text-right font-bold text-surface-900">{currency.format(values.entradas - values.saidas)}</td></tr>)}</tbody></table></div></Card>}

      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center gap-2 border-b border-surface-200 px-5 py-4"><FileBarChart size={18} className="text-primary-600" /><h2 className="font-bold text-surface-950">Lançamentos do relatório</h2><span className="ml-auto text-xs font-semibold text-surface-500">{entries.length} registro(s)</span></div>
        {loading ? <div className="flex items-center justify-center py-16 text-surface-500"><Loader2 size={24} className="animate-spin" /></div> : entries.length === 0 ? <div className="py-16 text-center text-sm text-surface-500">Nenhum lançamento encontrado para os filtros informados.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-sm"><thead className="bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-5 py-3">Data</th><th className="px-5 py-3">Tipo</th><th className="px-5 py-3">Categoria / descrição</th><th className="px-5 py-3">Pessoa</th><th className="px-5 py-3">Origem</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Valor</th></tr></thead><tbody className="divide-y divide-surface-100">{entries.map((entry) => <tr key={entry.id}><td className="px-5 py-4 text-surface-600">{dateFormatter.format(new Date(`${entry.data_lancamento}T00:00:00Z`))}</td><td className="px-5 py-4 font-semibold text-surface-700">{entry.tipo === 'entrada' ? 'Entrada' : 'Saída'}</td><td className="px-5 py-4"><p className="font-bold text-surface-900">{entry.categoria}</p>{entry.descricao && <p className="mt-1 text-xs text-surface-500">{entry.descricao}</p>}</td><td className="px-5 py-4 text-surface-700">{entry.pessoa_nome || '—'}</td><td className="px-5 py-4 text-surface-600">{entry.origem === 'pix_portal_membro' ? 'Pix — Portal' : 'Manual'}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${entry.status === 'confirmado' ? 'bg-success-100 text-success-800' : 'bg-error-50 text-error-700'}`}>{entry.status === 'confirmado' ? 'Confirmado' : 'Cancelado'}</span></td><td className={`px-5 py-4 text-right font-extrabold ${entry.tipo === 'entrada' ? 'text-success-700' : 'text-error-700'}`}>{entry.tipo === 'entrada' ? '+' : '−'} {currency.format(entry.valor)}</td></tr>)}</tbody></table></div>}
      </Card>
    </div>
  );
}

function Total({ label, value, className }: { label: string; value: number; className: string }) {
  return <Card className="p-5"><p className="text-xs font-semibold text-surface-500">{label}</p><p className={`mt-2 text-2xl font-extrabold ${className}`}>{currency.format(value)}</p></Card>;
}
