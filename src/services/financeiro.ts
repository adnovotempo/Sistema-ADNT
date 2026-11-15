import { supabase } from '@/lib/supabase';
import type { FinancialEntry, FinancialEntryInput, FinancialFilters } from '@/types/financeiro';

const FINANCIAL_SELECT = `
  id,
  congregacao_id,
  tipo,
  categoria,
  descricao,
  valor,
  data_lancamento,
  status,
  origem,
  contribuicao_pix_id,
  pessoa_id,
  pessoa_nome,
  referencia_externa,
  forma_pagamento,
  observacoes,
  criado_por,
  created_at,
  congregacao:congregacoes(id, nome, nome_curto),
  contribuicao:contribuicoes_pix(id, tipo, txid)
`;

export async function listFinancialEntries(filters: FinancialFilters = {}, limit = 500): Promise<FinancialEntry[]> {
  let query = supabase
    .from('lancamentos_financeiros')
    .select(FINANCIAL_SELECT)
    .order('data_lancamento', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 10000));

  if (filters.congregacaoId) query = query.eq('congregacao_id', filters.congregacaoId);
  if (filters.dataInicio) query = query.gte('data_lancamento', filters.dataInicio);
  if (filters.dataFim) query = query.lte('data_lancamento', filters.dataFim);
  if (filters.categoria) query = query.eq('categoria', filters.categoria);
  if (filters.pessoaId) query = query.eq('pessoa_id', filters.pessoaId);
  if (filters.tipo) query = query.eq('tipo', filters.tipo);
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.origem) query = query.eq('origem', filters.origem);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as FinancialEntry[];
}

export async function getFinancialEntryById(id: string): Promise<FinancialEntry | null> {
  const { data, error } = await supabase
    .from('lancamentos_financeiros')
    .select(FINANCIAL_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data as unknown as FinancialEntry | null;
}

export async function createFinancialEntry(input: FinancialEntryInput): Promise<FinancialEntry> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) throw userError ?? new Error('Sessão não encontrada.');

  const { data, error } = await supabase
    .from('lancamentos_financeiros')
    .insert({
      ...input,
      status: 'confirmado',
      origem: 'manual',
      contribuicao_pix_id: null,
      referencia_externa: null,
      criado_por: userData.user.id,
    })
    .select(FINANCIAL_SELECT)
    .single();

  if (error) throw error;
  return data as unknown as FinancialEntry;
}

export async function updateFinancialEntry(id: string, input: FinancialEntryInput): Promise<FinancialEntry> {
  const { data, error } = await supabase
    .from('lancamentos_financeiros')
    .update({ ...input, origem: 'manual', contribuicao_pix_id: null })
    .eq('id', id)
    .eq('origem', 'manual')
    .select(FINANCIAL_SELECT)
    .single();

  if (error) throw error;
  return data as unknown as FinancialEntry;
}

export async function cancelFinancialEntry(id: string): Promise<void> {
  const { error } = await supabase
    .from('lancamentos_financeiros')
    .update({ status: 'cancelado' })
    .eq('id', id)
    .eq('origem', 'manual');

  if (error) throw error;
}

export async function listFinancialCategories(): Promise<string[]> {
  const { data, error } = await supabase
    .from('lancamentos_financeiros')
    .select('categoria')
    .order('categoria', { ascending: true })
    .limit(1000);

  if (error) throw error;
  return Array.from(new Set((data ?? []).map((item) => item.categoria).filter(Boolean)));
}

export async function listMonthlyTithers(
  congregacaoId: string,
  month: string,
): Promise<string[]> {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return [];
  const start = `${month}-01`;
  const lastDay = new Date(Number(match[1]), Number(match[2]), 0).getDate();
  const end = `${month}-${String(lastDay).padStart(2, '0')}`;

  const { data, error } = await supabase
    .from('lancamentos_financeiros')
    .select('pessoa_id, pessoa_nome')
    .eq('congregacao_id', congregacaoId)
    .eq('tipo', 'entrada')
    .eq('status', 'confirmado')
    .in('categoria', ['Dízimo', 'Dizimo', 'dízimo', 'dizimo'])
    .gte('data_lancamento', start)
    .lte('data_lancamento', end)
    .not('pessoa_nome', 'is', null)
    .order('pessoa_nome', { ascending: true })
    .limit(5000);

  if (error) throw error;
  const people = new Map<string, string>();
  for (const item of data ?? []) {
    const name = item.pessoa_nome?.trim();
    if (!name) continue;
    people.set(item.pessoa_id ?? `nome:${name.toLocaleLowerCase('pt-BR')}`, name);
  }
  return Array.from(people.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
