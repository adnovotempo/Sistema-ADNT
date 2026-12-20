import { supabase } from '@/lib/supabase';
import { functionErrorMessage } from '@/services/memberPortal';
import type { PixChargeResult } from '@/types/member';

export type StoreCategory = 'biblia' | 'harpa' | 'livro' | 'outro';
export type StoreOrderStatus = 'aguardando_pagamento' | 'pago' | 'entregue' | 'cancelado';
export type StorePaymentMethod = 'pix' | 'na_igreja';

export const STORE_CATEGORY_LABELS: Record<StoreCategory, string> = { biblia: 'Bíblias', harpa: 'Harpas', livro: 'Livros', outro: 'Outros' };
export const STORE_STATUS_LABELS: Record<StoreOrderStatus, string> = { aguardando_pagamento: 'Aguardando pagamento', pago: 'Pago', entregue: 'Entregue', cancelado: 'Cancelado' };
export const STORE_PAYMENT_LABELS: Record<StorePaymentMethod, string> = { pix: 'Pix pelo Portal', na_igreja: 'Na igreja' };

export interface StoreItem {
  id: string; congregacao_id: string; categoria: StoreCategory; nome: string; descricao: string | null;
  preco_centavos: number; foto_path: string | null; ativo: boolean;
  /** Quantidade em estoque; null = item sem controle de estoque. */
  estoque: number | null;
}
export type StoreItemInput = Omit<StoreItem, 'id'>;

export interface StoreOrderLine { id: string; item_id: string; para_pessoa_id: string | null; nome: string; quantidade: number; preco_centavos: number; para?: { nome_completo: string } | null }
export interface StoreOrder {
  id: string; numero: number; congregacao_id: string; pessoa_id: string; status: StoreOrderStatus; forma_pagamento: StorePaymentMethod;
  total_centavos: number; pago_em: string | null; pago_via: 'pix' | 'igreja' | null; entregue_em: string | null; cancelado_em: string | null;
  observacoes: string | null; created_at: string;
  pessoa?: { nome_completo: string; telefone: string | null; whatsapp: string | null } | null;
  itens: StoreOrderLine[];
}

export const storeMoney = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function storePhotoUrl(path: string | null): string | null {
  if (!path) return null;
  return supabase.storage.from('loja-itens').getPublicUrl(path).data.publicUrl;
}

const ITEM_BASE_COLUMNS = 'id, congregacao_id, categoria, nome, descricao, preco_centavos, foto_path, ativo';
const ITEM_COLUMNS = `${ITEM_BASE_COLUMNS}, estoque`;
// 42703/PGRST204: a coluna de estoque ainda não foi criada no banco.
const missingStockColumn = (error: { code?: string } | null) => error?.code === '42703' || error?.code === 'PGRST204';
const ORDER_COLUMNS = 'id, numero, congregacao_id, pessoa_id, status, forma_pagamento, total_centavos, pago_em, pago_via, entregue_em, cancelado_em, observacoes, created_at, itens:loja_pedido_itens(id, item_id, para_pessoa_id, nome, quantidade, preco_centavos, para:pessoas!loja_pedido_itens_para_pessoa_id_fkey(nome_completo))';

/** Itens da congregação (ativos para o membro; todos para quem gerencia). */
export async function listStoreItems(congregacaoId: string, onlyActive = false): Promise<StoreItem[]> {
  const run = (columns: string) => {
    let query = supabase.from('loja_itens').select(columns).eq('congregacao_id', congregacaoId).order('categoria').order('nome');
    if (onlyActive) query = query.eq('ativo', true);
    return query;
  };
  const { data, error } = await run(ITEM_COLUMNS);
  if (!error) return (data ?? []) as unknown as StoreItem[];
  if (!missingStockColumn(error)) throw error;
  const legacy = await run(ITEM_BASE_COLUMNS);
  if (legacy.error) throw legacy.error;
  return ((legacy.data ?? []) as unknown as Omit<StoreItem, 'estoque'>[]).map((item) => ({ ...item, estoque: null }));
}

