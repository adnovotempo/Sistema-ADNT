import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Banknote, Check, CheckCircle2, Copy, Printer, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/hooks/useToast';
import {
  cancelOwnCardRequest, cardErrorText, cardMoney, getPrintedCardPortal, informCardPayment, requestPrintedCard,
  type CardPaymentMethod, type CardRequestStatus, type PrintedCardPortal,
} from '@/services/memberCardRequests';
import { magazinePixPayload } from '@/utils/magazinePix';

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const STEPS = ['Pedido', 'Pagamento', 'Impressão', 'Retirada'] as const;
// Quantas etapas já foram concluídas em cada situação do pedido.
const DONE_STEPS: Record<CardRequestStatus, number> = { aguardando_pagamento: 1, pago: 2, impresso: 3, entregue: 4, cancelado: 0 };

/** Portal do Membro: pedido do cartão de membro impresso, com pagamento por Pix ou em dinheiro. */
export function PrintedCardRequest() {
  const { showToast } = useToast();
  // undefined = carregando; null = indisponível (sem a atualização do banco ou falha ao carregar).
  const [data, setData] = useState<PrintedCardPortal | null | undefined>(undefined);
  const [asking, setAsking] = useState(false);
  const [method, setMethod] = useState<CardPaymentMethod>('pix');
  const [busy, setBusy] = useState(false);
  const [showPix, setShowPix] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    try { setData(await getPrintedCardPortal()); }
    catch { setData(null); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const hasPix = Boolean(data?.pix);

  const run = async (action: () => Promise<unknown>, done: string, fallback: string) => {
    setBusy(true);
    try { await action(); showToast(done, 'success'); setAsking(false); setCancelling(false); }
    catch (error) { showToast(cardErrorText(error, fallback), 'error'); }
    finally { setBusy(false); await load(); }
  };

  if (data === undefined) return <div className="h-28 animate-pulse rounded-2xl bg-surface-100" />;
  if (data === null) return null;

  const request = data.pedido;
  const open = request !== null && request.status !== 'entregue' && request.status !== 'cancelado';
  // Pedidos fechados e sem pedido em andamento: não há o que mostrar.
  if (!data.disponivel && !open) return null;

  const fee = data.valor_centavos;
  const price = fee > 0 ? cardMoney(fee) : '';

  return <Card className="p-5 sm:p-6">
    <div className="flex items-start gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><Printer size={21} /></span>
      <div className="min-w-0"><h2 className="font-extrabold text-surface-950">Cartão impresso</h2><p className="mt-1 text-sm leading-6 text-surface-600">{open ? `Pedido nº ${request.numero} · feito em ${dateTime.format(new Date(request.created_at))}` : fee > 0 ? `Peça a versão impressa do seu cartão de membro. Taxa de emissão: ${price}.` : 'Peça a versão impressa do seu cartão de membro. Não há taxa de emissão.'}</p></div>
    </div>

    {open ? <>
      <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Andamento do pedido">{STEPS.map((step, index) => { const done = index < DONE_STEPS[request.status]; const current = index === DONE_STEPS[request.status]; return <li key={step} aria-current={current ? 'step' : undefined} className="min-w-0 text-center">
        <span className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${done ? 'bg-primary-600 text-white' : current ? 'bg-primary-50 text-primary-700 ring-2 ring-primary-300' : 'bg-surface-100 text-surface-400'}`}>{done ? <Check size={15} /> : index + 1}</span>
        <span className={`mt-1.5 block truncate text-xs font-semibold ${done || current ? 'text-surface-900' : 'text-surface-400'}`}>{step}</span>
      </li>; })}</ol>

      {request.status === 'aguardando_pagamento' && <div className="mt-5 space-y-4">
        {request.informado_em
          ? <p className="rounded-xl bg-success-50 px-4 py-3 text-sm leading-6 text-success-800"><strong>Você informou o pagamento em {dateTime.format(new Date(request.informado_em))}.</strong> A secretaria vai conferir o Pix e confirmar. Você recebe um aviso quando o pagamento for confirmado.</p>
          : request.forma_pagamento === 'dinheiro'
            ? <p className="flex gap-3 rounded-xl bg-warning-50 px-4 py-3 text-sm leading-6 text-warning-900"><Banknote size={18} className="mt-1 shrink-0" /><span><strong>Pague {cardMoney(request.valor_centavos)} em dinheiro à secretaria.</strong> A impressão é liberada quando o secretário confirmar o pagamento pessoalmente.</span></p>
            : <p className="text-sm leading-6 text-surface-600">Pague <strong className="text-surface-900">{cardMoney(request.valor_centavos)}</strong> com o QR Code ou o código abaixo e toque em “Já paguei”. Se preferir, pague em dinheiro à secretaria.</p>}
        {data.pix && (request.forma_pagamento === 'pix' && !request.informado_em || showPix)
          ? <PixPayment portal={data} cents={request.valor_centavos} informed={Boolean(request.informado_em)} busy={busy} onPaid={() => void run(() => informCardPayment(request.id), 'Pagamento informado. Aguarde a confirmação da secretaria.', 'Não foi possível informar o pagamento.')} />
          : data.pix && <Button variant="outline" onClick={() => setShowPix(true)}><QrCode size={16} />{request.informado_em ? 'Ver o Pix novamente' : 'Prefiro pagar com Pix'}</Button>}
        <div><Button variant="ghost" size="sm" disabled={busy} onClick={() => setCancelling(true)}>Cancelar pedido</Button></div>
      </div>}
      {request.status === 'pago' && <p className="mt-5 flex gap-3 rounded-xl bg-success-50 px-4 py-3 text-sm leading-6 text-success-800"><CheckCircle2 size={18} className="mt-1 shrink-0" /><span><strong>{request.valor_centavos > 0 ? 'Pagamento confirmado.' : 'Pedido recebido.'}</strong> Seu cartão entra na próxima impressão da secretaria. Você recebe um aviso quando ele estiver pronto.</span></p>}
      {request.status === 'impresso' && <p className="mt-5 flex gap-3 rounded-xl bg-success-50 px-4 py-3 text-sm leading-6 text-success-800"><CheckCircle2 size={18} className="mt-1 shrink-0" /><span><strong>Seu cartão impresso está pronto.</strong> Retire com a secretaria.</span></p>}
      {data.instrucoes && <p className="mt-3 text-sm leading-6 text-surface-600">{data.instrucoes}</p>}
    </> : <>
      {request?.status === 'entregue' && request.entregue_em && <p className="mt-4 text-sm text-surface-600">Seu último cartão impresso foi entregue em {dateTime.format(new Date(request.entregue_em))}. Você pode pedir uma nova via.</p>}
      {request?.status === 'cancelado' && <p className="mt-4 text-sm text-surface-600">Seu último pedido foi cancelado. Você pode fazer um novo.</p>}
      {data.pode_pedir
        ? <Button className="mt-4" onClick={() => { setMethod(hasPix ? 'pix' : 'dinheiro'); setAsking(true); }}><Printer size={17} />Pedir cartão impresso</Button>
        : data.motivo && <p className="mt-4 rounded-xl bg-surface-100 px-4 py-3 text-sm leading-6 text-surface-700">{data.motivo}</p>}
    </>}

    <ConfirmDialog open={asking} tone="archive" icon={<Printer size={23} />} title="Pedir cartão impresso" confirmLabel="Confirmar pedido" loading={busy}
      description={fee > 0 ? `A emissão do cartão impresso tem uma taxa de ${price}, definida pela secretaria. Escolha como vai pagar.` : 'A secretaria não cobra taxa pela emissão. Confirme para entrar na próxima impressão.'}
      onCancel={() => setAsking(false)} onConfirm={() => void run(() => requestPrintedCard(fee > 0 ? method : null), fee > 0 && method === 'pix' ? 'Pedido feito. Pague pelo Pix para liberar a impressão.' : fee > 0 ? 'Pedido feito. Pague à secretaria para liberar a impressão.' : 'Pedido feito. Seu cartão entra na próxima impressão.', 'Não foi possível fazer o pedido.')}>
      {fee > 0 && <fieldset><legend className="sr-only">Como vai pagar?</legend><div className="grid gap-2">{([
        ...(hasPix ? [['pix', 'Pix', 'Pague agora pelo QR Code ou copia e cola e avise pelo Portal. A secretaria confere e confirma.'] as const] : []),
        ['dinheiro', 'Dinheiro', 'Pague pessoalmente à secretaria. A impressão é liberada quando o secretário confirmar o pagamento.'] as const,
      ]).map(([value, label, hint]) => <label key={value} className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm ${method === value ? 'border-primary-400 bg-primary-50/60' : 'border-surface-200'}`}><input type="radio" name="forma_pagamento_cartao" className="mt-0.5 accent-orange-600" checked={method === value} onChange={() => setMethod(value)} /><span><strong className="block text-surface-900">{label}</strong><span className="text-xs leading-5 text-surface-500">{hint}</span></span></label>)}</div></fieldset>}
    </ConfirmDialog>
    <ConfirmDialog open={cancelling} title="Cancelar o pedido?" confirmLabel="Cancelar pedido" loading={busy}
      description={request?.informado_em ? 'Você informou que já pagou por Pix. Se cancelar, combine a devolução com a secretaria. Você pode fazer um novo pedido depois.' : 'O pedido de cartão impresso será cancelado. Você pode fazer um novo pedido depois.'}
      onCancel={() => setCancelling(false)} onConfirm={() => { if (request) void run(() => cancelOwnCardRequest(request.id), 'Pedido cancelado.', 'Não foi possível cancelar o pedido.'); }} />
  </Card>;
}

