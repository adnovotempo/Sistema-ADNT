import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BookOpen, Check, Copy, Minus, PackageCheck, Plus, QrCode, RefreshCw, ShoppingBag, ShoppingCart, Trash2 } from 'lucide-react';
import { MagazineBill } from '@/components/ebd/MagazineBill';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/hooks/useToast';
import {
  cancelMyStoreOrder, createStoreOrder, createStorePix, listMyStoreOrders, listStoreItems, storeMoney, storePhotoUrl,
  STORE_CATEGORY_LABELS, STORE_STATUS_LABELS, type StoreItem, type StoreOrder, type StorePaymentMethod,
} from '@/services/loja';
import { informMagazinePayment, loadMyFamily, loadPortalMagazines, recommendedMagazines, saveMagazineOrder, type FamilyMember, type PortalMagazines } from '@/services/ebdPortal';
import { syncPixContribution } from '@/services/memberPortal';
import type { PixChargeResult } from '@/types/member';

type Section = 'revistas' | 'itens' | 'pedidos';
const dateFormatter = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const errorText = (error: unknown, fallback: string) => error instanceof Error && error.message ? error.message : (error as { message?: string } | null)?.message || fallback;

/** Loja do Portal: revistas da EBD (período do superintendente) e itens da igreja. */
export function MemberStoreSection({ personId, congregationId }: { personId: string; congregationId: string }) {
  const [section, setSection] = useState<Section>('revistas');
  const [family, setFamily] = useState<FamilyMember[]>([]);
  const [ordersVersion, setOrdersVersion] = useState(0);
  useEffect(() => { void loadMyFamily().then(setFamily).catch(() => setFamily([])); }, [personId]);

  return <div>
    <h1 className="text-2xl font-extrabold">Loja</h1>
    <p className="mt-2 text-sm text-surface-500">Revistas da EBD, Bíblias, Harpas e outros itens, para você e sua família.</p>
    <SegmentedTabs className="mt-5" label="Seções da Loja" value={section} onChange={setSection} items={[{ id: 'revistas', label: 'Revistas da EBD', icon: <BookOpen size={16} /> }, { id: 'itens', label: 'Bíblias e mais', icon: <ShoppingBag size={16} /> }, { id: 'pedidos', label: 'Meus pedidos', icon: <PackageCheck size={16} /> }] as const} />
    <div className="mt-5">
      {section === 'revistas' && <MagazinesPanel />}
      {section === 'itens' && <CatalogPanel congregationId={congregationId} family={family} onOrdered={() => { setOrdersVersion((value) => value + 1); setSection('pedidos'); }} />}
      {section === 'pedidos' && <OrdersPanel personId={personId} version={ordersVersion} />}
    </div>
  </div>;
}

// ---------------- Revistas da EBD ----------------

