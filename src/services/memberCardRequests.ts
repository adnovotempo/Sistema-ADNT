import { supabase } from '@/lib/supabase';
import type { MagazinePix } from '@/services/ebdMagazines';

export type CardRequestStatus = 'aguardando_pagamento' | 'pago' | 'impresso' | 'entregue' | 'cancelado';
export type CardPaymentMethod = 'pix' | 'dinheiro';
export type CardSituation = 'valido' | 'vencido' | 'sem_cartao';
export type CardRequestAction = 'pago' | 'impresso' | 'entregue' | 'cancelar' | 'reabrir';
/** "andamento" = tudo que ainda depende da secretaria ou do membro. */
export type CardRequestFilter = CardRequestStatus | 'andamento' | '';
export type CardPixKeyType = 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria';

export const CARD_REQUEST_STATUS_LABELS: Record<CardRequestStatus, string> = {
  aguardando_pagamento: 'Aguardando pagamento', pago: 'Pago · a imprimir', impresso: 'Impresso · a entregar', entregue: 'Entregue', cancelado: 'Cancelado',
};
export const CARD_PAYMENT_LABELS: Record<CardPaymentMethod, string> = { pix: 'Pix', dinheiro: 'Dinheiro' };
export const CARD_PIX_KEY_LABELS: Record<CardPixKeyType, string> = { cpf: 'CPF', cnpj: 'CNPJ', email: 'E-mail', telefone: 'Telefone', aleatoria: 'Chave aleatória' };
export const CARD_SITUATION_LABELS: Record<CardSituation, string> = { valido: 'Cartão válido', vencido: 'Cartão vencido', sem_cartao: 'Sem cartão' };

export const cardMoney = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export interface CardConfig {
  congregacao_id: string; aceita_pedidos: boolean; valor_centavos: number;
  pix_chave: string | null; pix_tipo: CardPixKeyType | null; pix_beneficiario: string | null; pix_banco: string | null; pix_cidade: string | null;
  instrucoes: string | null; updated_at: string;
}
export type CardConfigInput = Omit<CardConfig, 'congregacao_id' | 'updated_at'>;

export interface CardRequest {
  id: string; numero: number; congregacao_id: string; pessoa_id: string; status: CardRequestStatus; forma_pagamento: CardPaymentMethod;
  valor_centavos: number; informado_em: string | null; pago_em: string | null; impresso_em: string | null; entregue_em: string | null;
  cancelado_em: string | null; cartao_id: string | null; created_at: string;
  pessoa?: { nome_completo: string; telefone: string | null; whatsapp: string | null } | null;
}

export interface CardControlRow {
  pessoa_id: string; nome_completo: string; foto_url: string | null; data_batismo: string | null;
  cartao_id: string | null; numero: number | null; valido_ate: string | null; situacao: CardSituation;
  pedido_status: Exclude<CardRequestStatus, 'entregue' | 'cancelado'> | null;
}
export interface CardControl {
  resumo: { batizados: number; valido: number; vencido: number; sem_cartao: number };
  total: number; itens: CardControlRow[];
}

/** O que o Portal mostra ao membro na aba do cartão. */
export interface PrintedCardPortal {
  disponivel: boolean; batizado?: boolean; pode_pedir: boolean; motivo: string | null; valor_centavos: number; instrucoes: string | null;
  pix: MagazinePix | null;
  pedido: {
    id: string; numero: number; status: CardRequestStatus; forma_pagamento: CardPaymentMethod; valor_centavos: number;
    informado_em: string | null; pago_em: string | null; impresso_em: string | null; entregue_em: string | null; created_at: string;
  } | null;
}

type DbError = { code?: string; message?: string } | null | undefined;
/** A atualização do banco (cartão impresso) ainda não foi aplicada. */
export const isMissingCardSchema = (error: unknown) => ['PGRST202', 'PGRST205', '42P01', '42883'].includes((error as DbError)?.code ?? '');
/** Mensagens das regras do banco (RAISE EXCEPTION) chegam em português; as demais viram o texto padrão. */
export function cardErrorText(error: unknown, fallback: string): string {
  const info = error as DbError;
  if (isMissingCardSchema(error)) return 'Esta função depende de uma atualização do banco de dados que ainda não foi aplicada.';
  if (info?.code === 'P0001' && info.message) return info.message;
  if (info?.code === '42501') return 'Você não tem permissão para esta ação.';
  return fallback;
}

const REQUEST_COLUMNS = 'id, numero, congregacao_id, pessoa_id, status, forma_pagamento, valor_centavos, informado_em, pago_em, impresso_em, entregue_em, cancelado_em, cartao_id, created_at, pessoa:pessoas(nome_completo, telefone, whatsapp)';

