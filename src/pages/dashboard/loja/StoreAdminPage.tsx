import { centsFromCurrencyInput, currencyInputFromCents, formatCurrencyInput } from '@/utils/money';
import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, PackageCheck, Pencil, Plus, ShoppingBag, Trash2, Wallet } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { StoreTabs } from '@/components/loja/StoreTabs';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCongregation } from '@/hooks/useCongregation';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import {
  deleteStoreItem, listStoreItems, listStoreOrders, saveStoreItem, storeMoney, storePhotoUrl, updateStoreOrder, uploadStorePhoto,
  STORE_CATEGORY_LABELS, STORE_PAYMENT_LABELS, STORE_STATUS_LABELS,
  type StoreCategory, type StoreItem, type StoreOrder, type StoreOrderStatus,
} from '@/services/loja';

const PAGE_SIZE = 20;
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const emptyItem = { categoria: 'biblia' as StoreCategory, nome: '', descricao: '', preco: '', foto_path: null as string | null, ativo: true, estoque: '' };
const STATUS_STYLE: Record<StoreOrderStatus, string> = { aguardando_pagamento: 'bg-warning-50 text-warning-800', pago: 'bg-success-100 text-success-800', entregue: 'bg-surface-100 text-surface-700', cancelado: 'bg-error-50 text-error-700' };

/** Loja do Portal: atendimento dos pedidos e cadastro dos itens. */
export function StoreAdminPage() {
  const { congregacaoAtualId } = useCongregation();
  const { hasPermission } = usePermissions();
  const [tab, setTab] = useState<'pedidos' | 'itens'>('pedidos');
  const canManage = hasPermission('loja.gerenciar');

  // Quem só cuida das revistas da EBD vai direto para o catálogo.
  if (!hasPermission('loja.visualizar')) return <Navigate to="/dashboard/loja/revistas" replace />;

  return <div className="container-page py-8 sm:py-10">
    <StoreTabs />
    <SectionHeading eyebrow="Portal do Membro" title="Loja" description="Bíblias, Harpas e outros itens pedidos pelo Portal. Quem paga primeiro é atendido primeiro." />
    <SegmentedTabs className="mt-6" label="Seções da Loja" value={tab} onChange={setTab} items={[{ id: 'pedidos', label: 'Pedidos', icon: <PackageCheck size={16} /> }, { id: 'itens', label: 'Itens', icon: <ShoppingBag size={16} /> }] as const} />
    {!congregacaoAtualId ? <div className="mt-6"><EmptyState icon={ShoppingBag} title="Selecione uma congregação" description="A Loja é separada por congregação." /></div>
      : tab === 'pedidos' ? <OrdersPanel congregacaoId={congregacaoAtualId} canManage={canManage} /> : <ItemsPanel congregacaoId={congregacaoAtualId} canManage={canManage} />}
  </div>;
}