function MagazinesPanel() {
  const { showToast } = useToast();
  const [data, setData] = useState<PortalMagazines | null>(null);
  const [failed, setFailed] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [informing, setInforming] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const result = await loadPortalMagazines();
      setData(result);
      const next: Record<string, number> = {};
      for (const order of result.pedidos ?? []) next[`${order.pessoa_id}:${order.tipo_id}`] = order.quantidade;
      // Sem pedido ainda: já deixa marcada a revista da classe de cada pessoa.
      if (result.periodo?.aberto && !(result.pedidos ?? []).length) {
        for (const person of result.familia ?? []) for (const type of recommendedMagazines(person, result.tipos ?? [])) next[`${person.id}:${type.id}`] = 1;
      }
      setQuantities(next);
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  // Material da secretaria (sem classe) não é pedido pelo Portal.
  const types = useMemo(() => (data?.tipos ?? []).filter((type) => type.turmas.length > 0), [data]);
  const orders = useMemo(() => data?.pedidos ?? [], [data]);
  const total = useMemo(() => Object.entries(quantities).reduce((sum, [key, quantity]) => sum + quantity * (types.find((type) => type.id === key.split(':')[1])?.preco_centavos ?? 0), 0), [quantities, types]);
  const savedTotal = orders.reduce((sum, order) => sum + order.quantidade * order.preco_centavos, 0);
  const dirty = useMemo(() => {
    const saved = Object.fromEntries(orders.map((order) => [`${order.pessoa_id}:${order.tipo_id}`, order.quantidade]));
    const keys = new Set([...Object.keys(saved), ...Object.keys(quantities).filter((key) => quantities[key] > 0)]);
    return [...keys].some((key) => (saved[key] ?? 0) !== (quantities[key] ?? 0));
  }, [orders, quantities]);

  if (failed) return <Card className="p-5"><p role="alert" className="text-sm text-error-700">Não foi possível carregar as revistas.</p><Button className="mt-3" variant="outline" onClick={() => void load()}>Tentar novamente</Button></Card>;
  if (!data) return <div className="h-48 animate-pulse rounded-2xl bg-surface-100" />;
  if (!data.periodo) return <Empty icon={<BookOpen size={28} />} title="Pedidos de revistas fechados" text="O superintendente da EBD abre os pedidos no fim de cada trimestre. Você recebe um aviso quando abrir." />;

  const period = data.periodo;
  const open = period.aberto;
  const setQuantity = (key: string, value: number, min = 0) => setQuantities((current) => ({ ...current, [key]: Math.max(min, Math.min(20, value)) }));
  const save = async () => {
    setSaving(true);
    try {
      await saveMagazineOrder(period.id, Object.entries(quantities).filter(([, quantity]) => quantity > 0).map(([key, quantidade]) => { const [pessoa_id, tipo_id] = key.split(':'); return { pessoa_id, tipo_id, quantidade }; }));
      showToast('Pedido de revistas salvo.', 'success');
      await load();
    } catch (error) { showToast(errorText(error, 'Não foi possível salvar o pedido.'), 'error'); }
    finally { setSaving(false); }
  };
  const inform = async () => {
    setInforming(true);
    try { await informMagazinePayment(period.id); showToast('Avisamos o superintendente. A entrega segue a ordem de pagamento.', 'success'); await load(); }
    catch (error) { showToast(errorText(error, 'Não foi possível informar o pagamento.'), 'error'); }
    finally { setInforming(false); }
  };

  return <div className="space-y-5">
    <Card className={`p-4 sm:p-5 ${open ? 'border-primary-200 bg-primary-50/50' : ''}`}>
      <p className="text-xs font-bold uppercase tracking-wide text-primary-700">{period.trimestre}º trimestre de {period.ano}</p>
      <p className="mt-1 font-display text-lg font-bold text-surface-950">{open ? `Pedidos abertos até ${period.pedidos_fim ? dateFormatter.format(new Date(`${period.pedidos_fim}T00:00:00Z`)) : '—'}` : 'Pedidos encerrados'}</p>
      <p className="mt-1 text-sm text-surface-600">{open ? 'Já marcamos a revista da classe de cada pessoa da família. Ajuste as quantidades ou acrescente outras e salve. O pagamento é pelo Pix do superintendente; quem paga primeiro recebe primeiro.' : 'Veja abaixo o que foi pedido e o valor a pagar.'}</p>
    </Card>

    {(data.familia ?? []).map((person) => {
      const recommended = recommendedMagazines(person, types);
      const chosen = types.filter((type) => (quantities[`${person.id}:${type.id}`] ?? 0) > 0 || recommended.includes(type));
      const others = types.filter((type) => !chosen.includes(type));
      return <Card key={person.id} className="p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-display font-bold text-surface-950">{person.nome}{person.eu ? ' (você)' : ''}</h3><p className="text-xs text-surface-500">{person.classes.length ? person.classes.map((entry) => `${entry.turma_nome}${entry.publico === 'professor' ? ' (professor)' : ''}`).join(' · ') : 'Sem classe na EBD'}</p></div>
        {!chosen.length && <p className="mt-3 text-sm text-surface-500">Nenhuma revista marcada.</p>}
        <ul className="mt-3 space-y-2">{chosen.map((type) => {
          const key = `${person.id}:${type.id}`;
          const order = orders.find((entry) => entry.pessoa_id === person.id && entry.tipo_id === type.id);
          const locked = order?.origem === 'secretaria';
          const quantity = quantities[key] ?? 0;
          return <li key={type.id} className="flex items-center gap-3 rounded-xl border border-surface-100 p-3">
            <div className="min-w-0 flex-1"><p className="font-semibold text-surface-900">{type.nome}</p><p className="text-xs text-surface-500">{type.categoria === 'livro_apoio' ? 'Livro de apoio · ' : ''}{storeMoney(type.preco_centavos)}{recommended.includes(type) ? ' · recomendada para a classe' : ''}{locked ? ' · lançada pela secretaria' : ''}</p></div>
            {open ? <Stepper value={quantity} min={locked ? order.quantidade : 0} onChange={(value) => setQuantity(key, value, locked ? order.quantidade : 0)} label={type.nome} /> : <span className="text-sm font-bold text-surface-800">{quantity}×</span>}
          </li>;
        })}</ul>
        {open && others.length > 0 && <div className="mt-3 flex flex-wrap items-end gap-2"><div className="min-w-[12rem] flex-1"><Select label="Pedir outra revista ou livro" name={`extra-${person.id}`} value={extra[person.id] ?? ''} onChange={(event) => setExtra((current) => ({ ...current, [person.id]: event.target.value }))}><option value="">Escolha</option>{others.map((type) => <option key={type.id} value={type.id}>{type.nome} · {storeMoney(type.preco_centavos)}</option>)}</Select></div><Button variant="outline" disabled={!extra[person.id]} onClick={() => { setQuantity(`${person.id}:${extra[person.id]}`, 1); setExtra((current) => ({ ...current, [person.id]: '' })); }}><Plus size={16} />Incluir</Button></div>}
      </Card>;
    })}

    {open && <div className="sticky bottom-24 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-surface-200 bg-white/95 p-4 shadow-elevated backdrop-blur md:bottom-4">
      <p className="text-sm text-surface-600">Total <strong className="font-display text-lg text-surface-950">{storeMoney(total)}</strong></p>
      <Button onClick={() => void save()} loading={saving} disabled={!dirty}><Check size={16} />{orders.length ? 'Salvar alterações' : 'Fazer pedido'}</Button>
    </div>}

    {orders.length > 0 && !dirty && <Card className="p-4 sm:p-5">
      <h3 className="font-display font-bold text-surface-950">Pagamento</h3>
      <p className="mt-1 text-sm text-surface-600">{(data.pago_centavos ?? 0) >= savedTotal ? 'Pagamento confirmado pelo superintendente. Obrigado!' : data.informado_em ? `Você informou o pagamento em ${dateTime.format(new Date(data.informado_em))}. O superintendente vai conferir.` : 'Pague pelo Pix abaixo e toque em "Já paguei".'}</p>
      <div className="mt-4"><MagazineBill family={data.familia_nome ?? 'Família'} congregation={data.congregacao ?? ''} period={`${period.trimestre}º trimestre de ${period.ano}`} rows={orders.map((order) => ({ id: order.id, name: data.familia?.find((person) => person.id === order.pessoa_id)?.nome ?? '', className: order.turma_nome, type: types.find((type) => type.id === order.tipo_id)?.nome ?? '', quantity: order.quantidade, cents: order.preco_centavos }))} paid={data.pago_centavos ?? 0} pix={data.pix ?? null} onError={(message) => showToast(message, 'error')} /></div>
      {(data.pago_centavos ?? 0) < savedTotal && !data.informado_em && <Button className="mt-4" variant="outline" loading={informing} onClick={() => void inform()}><Check size={16} />Já paguei</Button>}
    </Card>}
  </div>;
}

