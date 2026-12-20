import { useCallback, useEffect, useState } from 'react';
import { Banknote, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, PackageCheck, Printer, QrCode, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/hooks/useToast';
import {
  cardErrorText, cardMoney, listCardRequests, listPaidCardRequests, updateCardRequest,
  CARD_PAYMENT_LABELS, CARD_REQUEST_STATUS_LABELS,
  type CardRequest, type CardRequestAction, type CardRequestFilter, type CardRequestStatus,
} from '@/services/memberCardRequests';
import { issueMemberCard, listValidCardsOfPeople } from '@/services/membership';
import type { MemberCard } from '@/types/membership';
import { downloadCardsA4 } from '@/utils/memberCardPdf';

const PAGE_SIZE = 20;
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const STATUS_STYLE: Record<CardRequestStatus, string> = {
  aguardando_pagamento: 'bg-warning-50 text-warning-800', pago: 'bg-success-100 text-success-800', impresso: 'bg-primary-50 text-primary-700',
  entregue: 'bg-surface-100 text-surface-700', cancelado: 'bg-error-50 text-error-700',
};
const DONE: Record<CardRequestAction, string> = { pago: 'Pagamento confirmado.', impresso: 'Pedido marcado como impresso.', entregue: 'Cartão entregue.', cancelar: 'Pedido cancelado.', reabrir: 'Pedido reaberto.' };

/** Pedidos de cartão impresso feitos pelo Portal: pagamento, impressão e entrega. */
export function CardRequestsPanel({ congregacaoId, canManage, paidCount, onChanged }: { congregacaoId: string; canManage: boolean; paidCount: number; onChanged: () => void }) {
  const { showToast } = useToast();
  const [filter, setFilter] = useState<CardRequestFilter>('andamento');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ items: CardRequest[]; total: number } | null>(null);
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<{ request: CardRequest; action: 'pago' | 'cancelar' } | null>(null);
  const [printAsk, setPrintAsk] = useState(false);
  const [printing, setPrinting] = useState(false);
  // Pedidos que entraram no último PDF: falta só marcá-los como impressos.
  const [printed, setPrinted] = useState<CardRequest[]>([]);
  const [marking, setMarking] = useState(false);

  const load = useCallback(async () => {
    setFailure('');
    try { setData(await listCardRequests(congregacaoId, filter, page, PAGE_SIZE)); }
    catch (error) { setData(null); setFailure(cardErrorText(error, 'Não foi possível carregar os pedidos.')); }
  }, [congregacaoId, filter, page]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(0); }, [congregacaoId, filter]);
  useEffect(() => { setPrinted([]); }, [congregacaoId]);

  const act = async (request: CardRequest, action: CardRequestAction) => {
    setBusy(request.id);
    try { await updateCardRequest(request.id, action); showToast(DONE[action], 'success'); setConfirming(null); await load(); onChanged(); }
    catch (error) { showToast(cardErrorText(error, 'Não foi possível atualizar o pedido.'), 'error'); }
    finally { setBusy(null); }
  };

  // Impressão da semana: emite o cartão de quem ainda não tem um válido e gera o PDF A4 de todos os pagos.
  const printPaid = async () => {
    setPrinting(true);
    try {
      const paid = await listPaidCardRequests(congregacaoId);
      if (!paid.length) { showToast('Não há pedidos pagos para imprimir.', 'error'); return; }
      const people = [...new Set(paid.map((request) => request.pessoa_id))];
      const valid = new Set((await listValidCardsOfPeople(people)).map((card) => card.pessoa_id));
      const failed: string[] = [];
      for (const request of paid) {
        if (valid.has(request.pessoa_id)) continue;
        try { await issueMemberCard(request.pessoa_id); valid.add(request.pessoa_id); }
        catch { failed.push(request.pessoa?.nome_completo ?? `pedido nº ${request.numero}`); }
      }
      const cardOf = new Map<string, MemberCard>((await listValidCardsOfPeople(people)).map((card) => [card.pessoa_id, card]));
      const ready = paid.filter((request) => cardOf.has(request.pessoa_id));
      if (!ready.length) { showToast('Não foi possível emitir os cartões destes pedidos. Confira o cadastro dos membros.', 'error'); return; }
      await downloadCardsA4(ready.flatMap((request) => cardOf.get(request.pessoa_id) ?? []), 'cartoes-pedidos-A4-frente-verso.pdf');
      setPrinted(ready);
      showToast(failed.length ? `PDF gerado com ${ready.length} cartão(ões). Não foi possível emitir para: ${failed.join(', ')}.` : `PDF gerado com ${ready.length} cartão(ões).`, failed.length ? 'error' : 'success');
    } catch (error) { showToast(cardErrorText(error, 'Não foi possível gerar o PDF. Confira o acesso às fotos e tente novamente.'), 'error'); }
    finally { setPrinting(false); setPrintAsk(false); await load(); onChanged(); }
  };

  const markPrinted = async () => {
    setMarking(true);
    let done = 0;
    for (const request of printed) {
      try { await updateCardRequest(request.id, 'impresso'); done += 1; } catch { /* segue para o próximo; o total informa o que faltou */ }
    }
    showToast(done === printed.length ? `${done} pedido(s) marcado(s) como impresso(s).` : `${done} de ${printed.length} pedidos foram marcados. Confira os demais na lista.`, done === printed.length ? 'success' : 'error');
    setPrinted([]); setMarking(false); await load(); onChanged();
  };

  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  return <section className="mt-6">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="w-full sm:w-72"><Select label="Mostrar" name="cartao_pedidos_status" value={filter} onChange={(event) => setFilter(event.target.value as CardRequestFilter)}><option value="andamento">Em andamento</option><option value="aguardando_pagamento">Aguardando pagamento</option><option value="pago">Pagos (a imprimir)</option><option value="impresso">Impressos (a entregar)</option><option value="entregue">Entregues</option><option value="cancelado">Cancelados</option><option value="">Todos</option></Select></div>
      {canManage && <Button disabled={!paidCount} loading={printing} onClick={() => setPrintAsk(true)}><Printer size={16} />Imprimir pedidos pagos{paidCount ? ` (${paidCount})` : ''}</Button>}
    </div>
    <p className="mt-3 max-w-3xl text-sm leading-6 text-surface-600">O membro pede pelo Portal e paga por Pix ou em dinheiro. Confirme o pagamento para liberar a impressão; depois de imprimir, marque como impresso e, na retirada, como entregue.</p>

    {printed.length > 0 && <Card className="mt-4 flex flex-col gap-3 border-primary-200 bg-primary-50/60 p-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-surface-800"><strong>PDF gerado com {printed.length} cartão(ões).</strong> Depois de imprimir, marque os pedidos como impressos para avisar os membros.</p><div className="flex shrink-0 gap-2"><Button size="sm" variant="ghost" disabled={marking} onClick={() => setPrinted([])}>Agora não</Button><Button size="sm" loading={marking} onClick={() => void markPrinted()}><CheckCircle2 size={15} />Marcar {printed.length} como impresso(s)</Button></div></Card>}

    {failure ? <Card className="mt-5 p-5"><p role="alert" className="text-sm text-surface-700">{failure}</p><Button className="mt-3" variant="outline" onClick={() => void load()}>Tentar novamente</Button></Card>
      : data === null ? <div className="mt-5 space-y-3">{[0, 1, 2].map((index) => <div key={index} className="h-28 animate-pulse rounded-2xl bg-surface-100" />)}</div>
        : !data.items.length ? <div className="mt-5"><EmptyState icon={ClipboardList} title="Nenhum pedido" description="Os pedidos de cartão impresso feitos pelo Portal do Membro aparecem aqui." /></div>
          : <ol className="mt-5 space-y-3">{data.items.map((request) => <li key={request.id}><Card className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-surface-400">Pedido nº {request.numero}</p>
                <p className="mt-1 font-display text-lg font-bold text-surface-950">{request.pessoa?.nome_completo ?? 'Membro'}</p>
                <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-surface-600">{request.pessoa?.whatsapp || request.pessoa?.telefone || 'Sem telefone'} · {dateTime.format(new Date(request.created_at))} · <span className="inline-flex items-center gap-1 font-semibold text-surface-800">{request.forma_pagamento === 'pix' ? <QrCode size={14} /> : <Banknote size={14} />}{CARD_PAYMENT_LABELS[request.forma_pagamento]}</span></p>
              </div>
              <div className="text-right"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLE[request.status]}`}>{CARD_REQUEST_STATUS_LABELS[request.status]}</span><p className="mt-2 font-display text-lg font-bold text-surface-950">{request.valor_centavos ? cardMoney(request.valor_centavos) : 'Sem taxa'}</p></div>
            </div>
            {request.status === 'aguardando_pagamento' && (request.informado_em
              ? <p className="mt-3 rounded-xl bg-warning-50 px-3 py-2 text-sm font-semibold text-warning-900">O membro informou o Pix em {dateTime.format(new Date(request.informado_em))}. Confira na conta antes de confirmar.</p>
              : <p className="mt-3 text-sm text-surface-600">{request.forma_pagamento === 'dinheiro' ? 'Pagamento em dinheiro: confirme quando receber pessoalmente.' : 'Aguardando o membro fazer o Pix.'}</p>)}
            {request.status !== 'aguardando_pagamento' && request.status !== 'cancelado' && <p className="mt-3 text-xs text-surface-500">{[request.pago_em && `Pago em ${dateTime.format(new Date(request.pago_em))}`, request.impresso_em && `impresso em ${dateTime.format(new Date(request.impresso_em))}`, request.entregue_em && `entregue em ${dateTime.format(new Date(request.entregue_em))}`].filter(Boolean).join(' · ')}</p>}
            {canManage && request.status !== 'entregue' && <div className="mt-3 flex flex-wrap justify-end gap-2">
              {request.status === 'aguardando_pagamento' && <Button size="sm" loading={busy === request.id} onClick={() => setConfirming({ request, action: 'pago' })}><Wallet size={15} />Confirmar pagamento</Button>}
              {request.status === 'pago' && <Button size="sm" variant="outline" loading={busy === request.id} onClick={() => void act(request, 'impresso')}><Printer size={15} />Marcar como impresso</Button>}
              {request.status === 'impresso' && <Button size="sm" loading={busy === request.id} onClick={() => void act(request, 'entregue')}><PackageCheck size={15} />Entregar</Button>}
              {request.status !== 'cancelado' && <Button size="sm" variant="ghost" onClick={() => setConfirming({ request, action: 'cancelar' })}>Cancelar</Button>}
              {request.status === 'cancelado' && <Button size="sm" variant="outline" loading={busy === request.id} onClick={() => void act(request, 'reabrir')}>Reabrir</Button>}
            </div>}
          </Card></li>)}</ol>}

    {data && data.total > PAGE_SIZE && <div className="mt-5 flex items-center justify-center gap-2"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={16} />Anterior</Button><span className="px-2 text-xs font-semibold text-surface-600">Página {page + 1} de {pages}</span><Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage((current) => current + 1)}>Próxima<ChevronRight size={16} /></Button></div>}

    <ConfirmDialog open={confirming?.action === 'pago'} tone="archive" icon={<Wallet size={23} />} title="Confirmar pagamento?" confirmLabel="Confirmar pagamento" loading={Boolean(busy)}
      description={confirming ? `Confirme somente depois de receber ${cardMoney(confirming.request.valor_centavos)} de ${confirming.request.pessoa?.nome_completo ?? 'membro'}${confirming.request.informado_em ? ' (confira o Pix na conta)' : confirming.request.forma_pagamento === 'dinheiro' ? ' em dinheiro' : ''}. O pedido entra na fila de impressão e o membro é avisado.` : ''}
      onCancel={() => setConfirming(null)} onConfirm={() => { if (confirming) void act(confirming.request, 'pago'); }} />
    <ConfirmDialog open={confirming?.action === 'cancelar'} title="Cancelar pedido?" confirmLabel="Cancelar pedido" loading={Boolean(busy)}
      description={confirming ? `O pedido nº ${confirming.request.numero} de ${confirming.request.pessoa?.nome_completo ?? 'membro'} será cancelado e o membro será avisado. Ele pode ser reaberto depois.${confirming.request.pago_em ? ' Este pedido já foi pago: combine a devolução com o membro.' : ''}` : ''}
      onCancel={() => setConfirming(null)} onConfirm={() => { if (confirming) void act(confirming.request, 'cancelar'); }} />
    <ConfirmDialog open={printAsk} tone="archive" icon={<Printer size={23} />} title="Imprimir pedidos pagos?" confirmLabel="Gerar PDF A4" loading={printing}
      description={`Será gerado um PDF em folhas A4, frente e verso, com os cartões de ${paidCount} pedido(s) com pagamento confirmado. Quem ainda não tem cartão válido terá o cartão emitido agora, com validade de dois anos.`}
      onCancel={() => setPrintAsk(false)} onConfirm={() => void printPaid()} />
  </section>;
}