export async function saveStoreItem(id: string | null, input: StoreItemInput): Promise<void> {
  const write = (values: Partial<StoreItemInput>) => id
    ? supabase.from('loja_itens').update({ ...values, updated_at: new Date().toISOString() }).eq('id', id)
    : supabase.from('loja_itens').insert(values);
  const { error } = await write(input);
  if (!error) return;
  if (!missingStockColumn(error)) throw error;
  if (input.estoque !== null) throw new Error('O controle de estoque ainda não foi ativado no banco de dados. Avise o suporte.');
  const legacy: Partial<StoreItemInput> = { ...input };
  delete legacy.estoque;
  const retry = await write(legacy);
  if (retry.error) throw retry.error;
}

export async function deleteStoreItem(id: string): Promise<void> {
  const { error } = await supabase.from('loja_itens').delete().eq('id', id);
  if (error) throw error;
}

const PHOTO_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
export async function uploadStorePhoto(congregacaoId: string, file: File): Promise<string> {
  const extension = PHOTO_TYPES[file.type];
  if (!extension) throw new Error('Envie uma foto PNG, JPG ou WEBP.');
  if (file.size > 5 * 1024 * 1024) throw new Error('A foto deve ter até 5 MB.');
  const path = `${congregacaoId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from('loja-itens').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return path;
}

/** Pedidos para atendimento, com paginação. */
export async function listStoreOrders(congregacaoId: string, status: StoreOrderStatus | 'abertos' | '', page: number, pageSize: number): Promise<{ items: StoreOrder[]; total: number }> {
  let query = supabase.from('loja_pedidos').select(`${ORDER_COLUMNS}, pessoa:pessoas!loja_pedidos_pessoa_id_fkey(nome_completo, telefone, whatsapp)`, { count: 'exact' }).eq('congregacao_id', congregacaoId);
  if (status === 'abertos') query = query.in('status', ['aguardando_pagamento', 'pago']);
  else if (status) query = query.eq('status', status);
  // Quem pagou primeiro é atendido primeiro; os demais pela data do pedido.
  query = query.order('pago_em', { ascending: true, nullsFirst: false }).order('created_at', { ascending: true }).range(page * pageSize, page * pageSize + pageSize - 1);
  const { data, error, count } = await query;
  if (error) throw error;
  return { items: (data ?? []) as unknown as StoreOrder[], total: count ?? 0 };
}

export async function updateStoreOrder(id: string, action: 'pago' | 'entregue' | 'cancelar' | 'reabrir'): Promise<void> {
  const { error } = await supabase.rpc('loja_atualizar_pedido', { p_pedido: id, p_acao: action });
  if (error) throw error;
}

/** Pedidos do próprio membro (RLS: só os dele). */
export async function listMyStoreOrders(pessoaId: string): Promise<StoreOrder[]> {
  const { data, error } = await supabase.from('loja_pedidos').select(ORDER_COLUMNS).eq('pessoa_id', pessoaId).order('created_at', { ascending: false }).limit(30);
  if (error) throw error;
  return (data ?? []) as unknown as StoreOrder[];
}

export interface CartLine { item_id: string; quantidade: number; para_pessoa_id: string | null }
export async function createStoreOrder(lines: CartLine[], method: StorePaymentMethod, notes: string): Promise<string> {
  const { data, error } = await supabase.rpc('loja_criar_pedido', { p_itens: lines, p_forma: method, p_observacoes: notes || null });
  if (error) throw error;
  return data as string;
}

export async function cancelMyStoreOrder(id: string): Promise<void> {
  const { error } = await supabase.rpc('loja_cancelar_meu_pedido', { p_pedido: id });
  if (error) throw error;
}

/** Pix da igreja (Sicredi) para o pedido: o valor é calculado no servidor. */
export async function createStorePix(orderId: string): Promise<PixChargeResult> {
  const { data, error } = await supabase.functions.invoke('create-pix-charge', { body: { tipo: 'loja', pedido_id: orderId } });
  if (error) throw new Error(await functionErrorMessage(error, 'Não foi possível gerar o Pix agora. Você pode pagar na igreja.'));
  return data as PixChargeResult;
}