function OrdersPanel({ congregacaoId, canManage }: { congregacaoId: string; canManage: boolean }) {
  const { showToast } = useToast();
  const [status, setStatus] = useState<StoreOrderStatus | 'abertos' | ''>('abertos');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<{ items: StoreOrder[]; total: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<StoreOrder | null>(null);

  const load = useCallback(async () => {
    setData(null);
    try { setData(await listStoreOrders(congregacaoId, status, page, PAGE_SIZE)); }
    catch { setData({ items: [], total: 0 }); showToast('Não foi possível carregar os pedidos. Confira se a atualização do banco foi aplicada.', 'error'); }
  }, [congregacaoId, status, page, showToast]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPage(0); }, [congregacaoId, status]);

  const act = async (order: StoreOrder, action: 'pago' | 'entregue' | 'cancelar' | 'reabrir') => {
    setBusy(order.id);
    try { await updateStoreOrder(order.id, action); showToast(action === 'pago' ? 'Pagamento registrado.' : action === 'entregue' ? 'Pedido entregue.' : action === 'cancelar' ? 'Pedido cancelado.' : 'Pedido reaberto.', 'success'); setCancelling(null); await load(); }
    catch (error) { showToast(error instanceof Error && error.message ? error.message : 'Não foi possível atualizar o pedido.', 'error'); }
    finally { setBusy(null); }
  };
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  return <section className="mt-6">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="w-full sm:w-64"><Select label="Mostrar" name="loja_status" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="abertos">A entregar (por prioridade)</option><option value="aguardando_pagamento">Aguardando pagamento</option><option value="pago">Pagos</option><option value="entregue">Entregues</option><option value="cancelado">Cancelados</option><option value="">Todos</option></Select></div>
      <p className="text-sm text-surface-500">Pagos primeiro, na ordem do pagamento; depois os demais pela data do pedido.</p>
    </div>
    {data === null ? <div className="mt-5 space-y-3">{[0, 1, 2].map((index) => <div key={index} className="h-28 animate-pulse rounded-2xl bg-surface-100" />)}</div>
      : !data.items.length ? <div className="mt-5"><EmptyState icon={PackageCheck} title="Nenhum pedido" description="Os pedidos feitos pelo Portal do Membro aparecem aqui." /></div>
        : <ol className="mt-5 space-y-3">{data.items.map((order, index) => <li key={order.id}><Card className="p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-surface-400">{status === 'abertos' ? `${page * PAGE_SIZE + index + 1}º da fila · ` : ''}Pedido nº {order.numero}</p>
              <p className="mt-1 font-display text-lg font-bold text-surface-950">{order.pessoa?.nome_completo ?? 'Membro'}</p>
              <p className="text-sm text-surface-600">{order.pessoa?.whatsapp || order.pessoa?.telefone || 'Sem telefone'} · {dateTime.format(new Date(order.created_at))} · {STORE_PAYMENT_LABELS[order.forma_pagamento]}</p></div>
            <div className="text-right"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLE[order.status]}`}>{STORE_STATUS_LABELS[order.status]}</span><p className="mt-2 font-display text-lg font-bold text-surface-950">{storeMoney(order.total_centavos)}</p>{order.pago_em && <p className="text-xs text-surface-500">Pago {order.pago_via === 'pix' ? 'por Pix' : 'na igreja'} em {dateTime.format(new Date(order.pago_em))}</p>}</div>
          </div>
          <ul className="mt-3 divide-y divide-surface-100 rounded-xl border border-surface-100 text-sm">{order.itens.map((line) => <li key={line.id} className="flex justify-between gap-3 px-3 py-2"><span className="min-w-0"><strong className="text-surface-900">{line.quantidade}× {line.nome}</strong>{line.para?.nome_completo && <span className="text-surface-500"> · para {line.para.nome_completo}</span>}</span><span className="shrink-0 text-surface-600">{storeMoney(line.quantidade * line.preco_centavos)}</span></li>)}</ul>
          {order.observacoes && <p className="mt-2 text-sm text-surface-600">Obs.: {order.observacoes}</p>}
          {canManage && <div className="mt-3 flex flex-wrap justify-end gap-2">
            {order.status === 'aguardando_pagamento' && <Button size="sm" variant="outline" loading={busy === order.id} onClick={() => void act(order, 'pago')}><Wallet size={15} />Recebi na igreja</Button>}
            {(order.status === 'pago' || order.status === 'aguardando_pagamento') && <Button size="sm" loading={busy === order.id} onClick={() => void act(order, 'entregue')}><PackageCheck size={15} />Entregar</Button>}
            {order.status !== 'entregue' && order.status !== 'cancelado' && order.pago_via !== 'pix' && <Button size="sm" variant="ghost" onClick={() => setCancelling(order)}>Cancelar</Button>}
            {order.status === 'cancelado' && <Button size="sm" variant="outline" loading={busy === order.id} onClick={() => void act(order, 'reabrir')}>Reabrir</Button>}
          </div>}
        </Card></li>)}</ol>}
    {data && data.total > PAGE_SIZE && <div className="mt-5 flex items-center justify-center gap-2"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={16} />Anterior</Button><span className="px-2 text-xs font-semibold text-surface-600">Página {page + 1} de {pages}</span><Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage((current) => current + 1)}>Próxima<ChevronRight size={16} /></Button></div>}
    <ConfirmDialog open={Boolean(cancelling)} title="Cancelar pedido?" description={cancelling ? `O pedido nº ${cancelling.numero} de ${cancelling.pessoa?.nome_completo ?? 'membro'} será cancelado. Ele pode ser reaberto depois.` : ''} confirmLabel="Cancelar pedido" loading={Boolean(busy)} onCancel={() => setCancelling(null)} onConfirm={() => { if (cancelling) void act(cancelling, 'cancelar'); }} />
  </section>;
}

function ItemsPanel({ congregacaoId, canManage }: { congregacaoId: string; canManage: boolean }) {
  const { showToast } = useToast();
  const [items, setItems] = useState<StoreItem[] | null>(null);
  const [form, setForm] = useState(emptyItem);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState<StoreItem | null>(null);

  const load = useCallback(async () => {
    setItems(null);
    try { setItems(await listStoreItems(congregacaoId)); }
    catch { setItems([]); showToast('Não foi possível carregar os itens.', 'error'); }
  }, [congregacaoId, showToast]);
  useEffect(() => { void load(); }, [load]);

  const startNew = () => { setEditing(null); setForm(emptyItem); setOpen(true); };
  const startEdit = (item: StoreItem) => { setEditing(item.id); setForm({ categoria: item.categoria, nome: item.nome, descricao: item.descricao ?? '', preco: currencyInputFromCents(item.preco_centavos), foto_path: item.foto_path, ativo: item.ativo, estoque: item.estoque === null ? '' : String(item.estoque) }); setOpen(true); };
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try { const path = await uploadStorePhoto(congregacaoId, file); setForm((current) => ({ ...current, foto_path: path })); }
    catch (error) { showToast(error instanceof Error && error.message ? error.message : 'Não foi possível enviar a foto.', 'error'); }
    finally { setUploading(false); }
  };
  const save = async () => {
    const cents = centsFromCurrencyInput(form.preco);
    if (!form.nome.trim()) { showToast('Informe o nome do item.', 'error'); return; }
    if (!Number.isFinite(cents) || cents < 0 || cents > 10000000) { showToast('Informe um preço válido.', 'error'); return; }
    const stock = form.estoque.trim() === '' ? null : Number(form.estoque);
    if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 100000)) { showToast('Informe a quantidade em estoque (número inteiro, de 0 a 100.000).', 'error'); return; }
    setSaving(true);
    try { await saveStoreItem(editing, { congregacao_id: congregacaoId, categoria: form.categoria, nome: form.nome.trim(), descricao: form.descricao.trim() || null, preco_centavos: cents, foto_path: form.foto_path, ativo: form.ativo, estoque: stock }); showToast(editing ? 'Item atualizado.' : 'Item cadastrado.', 'success'); setOpen(false); await load(); }
    catch (error) { showToast(error instanceof Error && error.message.includes('estoque') ? error.message : 'Não foi possível salvar o item.', 'error'); }
    finally { setSaving(false); }
  };
  const remove = async () => {
    if (!removing) return;
    try { await deleteStoreItem(removing.id); showToast('Item excluído.', 'success'); }
    catch { showToast('Este item já tem pedidos. Em vez de excluir, deixe-o fora da loja (inativo).', 'error'); }
    setRemoving(null); await load();
  };
  const photo = storePhotoUrl(form.foto_path);

  return <section className="mt-6">
    {canManage && <div className="flex justify-end"><Button onClick={startNew}><Plus size={16} />Novo item</Button></div>}
    {open && <Card className="mt-4 border-primary-200 p-5 sm:p-6"><h3 className="font-bold text-surface-950">{editing ? 'Editar item' : 'Novo item'}</h3>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Select label="Categoria" name="loja_categoria" value={form.categoria} onChange={(event) => setForm((current) => ({ ...current, categoria: event.target.value as StoreCategory }))}>{Object.entries(STORE_CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
        <Input label="Nome *" name="loja_nome" value={form.nome} maxLength={120} onChange={(event) => setForm((current) => ({ ...current, nome: event.target.value }))} placeholder="Ex.: Bíblia de Estudo Pentecostal" />
        <Input label="Preço *" name="loja_preco" inputMode="numeric" value={form.preco} onChange={(event) => setForm((current) => ({ ...current, preco: formatCurrencyInput(event.target.value) }))} placeholder="R$ 0,00" />
        <div><Input label="Quantidade em estoque" name="loja_estoque" inputMode="numeric" value={form.estoque} maxLength={6} onChange={(event) => setForm((current) => ({ ...current, estoque: event.target.value.replace(/\D/g, '') }))} placeholder="Ex.: 12" aria-describedby="loja_estoque_ajuda" /><p id="loja_estoque_ajuda" className="mt-1.5 text-xs leading-5 text-surface-500">Cada pedido do Portal baixa o estoque; pedido cancelado devolve. Deixe em branco para não controlar.</p></div>
        <Select label="Na loja do Portal" name="loja_ativo" value={form.ativo ? 'sim' : 'nao'} onChange={(event) => setForm((current) => ({ ...current, ativo: event.target.value === 'sim' }))}><option value="sim">Sim, disponível</option><option value="nao">Não, fora da loja</option></Select>
        <div className="md:col-span-2"><Textarea label="Descrição" name="loja_descricao" rows={3} maxLength={1000} value={form.descricao} onChange={(event) => setForm((current) => ({ ...current, descricao: event.target.value }))} placeholder="Tamanho, capa, cor, versão..." /></div>
        <div className="flex items-center gap-4 md:col-span-2">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-100 text-surface-400">{photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={24} />}</span>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-surface-300 px-4 py-2 text-sm font-semibold text-surface-700 hover:bg-surface-50">{uploading ? 'Enviando...' : photo ? 'Trocar foto' : 'Enviar foto'}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading} onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ''; }} /></label>
          {photo && <Button size="sm" variant="ghost" onClick={() => setForm((current) => ({ ...current, foto_path: null }))}>Remover foto</Button>}
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button><Button loading={saving} disabled={uploading} onClick={() => void save()}>Salvar item</Button></div>
    </Card>}
    {items === null ? <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((index) => <div key={index} className="h-28 animate-pulse rounded-2xl bg-surface-100" />)}</div>
      : !items.length ? <div className="mt-5"><EmptyState icon={ShoppingBag} title="Nenhum item cadastrado" description="Cadastre Bíblias, Harpas e outros itens para os membros pedirem pelo Portal." /></div>
        : <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => { const url = storePhotoUrl(item.foto_path); return <li key={item.id}><Card className={`flex h-full gap-4 p-4 ${item.ativo ? '' : 'opacity-60'}`}>
          <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-100 text-surface-400">{url ? <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" /> : <ShoppingBag size={22} />}</span>
          <div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-wide text-primary-600">{STORE_CATEGORY_LABELS[item.categoria]}{item.ativo ? '' : ' · fora da loja'}</p><p className="truncate font-bold text-surface-950">{item.nome}</p><p className="text-sm font-semibold text-surface-700">{storeMoney(item.preco_centavos)}</p>{item.estoque !== null && <p className={`mt-1 text-xs font-bold ${item.estoque === 0 ? 'text-error-700' : item.estoque <= 3 ? 'text-warning-800' : 'text-surface-500'}`}>{item.estoque === 0 ? 'Esgotado' : `${item.estoque} em estoque`}</p>}</div>
          {canManage && <div className="flex flex-col gap-1"><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-primary-50 hover:text-primary-700" aria-label={`Editar ${item.nome}`} onClick={() => startEdit(item)}><Pencil size={16} /></button><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700" aria-label={`Excluir ${item.nome}`} onClick={() => setRemoving(item)}><Trash2 size={16} /></button></div>}
        </Card></li>; })}</ul>}
    <ConfirmDialog open={Boolean(removing)} title="Excluir item?" description={removing ? `${removing.nome} sairá da Loja. Se já tiver pedidos, deixe-o inativo.` : ''} onCancel={() => setRemoving(null)} onConfirm={() => void remove()} />
  </section>;
}