function PixPayment({ portal, cents, informed, busy, onPaid }: { portal: PrintedCardPortal; cents: number; informed: boolean; busy: boolean; onPaid: () => void }) {
  const { showToast } = useToast();
  const [qr, setQr] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const pix = portal.pix;

  useEffect(() => {
    let active = true;
    setQr(''); setCode(''); setError('');
    if (!pix) return;
    try {
      const payload = magazinePixPayload(pix, cents);
      setCode(payload);
      void QRCode.toDataURL(payload, { errorCorrectionLevel: 'M', margin: 4, width: 320 })
        .then((url) => { if (active) setQr(url); })
        .catch(() => { if (active) setError('Não foi possível gerar o QR Code. Use o código copia e cola.'); });
    } catch { setError('O Pix da secretaria está com dados incompletos. Pague em dinheiro ou avise a secretaria.'); }
    return () => { active = false; };
  }, [pix, cents]);

  if (!pix) return null;
  const copy = () => void navigator.clipboard.writeText(code).then(() => showToast('Código Pix copiado.', 'success')).catch(() => showToast('Não foi possível copiar. Selecione o código e copie.', 'error'));

  return <div className="rounded-2xl border border-surface-200 p-4">
    {error && !code ? <p role="alert" className="text-sm text-error-700">{error}</p> : <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
      <div className="flex h-44 w-44 shrink-0 items-center justify-center rounded-xl border border-surface-200 bg-white">{qr ? <img src={qr} alt={`QR Code Pix de ${cardMoney(cents)}`} className="h-full w-full rounded-xl" /> : <span className="px-3 text-center text-xs text-surface-500">{error || 'Gerando QR Code...'}</span>}</div>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-display text-2xl font-bold text-surface-950">{cardMoney(cents)}</p>
        <dl className="mt-2 space-y-1 text-surface-600"><div><dt className="inline font-semibold text-surface-800">Beneficiário: </dt><dd className="inline">{pix.beneficiario}</dd></div>{pix.banco && <div><dt className="inline font-semibold text-surface-800">Banco: </dt><dd className="inline">{pix.banco}</dd></div>}</dl>
        <label htmlFor="cartao_pix_codigo" className="mt-3 block text-xs font-bold uppercase tracking-wide text-surface-500">Pix copia e cola</label>
        <textarea id="cartao_pix_codigo" readOnly rows={3} value={code} onFocus={(event) => event.currentTarget.select()} className="mt-1 w-full resize-none break-all rounded-xl border border-surface-200 bg-surface-50 p-2.5 font-mono text-xs text-surface-700 outline-none focus-visible:ring-2 focus-visible:ring-primary-500" />
        <div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={!code} onClick={copy}><Copy size={15} />Copiar código</Button>{!informed && <Button size="sm" loading={busy} disabled={!code} onClick={onPaid}><Check size={15} />Já paguei</Button>}</div>
      </div>
    </div>}
    <p className="mt-3 text-xs leading-5 text-surface-500">Confira o nome do beneficiário no aplicativo do banco antes de pagar. Depois de pagar, toque em “Já paguei” para a secretaria conferir.</p>
  </div>;
}
