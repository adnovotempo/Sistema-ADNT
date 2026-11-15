import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, CircleDollarSign, Eye, Filter, PackageCheck, Pencil, Plus, Search, Wrench } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { useCongregation } from '@/hooks/useCongregation';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { listPatrimonyCategories, listPatrimonyItems } from '@/services/patrimonio';
import type { PatrimonyCondition, PatrimonyFilters, PatrimonyItem, PatrimonyStatus } from '@/types/patrimonio';
import { PATRIMONY_CONDITION_LABELS, PATRIMONY_STATUS_LABELS } from '@/types/patrimonio';
import { formatCongregationLabel } from '@/utils/format';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function statusClass(status: PatrimonyStatus) {
  if (status === 'ativo') return 'bg-success-100 text-success-800';
  if (status === 'manutencao') return 'bg-warning-100 text-warning-800';
  if (status === 'baixado') return 'bg-error-50 text-error-700';
  return 'bg-primary-100 text-primary-800';
}

export function PatrimonyPage() {
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [items, setItems] = useState<PatrimonyItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [filters, setFilters] = useState<PatrimonyFilters>({ congregacaoId: congregacaoAtualId ?? undefined });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setFilters((current) => ({ ...current, congregacaoId: congregacaoAtualId ?? undefined }));
  }, [congregacaoAtualId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [loadedItems, loadedCategories] = await Promise.all([listPatrimonyItems(filters), listPatrimonyCategories()]);
      setItems(loadedItems);
      setCategories(loadedCategories);
    } catch {
      showToast('Não foi possível carregar o patrimônio.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, showToast]);

  useEffect(() => { void load(); }, [load]);

  const totals = useMemo(() => ({
    total: items.length,
    active: items.filter((item) => item.status === 'ativo').length,
    maintenance: items.filter((item) => item.status === 'manutencao').length,
    value: items.filter((item) => item.status !== 'baixado').reduce((sum, item) => sum + Number(item.valor_aquisicao ?? 0), 0),
  }), [items]);

  return <div className="container-page py-8 sm:py-10">
    <SectionHeading eyebrow="Inventário da igreja" title="Patrimônio" description="Cadastre e acompanhe bens, responsáveis, localização, conservação, manutenção, empréstimos e baixas." action={hasPermission('patrimonio.criar') ? <Button onClick={() => navigate('/dashboard/patrimonio/novo')}><Plus size={17} />Novo patrimônio</Button> : undefined} />

    <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Summary icon={Archive} label="Itens encontrados" value={String(totals.total)} />
      <Summary icon={PackageCheck} label="Itens ativos" value={String(totals.active)} tone="success" />
      <Summary icon={Wrench} label="Em manutenção" value={String(totals.maintenance)} tone="warning" />
      <Summary icon={CircleDollarSign} label="Valor de aquisição" value={currency.format(totals.value)} />
    </div>

    <Card className="mt-7 p-5 sm:p-6"><div className="flex items-center gap-2"><Filter size={18} className="text-primary-600" /><h2 className="font-bold text-surface-950">Filtros</h2></div><div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
      <Input label="Buscar" value={filters.busca ?? ''} onChange={(event) => setFilters((current) => ({ ...current, busca: event.target.value || undefined }))} placeholder="Nome, código, categoria ou local" icon={<Search size={16} />} />
      <Select label="Congregação" name="congregacao" value={filters.congregacaoId ?? ''} onChange={(event) => setFilters((current) => ({ ...current, congregacaoId: event.target.value || undefined }))}><option value="">Todas permitidas</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select>
      <Select label="Categoria" name="categoria" value={filters.categoria ?? ''} onChange={(event) => setFilters((current) => ({ ...current, categoria: event.target.value || undefined }))}><option value="">Todas</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</Select>
      <Select label="Situação" name="status" value={filters.status ?? ''} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value as PatrimonyStatus || undefined }))}><option value="">Todas</option>{Object.entries(PATRIMONY_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
      <Select label="Conservação" name="estado" value={filters.estado ?? ''} onChange={(event) => setFilters((current) => ({ ...current, estado: event.target.value as PatrimonyCondition || undefined }))}><option value="">Todos</option>{Object.entries(PATRIMONY_CONDITION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
    </div></Card>

    {loading ? <div className="mt-6 h-96 animate-pulse rounded-2xl bg-surface-100" /> : items.length === 0 ? <div className="mt-6"><EmptyState title="Nenhum patrimônio encontrado" description="Cadastre o primeiro bem ou ajuste os filtros da pesquisa." icon={Archive} /></div> : <Card className="mt-6 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead className="bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-5 py-3">Código / patrimônio</th><th className="px-5 py-3">Categoria</th><th className="px-5 py-3">Congregação</th><th className="px-5 py-3">Local / responsável</th><th className="px-5 py-3">Conservação</th><th className="px-5 py-3">Situação</th><th className="px-5 py-3 text-right">Valor</th><th className="px-5 py-3 text-right">Ações</th></tr></thead><tbody className="divide-y divide-surface-100">{items.map((item) => <tr key={item.id} className={item.status === 'baixado' ? 'bg-surface-50 opacity-75' : ''}><td className="px-5 py-4"><p className="font-extrabold text-surface-950">{item.nome}</p><p className="mt-1 font-mono text-xs text-surface-500">{item.codigo}</p></td><td className="px-5 py-4 text-surface-700">{item.categoria}</td><td className="px-5 py-4 text-surface-600">{item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : '—'}</td><td className="px-5 py-4"><p className="text-surface-700">{item.localizacao || 'Local não informado'}</p><p className="mt-1 text-xs text-surface-400">{item.responsavel?.nome_completo || 'Sem responsável'}</p></td><td className="px-5 py-4 text-surface-700">{PATRIMONY_CONDITION_LABELS[item.estado_conservacao]}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusClass(item.status)}`}>{PATRIMONY_STATUS_LABELS[item.status]}</span></td><td className="px-5 py-4 text-right font-bold text-surface-900">{item.valor_aquisicao === null ? '—' : currency.format(item.valor_aquisicao)}</td><td className="px-5 py-4"><div className="flex justify-end gap-1"><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-surface-100 hover:text-surface-950" aria-label={`Visualizar ${item.nome}`} onClick={() => navigate(`/dashboard/patrimonio/${item.id}`)}><Eye size={17} /></button>{hasPermission('patrimonio.editar') && <button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-primary-50 hover:text-primary-700" aria-label={`Editar ${item.nome}`} onClick={() => navigate(`/dashboard/patrimonio/${item.id}/editar`)}><Pencil size={17} /></button>}</div></td></tr>)}</tbody></table></div></Card>}
  </div>;
}

function Summary({ icon: Icon, label, value, tone = 'primary' }: { icon: typeof Archive; label: string; value: string; tone?: 'primary' | 'success' | 'warning' }) {
  const style = tone === 'success' ? 'bg-success-100 text-success-700' : tone === 'warning' ? 'bg-warning-100 text-warning-800' : 'bg-primary-100 text-primary-700';
  return <Card className="flex items-center gap-4 p-5"><div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style}`}><Icon size={21} /></div><div><p className="text-xs font-semibold text-surface-500">{label}</p><p className="mt-1 text-xl font-extrabold text-surface-950">{value}</p></div></Card>;
}
