import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, CreditCard, Search } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/hooks/useToast';
import { cardErrorText, getCardControl, CARD_SITUATION_LABELS, type CardControl, type CardControlRow, type CardSituation } from '@/services/memberCardRequests';
import { issueMemberCard } from '@/services/membership';
import { cardCode } from '@/utils/memberCardPdf';

const PAGE_SIZE = 20;
const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });
const formatDate = (value: string | null) => value ? date.format(new Date(`${value}T00:00:00Z`)) : null;
const REQUEST_NOTE: Record<NonNullable<CardControlRow['pedido_status']>, string> = {
  aguardando_pagamento: 'Pediu o impresso · aguardando pagamento', pago: 'Pediu o impresso · pago, a imprimir', impresso: 'Impresso · a entregar',
};
const TONE: Record<CardSituation, 'success' | 'error' | 'neutral'> = { valido: 'success', vencido: 'error', sem_cartao: 'neutral' };

/** Controle: membros batizados com cartão válido, vencido ou sem cartão. */
export function CardControlPanel({ congregacaoId, canManage }: { congregacaoId: string; canManage: boolean }) {
  const { showToast } = useToast();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [situation, setSituation] = useState<CardSituation | ''>('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<CardControl | null>(null);
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => { setSearch(query.trim()); setPage(0); }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  useEffect(() => { setPage(0); setData(null); }, [congregacaoId]);

  const load = useCallback(async () => {
    setFailure('');
    try { setData(await getCardControl(congregacaoId, search, situation, page, PAGE_SIZE)); }
    catch (error) { setData(null); setFailure(cardErrorText(error, 'Não foi possível carregar o controle de cartões.')); }
  }, [congregacaoId, search, situation, page]);
  useEffect(() => { void load(); }, [load]);

  const issue = async (row: CardControlRow) => {
    setBusy(row.pessoa_id);
    try {
      await issueMemberCard(row.pessoa_id);
      showToast(row.situacao === 'vencido' ? 'Cartão renovado por dois anos.' : 'Cartão emitido com validade de dois anos.', 'success');
      await load();
    } catch (error) { showToast(cardErrorText(error, 'Não foi possível emitir o cartão.'), 'error'); }
    finally { setBusy(null); }
  };

  const pick = (value: CardSituation | '') => { setSituation(value); setPage(0); };
  const summary = data?.resumo;
  const tiles: { id: CardSituation | ''; label: string; value: number | undefined; style: string }[] = [
    { id: '', label: 'Membros batizados', value: summary?.batizados, style: 'text-surface-950' },
    { id: 'valido', label: 'Com cartão válido', value: summary?.valido, style: 'text-success-700' },
    { id: 'vencido', label: 'Com cartão vencido', value: summary?.vencido, style: 'text-error-700' },
    { id: 'sem_cartao', label: 'Sem cartão', value: summary?.sem_cartao, style: 'text-primary-700' },
  ];
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  return <section className="mt-6">
    <p className="max-w-2xl text-sm leading-6 text-surface-600">Somente membros batizados podem ter cartão de membro. Toque em um número para filtrar a lista.</p>
    <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{tiles.map((tile) => <button key={tile.id || 'todos'} type="button" aria-pressed={situation === tile.id} onClick={() => pick(tile.id)} className={`rounded-2xl border bg-white p-4 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-primary-500 ${situation === tile.id ? 'border-primary-400 ring-2 ring-primary-100' : 'border-black/[0.06] shadow-card hover:border-surface-300'}`}>
      <span className="block text-xs font-bold uppercase tracking-wide text-surface-500">{tile.label}</span>
      <span className={`mt-1 block font-display text-3xl font-bold tabular-nums ${tile.style}`}>{tile.value ?? '—'}</span>
    </button>)}</div>

    <div className="mt-5 max-w-md"><Input icon={Search} name="controle_busca" placeholder="Buscar membro pelo nome" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Buscar membro pelo nome" /></div>

    {failure ? <Card className="mt-5 p-5"><p role="alert" className="text-sm text-surface-700">{failure}</p><Button className="mt-3" variant="outline" onClick={() => void load()}>Tentar novamente</Button></Card>
      : data === null ? <div className="mt-5 space-y-2">{[0, 1, 2, 3].map((index) => <div key={index} className="h-16 animate-pulse rounded-2xl bg-surface-100" />)}</div>
        : !data.itens.length ? <div className="mt-5"><EmptyState icon={CreditCard} title={search || situation ? 'Nenhum membro encontrado' : 'Nenhum membro batizado'} description={search || situation ? 'Mude a busca ou o filtro para ver outros membros.' : 'Marque o batismo nas águas no cadastro da pessoa para que ela apareça aqui.'} /></div>
          : <Card className="mt-5 divide-y divide-surface-100 overflow-hidden">{data.itens.map((row) => <div key={row.pessoa_id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="truncate font-bold text-surface-950">{row.nome_completo}</p>
              <p className="mt-0.5 text-xs text-surface-500">{formatDate(row.data_batismo) ? `Batizado(a) em ${formatDate(row.data_batismo)}` : 'Data do batismo não informada'}{row.numero !== null && row.valido_ate ? ` · ${cardCode(row.numero)} · ${row.situacao === 'vencido' ? 'venceu em' : 'válido até'} ${formatDate(row.valido_ate)}` : ''}</p>
              {row.pedido_status && <p className="mt-1 text-xs font-semibold text-primary-700">{REQUEST_NOTE[row.pedido_status]}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <Badge tone={TONE[row.situacao]}>{CARD_SITUATION_LABELS[row.situacao]}</Badge>
              {canManage && row.situacao !== 'valido' && <Button size="sm" variant={row.situacao === 'vencido' ? 'outline' : 'primary'} loading={busy === row.pessoa_id} onClick={() => void issue(row)}><CreditCard size={15} />{row.situacao === 'vencido' ? 'Renovar' : 'Emitir cartão'}</Button>}
            </div>
          </div>)}</Card>}

    {data && data.total > PAGE_SIZE && <div className="mt-5 flex items-center justify-center gap-2"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={16} />Anterior</Button><span className="px-2 text-xs font-semibold text-surface-600">Página {page + 1} de {pages} · {data.total} membro(s)</span><Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage((current) => current + 1)}>Próxima<ChevronRight size={16} /></Button></div>}
  </section>;
}
