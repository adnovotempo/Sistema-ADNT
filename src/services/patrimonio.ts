import { supabase } from '@/lib/supabase';
import type { PatrimonyFilters, PatrimonyInput, PatrimonyItem, PatrimonyMovement } from '@/types/patrimonio';

const PATRIMONY_SELECT = `
  id, congregacao_id, codigo, nome, categoria, descricao, marca, modelo,
  numero_serie, data_aquisicao, valor_aquisicao, forma_aquisicao,
  fornecedor, nota_fiscal, localizacao, responsavel_pessoa_id,
  estado_conservacao, status, data_baixa, motivo_baixa, observacoes,
  criado_por, atualizado_por, created_at, updated_at,
  congregacao:congregacoes(id, nome, nome_curto),
  responsavel:pessoas!patrimonio_itens_responsavel_pessoa_id_fkey(id, nome_completo, telefone, whatsapp)
`;

export async function listPatrimonyItems(filters: PatrimonyFilters = {}): Promise<PatrimonyItem[]> {
  let query = supabase
    .from('patrimonio_itens')
    .select(PATRIMONY_SELECT)
    .order('nome', { ascending: true })
    .limit(5000);

  if (filters.congregacaoId) query = query.eq('congregacao_id', filters.congregacaoId);
  if (filters.categoria) query = query.eq('categoria', filters.categoria);
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.estado) query = query.eq('estado_conservacao', filters.estado);
  const search = filters.busca?.trim().replace(/[,()%_]/g, '');
  if (search) query = query.or(`nome.ilike.%${search}%,codigo.ilike.%${search}%,categoria.ilike.%${search}%,localizacao.ilike.%${search}%`);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as PatrimonyItem[];
}

export async function getPatrimonyItemById(id: string): Promise<PatrimonyItem | null> {
  const { data, error } = await supabase
    .from('patrimonio_itens')
    .select(PATRIMONY_SELECT)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as PatrimonyItem | null;
}

export async function createPatrimonyItem(input: PatrimonyInput): Promise<PatrimonyItem> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw authError ?? new Error('Sessão não encontrada.');
  const { data, error } = await supabase
    .from('patrimonio_itens')
    .insert({ ...input, criado_por: authData.user.id, atualizado_por: authData.user.id })
    .select(PATRIMONY_SELECT)
    .single();
  if (error) throw error;
  return data as unknown as PatrimonyItem;
}

export async function updatePatrimonyItem(id: string, input: PatrimonyInput): Promise<PatrimonyItem> {
  const { data, error } = await supabase
    .from('patrimonio_itens')
    .update(input)
    .eq('id', id)
    .select(PATRIMONY_SELECT)
    .single();
  if (error) throw error;
  return data as unknown as PatrimonyItem;
}

export async function deletePatrimonyItem(id: string): Promise<void> {
  const { error } = await supabase.from('patrimonio_itens').delete().eq('id', id);
  if (error) throw error;
}

export async function listPatrimonyCategories(): Promise<string[]> {
  const { data, error } = await supabase
    .from('patrimonio_itens')
    .select('categoria')
    .order('categoria', { ascending: true })
    .limit(5000);
  if (error) throw error;
  return Array.from(new Set((data ?? []).map((item) => item.categoria).filter(Boolean)));
}

export async function listPatrimonyMovements(itemId: string): Promise<PatrimonyMovement[]> {
  const { data, error } = await supabase
    .from('patrimonio_movimentacoes')
    .select(`
      id, patrimonio_item_id, tipo, data_movimentacao,
      status_anterior, status_novo, estado_anterior, estado_novo,
      localizacao_anterior, localizacao_nova,
      responsavel_anterior_id, responsavel_novo_id, observacoes,
      responsavel_anterior:pessoas!patrimonio_movimentacoes_responsavel_anterior_id_fkey(id, nome_completo),
      responsavel_novo:pessoas!patrimonio_movimentacoes_responsavel_novo_id_fkey(id, nome_completo)
    `)
    .eq('patrimonio_item_id', itemId)
    .order('data_movimentacao', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as PatrimonyMovement[];
}