export async function getCardConfig(congregacaoId: string): Promise<CardConfig | null> {
  const { data, error } = await supabase.from('cartao_config').select('*').eq('congregacao_id', congregacaoId).maybeSingle();
  if (error) throw error;
  return data as CardConfig | null;
}

export async function saveCardConfig(congregacaoId: string, input: CardConfigInput): Promise<void> {
  const { error } = await supabase.rpc('salvar_config_cartao', { p_congregacao: congregacaoId, p_dados: input });
  if (error) throw error;
}

/** Membros batizados da congregação, com e sem cartão (paginado no banco). */
export async function getCardControl(congregacaoId: string, search: string, situation: CardSituation | '', page: number, pageSize: number): Promise<CardControl> {
  const { data, error } = await supabase.rpc('controle_cartoes', {
    p_congregacao: congregacaoId, p_busca: search || null, p_situacao: situation || null, p_limite: pageSize, p_offset: page * pageSize,
  });
  if (error) throw error;
  return data as CardControl;
}

export async function listCardRequests(congregacaoId: string, filter: CardRequestFilter, page: number, pageSize: number): Promise<{ items: CardRequest[]; total: number }> {
  let query = supabase.from('cartao_pedidos').select(REQUEST_COLUMNS, { count: 'exact' }).eq('congregacao_id', congregacaoId);
  if (filter === 'andamento') query = query.in('status', ['aguardando_pagamento', 'pago', 'impresso']);
  else if (filter) query = query.eq('status', filter);
  // Fila pela ordem do pedido; os encerrados, do mais recente para o mais antigo.
  const closed = filter === 'entregue' || filter === 'cancelado' || filter === '';
  const { data, error, count } = await query.order('created_at', { ascending: !closed }).range(page * pageSize, page * pageSize + pageSize - 1);
  if (error) throw error;
  return { items: (data ?? []) as unknown as CardRequest[], total: count ?? 0 };
}

export async function countCardRequests(congregacaoId: string): Promise<{ aguardando: number; pagos: number }> {
  const count = async (status: CardRequestStatus) => {
    const { count: total, error } = await supabase.from('cartao_pedidos').select('id', { count: 'exact', head: true }).eq('congregacao_id', congregacaoId).eq('status', status);
    if (error) throw error;
    return total ?? 0;
  };
  const [aguardando, pagos] = await Promise.all([count('aguardando_pagamento'), count('pago')]);
  return { aguardando, pagos };
}

/** Pedidos com pagamento confirmado, na ordem em que foram pagos: é a fila da impressão. */
export async function listPaidCardRequests(congregacaoId: string): Promise<CardRequest[]> {
  const { data, error } = await supabase.from('cartao_pedidos').select(REQUEST_COLUMNS).eq('congregacao_id', congregacaoId).eq('status', 'pago').order('pago_em', { ascending: true }).limit(200);
  if (error) throw error;
  return (data ?? []) as unknown as CardRequest[];
}

export async function updateCardRequest(id: string, action: CardRequestAction): Promise<void> {
  const { error } = await supabase.rpc('atualizar_pedido_cartao', { p_pedido: id, p_acao: action });
  if (error) throw error;
}

/** Só batizados podem ter cartão: é a lista usada para emitir. */
export async function listBaptizedPeople(congregacaoId?: string): Promise<{ id: string; nome_completo: string }[]> {
  let query = supabase.from('pessoas').select('id, nome_completo').eq('status', 'ativo').eq('batizado_aguas', true).order('nome_completo', { ascending: true }).limit(2000);
  if (congregacaoId) query = query.eq('congregacao_id', congregacaoId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as { id: string; nome_completo: string }[];
}

/** Portal: null quando o banco ainda não tem o cartão impresso. */
export async function getPrintedCardPortal(): Promise<PrintedCardPortal | null> {
  const { data, error } = await supabase.rpc('cartao_impresso_portal');
  if (error) { if (isMissingCardSchema(error)) return null; throw error; }
  return data as PrintedCardPortal;
}

export async function requestPrintedCard(method: CardPaymentMethod | null): Promise<string> {
  const { data, error } = await supabase.rpc('pedir_cartao_impresso', { p_forma: method });
  if (error) throw error;
  return data as string;
}

export async function informCardPayment(id: string): Promise<void> {
  const { error } = await supabase.rpc('informar_pagamento_cartao', { p_pedido: id });
  if (error) throw error;
}

export async function cancelOwnCardRequest(id: string): Promise<void> {
  const { error } = await supabase.rpc('cancelar_meu_pedido_cartao', { p_pedido: id });
  if (error) throw error;
}
