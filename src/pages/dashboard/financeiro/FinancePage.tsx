import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownCircle, BarChart3, CalendarDays, Filter, HandCoins, Loader2, Pencil, Plus, RefreshCw, XCircle, WalletCards } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { BrazilianDateInput } from '@/components/ui/BrazilianDateInput';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Select } from '@/components/ui/Select';
import { useCongregation } from '@/hooks/useCongregation';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { cancelFinancialEntry, listFinancialEntries } from '@/services/financeiro';
import type { FinancialEntry, FinancialFilters } from '@/types/financeiro';
import { FINANCIAL_PAYMENT_LABELS } from '@/types/financeiro';
import { formatCongregationLabel } from '@/utils/format';
import { isoDateToBrazilian, parseBrazilianDate } from '@/utils/date';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

export function FinancePage() {
  const navigate = useNavigate();
  const { congregacoes } = useCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [entries, setEntries] = useState<FinancialEntry[]>([]);
  const [filters, setFilters] = useState<FinancialFilters>({});
  const [dateInputs, setDateInputs] = useState({ inicio: '', fim: '' });
  const [loading, setLoading] = useState(true);
  const [canceling, setCanceling] = useState(false);
  const [selected, setSelected] = useState<FinancialEntry | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setEntries(await listFinancialEntries(filters));
    } catch {
      showToast('Não foi possível carregar os lançamentos financeiros.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, showToast]);

  useEffect(() => { void load(); }, [load]);

  const totals = useMemo(() => {
    const confirmed = entries.filter((entry) => entry.status === 'confirmado');
    const incoming = confirmed.filter((entry) => entry.tipo === 'entrada').reduce((sum, entry) => sum + Number(entry.valor), 0);
    const outgoing = confirmed.filter((entry) => entry.tipo === 'saida').reduce((sum, entry) => sum + Number(entry.valor), 0);
    const pix = confirmed.filter((entry) => entry.origem === 'pix_portal_membro').reduce((sum, entry) => sum + Number(entry.valor), 0);
    return { incoming, outgoing, balance: incoming - outgoing, pix };
  }, [entries]);

  const handleCancel = async () => {
    if (!selected) return;
    setCanceling(true);
    try {
      await cancelFinancialEntry(selected.id);
      showToast('Lançamento cancelado. O registro foi mantido no histórico.', 'success');
      setSelected(null);
      await load();
    } catch {
      showToast('Não foi possível cancelar este lançamento.', 'error');
    } finally {
      setCanceling(false);
    }
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Tesouraria</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-surface-950">Controle Financeiro</h1><p className="mt-2 text-sm text-surface-600">Controle entradas e saídas manuais. Contribuições Pix confirmadas continuam sendo lançadas automaticamente.</p></div>
        <div className="flex flex-wrap gap-2">{hasPermission('relatorios.visualizar') && <Button variant="outline" onClick={() => navigate('/dashboard/financeiro/relatorios')}><BarChart3 size={16} />Relatórios</Button>}<Button variant="outline" onClick={() => void load()} loading={loading}><RefreshCw size={16} />Atualizar</Button>{hasPermission('financeiro.criar') && <Button onClick={() => navigate('/dashboard/financeiro/novo')}><Plus size={17} />Novo lançamento</Button>}</div>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Summary icon={ArrowDownCircle} label="Entradas confirmadas" value={currency.format(totals.incoming)} tone="success" />
        <Summary icon={HandCoins} label="Recebido pelo portal" value={currency.format(totals.pix)} tone="primary" />
        <Summary icon={WalletCards} label="Saldo do período" value={currency.format(totals.balance)} tone="primary" />
        <Summary icon={CalendarDays} label="Saídas confirmadas" value={currency.format(totals.outgoing)} tone="surface" />
      </div>

      <Card className="mt-7 p-5 sm:p-6">
        <div className="flex items-center gap-2"><Filter size={18} className="text-primary-600" /><h2 className="font-bold text-surface-950">Consulta rápida</h2></div>
        <div className="mt-4 grid gap-4 md:grid-cols-3 xl:grid-cols-6">
          <Select label="Congregação" name="congregacao" value={filters.congregacaoId ?? ''} onChange={(event) => setFilters((current) => ({ ...current, congregacaoId: event.target.value || undefined }))}><option value="">Todas permitidas</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select>
          <BrazilianDateInput label="Data inicial" name="data_inicio" value={dateInputs.inicio || isoDateToBrazilian(filters.dataInicio)} autoComplete="off" onChange={(value) => { setDateInputs((current) => ({ ...current, inicio: value })); const parsed = parseBrazilianDate(value); setFilters((current) => ({ ...current, dataInicio: parsed.iso ?? undefined })); }} />
          <BrazilianDateInput label="Data final" name="data_fim" value={dateInputs.fim || isoDateToBrazilian(filters.dataFim)} autoComplete="off" onChange={(value) => { setDateInputs((current) => ({ ...current, fim: value })); const parsed = parseBrazilianDate(value); setFilters((current) => ({ ...current, dataFim: parsed.iso ?? undefined })); }} />
          <Select label="Categoria" name="categoria" value={filters.categoria ?? ''} onChange={(event) => setFilters((current) => ({ ...current, categoria: event.target.value || undefined }))}><option value="">Todas</option><option value="Dízimo">Dízimo</option><option value="Oferta">Oferta</option><option value="Contribuição">Contribuição</option></Select>
          <Select label="Tipo" name="tipo" value={filters.tipo ?? ''} onChange={(event) => setFilters((current) => ({ ...current, tipo: event.target.value === 'entrada' || event.target.value === 'saida' ? event.target.value : undefined }))}><option value="">Todos</option><option value="entrada">Entradas</option><option value="saida">Saídas</option></Select>
          <Select label="Status" name="status" value={filters.status ?? ''} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value === 'confirmado' || event.target.value === 'cancelado' ? event.target.value : undefined }))}><option value="">Todos</option><option value="confirmado">Confirmados</option><option value="cancelado">Cancelados</option></Select>
        </div>
      </Card>

      <Card className="mt-6 overflow-hidden">
        {loading ? <div className="flex items-center justify-center py-16 text-surface-500"><Loader2 size={24} className="animate-spin" /></div> : entries.length === 0 ? <div className="py-16 text-center"><WalletCards size={30} className="mx-auto text-surface-300" /><p className="mt-3 text-sm text-surface-500">Nenhum lançamento encontrado neste período.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[1100px] text-left text-sm"><thead className="bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-5 py-3">Data</th><th className="px-5 py-3">Categoria / descrição</th><th className="px-5 py-3">Pessoa</th><th className="px-5 py-3">Congregação</th><th className="px-5 py-3">Origem / forma</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Valor</th><th className="px-5 py-3 text-right">Ações</th></tr></thead><tbody className="divide-y divide-surface-100">{entries.map((entry) => <tr key={entry.id} className={entry.status === 'cancelado' ? 'bg-surface-50 opacity-70' : ''}><td className="px-5 py-4 text-surface-600">{date.format(new Date(`${entry.data_lancamento}T00:00:00Z`))}</td><td className="px-5 py-4"><span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-bold text-primary-800">{entry.categoria}</span>{entry.descricao && <p className="mt-2 max-w-xs text-xs text-surface-500">{entry.descricao}</p>}</td><td className="px-5 py-4 font-semibold text-surface-900">{entry.pessoa_nome || 'Não identificado'}</td><td className="px-5 py-4 text-surface-600">{entry.congregacao ? formatCongregationLabel(entry.congregacao.nome_curto, entry.congregacao.nome) : '—'}</td><td className="px-5 py-4 text-surface-600"><p>{entry.origem === 'pix_portal_membro' ? 'Pix — Portal do Membro' : 'Manual'}</p><p className="mt-1 text-xs text-surface-400">{entry.forma_pagamento ? FINANCIAL_PAYMENT_LABELS[entry.forma_pagamento] : '—'}</p></td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${entry.status === 'confirmado' ? 'bg-success-100 text-success-800' : 'bg-error-50 text-error-700'}`}>{entry.status === 'confirmado' ? 'Confirmado' : 'Cancelado'}</span></td><td className={`px-5 py-4 text-right font-extrabold ${entry.tipo === 'entrada' ? 'text-success-700' : 'text-error-700'}`}>{entry.tipo === 'entrada' ? '+' : '−'} {currency.format(entry.valor)}</td><td className="px-5 py-4"><div className="flex justify-end gap-1">{entry.origem === 'manual' && hasPermission('financeiro.editar') && <button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-primary-50 hover:text-primary-700" aria-label={`Editar ${entry.descricao || entry.categoria}`} onClick={() => navigate(`/dashboard/financeiro/${entry.id}/editar`)}><Pencil size={17} /></button>}{entry.origem === 'manual' && entry.status === 'confirmado' && hasPermission('financeiro.editar') && <button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700" aria-label={`Cancelar ${entry.descricao || entry.categoria}`} onClick={() => setSelected(entry)}><XCircle size={17} /></button>}</div></td></tr>)}</tbody></table></div>}
      </Card>

      <ConfirmDialog open={Boolean(selected)} title="Cancelar lançamento?" description={selected ? `O lançamento “${selected.descricao || selected.categoria}” será marcado como cancelado e permanecerá no histórico contábil.` : ''} confirmLabel="Cancelar lançamento" loading={canceling} onCancel={() => setSelected(null)} onConfirm={() => void handleCancel()} />
    </div>
  );
}

function Summary({ icon: Icon, label, value, tone }: { icon: typeof WalletCards; label: string; value: string; tone: 'primary' | 'success' | 'surface' }) {
  const styles = tone === 'success' ? 'bg-success-100 text-success-700' : tone === 'primary' ? 'bg-primary-100 text-primary-700' : 'bg-surface-100 text-surface-600';
  return <Card className="flex items-center gap-4 p-5"><div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${styles}`}><Icon size={21} /></div><div><p className="text-xs font-semibold text-surface-500">{label}</p><p className="mt-1 text-xl font-extrabold text-surface-950">{value}</p></div></Card>;
}