// ---------------- Catálogo e carrinho ----------------

interface CartLine { key: string; item: StoreItem; para: string; quantidade: number }

function CatalogPanel({ congregationId, family, onOrdered }: { congregationId: string; family: FamilyMember[]; onOrdered: () => void }) {
  const { showToast } = useToast();
  const [items, setItems] = useState<StoreItem[] | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [method, setMethod] = useState<StorePaymentMethod>('pix');
  const [notes, setNotes] = useState('');
  const [sending, setSending] = useState(false);
  const me = family.find((person) => person.eu)?.id ?? '';

  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    void listStoreItems(congregationId, true).then((result) => { if (active) setItems(result); }).catch(() => { if (active) setItems((current) => current ?? []); });
    return () => { active = false; };
  }, [congregationId, reload]);

  // Com estoque controlado, o carrinho não passa da quantidade disponível.
  const stockOf = (itemId: string) => items?.find((entry) => entry.id === itemId)?.estoque ?? null;
  const inCart = (itemId: string, exceptKey?: string) => cart.reduce((sum, line) => line.item.id === itemId && line.key !== exceptKey ? sum + line.quantidade : sum, 0);
  const left = (itemId: string) => { const stock = stockOf(itemId); return stock === null ? Infinity : Math.max(0, stock - inCart(itemId)); };
  const add = (item: StoreItem) => {
    if (left(item.id) < 1) return;
    setCart((current) => {
      const existing = current.find((line) => line.item.id === item.id && line.para === me);
      if (existing) return current.map((line) => line === existing ? { ...line, quantidade: Math.min(50, line.quantidade + 1) } : line);
      return [...current, { key: crypto.randomUUID(), item, para: me, quantidade: 1 }];
    });
  };
  const update = (key: string, patch: Partial<CartLine>) => setCart((current) => current.map((line) => line.key === key ? { ...line, ...patch } : line));
  const total = cart.reduce((sum, line) => sum + line.quantidade * line.item.preco_centavos, 0);
  const submit = async () => {
    setSending(true);
    try {
      await createStoreOrder(cart.map((line) => ({ item_id: line.item.id, quantidade: line.quantidade, para_pessoa_id: line.para || null })), total === 0 ? 'na_igreja' : method, notes);
      setCart([]); setNotes('');
      showToast(method === 'pix' && total > 0 ? 'Pedido feito. Gere o Pix em "Meus pedidos".' : 'Pedido feito. Pague na igreja ao retirar.', 'success');
      onOrdered();
    } catch (error) { showToast(errorText(error, 'Não foi possível fazer o pedido.'), 'error'); }
    finally { setSending(false); setReload((value) => value + 1); }
  };

  if (items === null) return <div className="h-48 animate-pulse rounded-2xl bg-surface-100" />;
  if (!items.length) return <Empty icon={<ShoppingBag size={28} />} title="Nenhum item disponível" text="A secretaria ainda não cadastrou itens na Loja." />;

  return <div className="grid gap-5 lg:grid-cols-[1fr_22rem] lg:items-start">
    <ul className="grid gap-3 sm:grid-cols-2">{items.map((item) => { const url = storePhotoUrl(item.foto_path); const soldOut = item.estoque === 0; const available = left(item.id); return <li key={item.id}><Card className={`flex h-full flex-col overflow-hidden ${soldOut ? 'opacity-70' : ''}`}>
      <div className="flex aspect-[4/3] items-center justify-center bg-surface-100 text-surface-400">{url ? <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" /> : <ShoppingBag size={32} />}</div>
      <div className="flex flex-1 flex-col p-4"><p className="text-xs font-bold uppercase tracking-wide text-primary-600">{STORE_CATEGORY_LABELS[item.categoria]}</p><p className="mt-1 font-bold text-surface-950">{item.nome}</p>{item.descricao && <p className="mt-1 line-clamp-3 text-sm text-surface-600">{item.descricao}</p>}
        <div className="mt-auto flex items-center justify-between gap-2 pt-3"><span><span className="block font-display text-lg font-bold text-surface-950">{storeMoney(item.preco_centavos)}</span>{item.estoque !== null && (soldOut ? <span className="text-xs font-bold text-error-700">Esgotado</span> : item.estoque <= 5 && <span className="text-xs font-semibold text-warning-800">{item.estoque === 1 ? 'Resta 1 unidade' : `Restam ${item.estoque} unidades`}</span>)}</span><Button size="sm" disabled={available < 1} onClick={() => add(item)}>{soldOut ? 'Esgotado' : available < 1 ? 'No pedido' : <><Plus size={15} />Adicionar</>}</Button></div></div>
    </Card></li>; })}</ul>

    <Card className="p-4 sm:p-5 lg:sticky lg:top-24">
      <h2 className="flex items-center gap-2 font-display font-bold text-surface-950"><ShoppingCart size={18} />Seu pedido</h2>
      {!cart.length ? <p className="mt-3 text-sm text-surface-500">Adicione itens para montar o pedido.</p> : <>
        <ul className="mt-3 space-y-3">{cart.map((line) => <li key={line.key} className="rounded-xl border border-surface-100 p-3">
          <div className="flex items-start justify-between gap-2"><p className="font-semibold text-surface-900">{line.item.nome}</p><button type="button" className="rounded-lg p-1 text-surface-400 hover:text-error-700" aria-label={`Tirar ${line.item.nome}`} onClick={() => setCart((current) => current.filter((entry) => entry.key !== line.key))}><Trash2 size={16} /></button></div>
          <div className="mt-2 flex items-end gap-2">{family.length > 1 ? <div className="min-w-0 flex-1"><Select label="Para" uiSize="sm" name={`para-${line.key}`} value={line.para} onChange={(event) => update(line.key, { para: event.target.value })}>{family.map((person) => <option key={person.id} value={person.id}>{person.eu ? `${person.nome} (você)` : person.nome}</option>)}</Select></div> : <span className="flex-1" />}<Stepper value={line.quantidade} min={1} max={Math.min(50, Math.max(1, (stockOf(line.item.id) ?? 50) - inCart(line.item.id, line.key)))} onChange={(value) => update(line.key, { quantidade: value })} label={line.item.nome} /></div>
        </li>)}</ul>
        {total > 0 && <fieldset className="mt-4"><legend className="text-sm font-bold text-surface-900">Como vai pagar?</legend><div className="mt-2 grid gap-2">{([['pix', 'Pix agora pelo Portal', 'Confirmação automática e prioridade na entrega.'], ['na_igreja', 'Na igreja, ao retirar', 'Pague à secretaria ou à tesouraria.']] as const).map(([value, label, hint]) => <label key={value} className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm ${method === value ? 'border-primary-400 bg-primary-50/60' : 'border-surface-200'}`}><input type="radio" name="forma_pagamento_loja" className="mt-0.5 accent-primary-600" checked={method === value} onChange={() => setMethod(value)} /><span><strong className="block text-surface-900">{label}</strong><span className="text-xs text-surface-500">{hint}</span></span></label>)}</div></fieldset>}
        <div className="mt-4"><Textarea label="Observação (opcional)" name="loja_obs" rows={2} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Cor, tamanho, quem vai retirar..." /></div>
        <div className="mt-4 flex items-center justify-between gap-3"><p className="text-sm text-surface-600">Total <strong className="font-display text-lg text-surface-950">{storeMoney(total)}</strong></p><Button loading={sending} onClick={() => void submit()}>Fazer pedido</Button></div>
      </>}
    </Card>
  </div>;
}

// ---------------- Meus pedidos ----------------

function OrdersPanel({ personId, version }: { personId: string; version: number }) {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<StoreOrder[] | null>(null);
  const [charge, setCharge] = useState<{ orderId: string; result: PixChargeResult } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try { setOrders(await listMyStoreOrders(personId)); }
    catch { setOrders([]); showToast('Não foi possível carregar seus pedidos.', 'error'); }
  }, [personId, showToast]);
  useEffect(() => { void load(); }, [load, version]);

  const pay = async (order: StoreOrder) => {
    setBusy(order.id); setCopied(false);
    try { setCharge({ orderId: order.id, result: await createStorePix(order.id) }); }
    catch (error) { showToast(errorText(error, 'Não foi possível gerar o Pix.'), 'error'); }
    finally { setBusy(null); }
  };
  const sync = async () => {
    if (!charge) return;
    setBusy(charge.orderId);
    try {
      const result = await syncPixContribution(charge.result.contribution.id);
      if (result.contribution.status === 'pago') { showToast('Pagamento confirmado!', 'success'); setCharge(null); await load(); }
      else showToast('Ainda não recebemos o pagamento. Tente de novo em instantes.', 'info');
    } catch (error) { showToast(errorText(error, 'Não foi possível consultar o pagamento.'), 'error'); }
    finally { setBusy(null); }
  };
  const cancel = async (order: StoreOrder) => {
    setBusy(order.id);
    try { await cancelMyStoreOrder(order.id); showToast('Pedido cancelado.', 'success'); if (charge?.orderId === order.id) setCharge(null); await load(); }
    catch (error) { showToast(errorText(error, 'Não foi possível cancelar.'), 'error'); }
    finally { setBusy(null); }
  };
  const copy = async () => {
    const code = charge?.result.contribution.pix_copia_cola;
    if (!code) return;
    try { await navigator.clipboard.writeText(code); setCopied(true); } catch { showToast('Não foi possível copiar.', 'error'); }
  };

  if (orders === null) return <div className="h-48 animate-pulse rounded-2xl bg-surface-100" />;
  if (!orders.length) return <Empty icon={<PackageCheck size={28} />} title="Nenhum pedido ainda" text="Seus pedidos de Bíblias, Harpas e outros itens aparecem aqui." />;

  return <ul className="space-y-3">{orders.map((order) => <li key={order.id}><Card className="p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-surface-400">Pedido nº {order.numero} · {dateTime.format(new Date(order.created_at))}</p><p className="mt-1 font-display text-lg font-bold text-surface-950">{storeMoney(order.total_centavos)}</p></div><span className="rounded-full bg-surface-100 px-2.5 py-1 text-xs font-bold text-surface-700">{STORE_STATUS_LABELS[order.status]}</span></div>
    <ul className="mt-2 text-sm text-surface-600">{order.itens.map((line) => <li key={line.id}>{line.quantidade}× {line.nome}{line.para?.nome_completo ? ` · para ${line.para.nome_completo}` : ''}</li>)}</ul>
    {order.status === 'aguardando_pagamento' && <div className="mt-3 flex flex-wrap gap-2">
      {order.total_centavos >= 100 && <Button size="sm" loading={busy === order.id && charge?.orderId !== order.id} onClick={() => void pay(order)}><QrCode size={15} />Pagar com Pix</Button>}
      <Button size="sm" variant="ghost" disabled={busy === order.id} onClick={() => void cancel(order)}>Cancelar pedido</Button>
    </div>}
    {order.status === 'aguardando_pagamento' && order.forma_pagamento === 'na_igreja' && <p className="mt-2 text-xs text-surface-500">Pagamento na igreja. Se pagar pelo Pix, seu pedido ganha prioridade na entrega.</p>}
    {charge?.orderId === order.id && <div className="mt-4 rounded-2xl border border-surface-200 p-4 text-center">
      <div className="mx-auto max-w-[240px] rounded-2xl border border-surface-200 bg-white p-3"><img src={charge.result.qrCodeDataUrl} alt="QR Code Pix do pedido" className="aspect-square w-full object-contain" /></div>
      <p className="mt-3 text-sm font-semibold text-warning-800">Aguardando pagamento</p><p className="mt-1 text-xs text-surface-500">Abra o aplicativo do seu banco e leia o QR Code. A confirmação é automática.</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2"><Button size="sm" variant="outline" onClick={() => void copy()}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'Código copiado' : 'Copiar Pix Copia e Cola'}</Button><Button size="sm" variant="ghost" loading={busy === order.id} onClick={() => void sync()}><RefreshCw size={15} />Já paguei, atualizar</Button></div>
    </div>}
  </Card></li>)}</ul>;
}

// ---------------- Peças ----------------

function Stepper({ value, min = 0, max = 20, onChange, label }: { value: number; min?: number; max?: number; onChange: (value: number) => void; label: string }) {
  return <div className="flex shrink-0 items-center gap-1 rounded-xl border border-surface-200 p-1">
    <button type="button" aria-label={`Diminuir ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg text-surface-600 hover:bg-surface-100 disabled:opacity-40"><Minus size={15} /></button>
    <span aria-live="polite" className="w-6 text-center text-sm font-bold text-surface-900">{value}</span>
    <button type="button" aria-label={`Aumentar ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className="flex h-8 w-8 items-center justify-center rounded-lg text-surface-600 hover:bg-surface-100 disabled:opacity-40"><Plus size={15} /></button>
  </div>;
}

function Empty({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <Card className="flex flex-col items-center p-8 text-center"><span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-100 text-surface-400">{icon}</span><h2 className="mt-4 font-display text-lg font-bold text-surface-950">{title}</h2><p className="mt-1 max-w-sm text-sm text-surface-600">{text}</p></Card>;
}
