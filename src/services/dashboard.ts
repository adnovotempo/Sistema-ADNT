import { supabase } from '@/lib/supabase';
import type { Pessoa } from '@/types/pessoa';
import type { MemberCard } from '@/types/membership';

export type DashboardPerson = Pick<Pessoa, 'id' | 'nome_completo' | 'nome_preferencial' | 'whatsapp' | 'telefone' | 'data_nascimento' | 'data_cadastro' | 'status'>;
export type DashboardCard = Pick<MemberCard, 'id' | 'pessoa_id' | 'numero' | 'valido_ate' | 'status' | 'created_at'>;
export interface DashboardFinanceEntry { id: string; tipo: 'entrada' | 'saida'; valor: number; data_lancamento: string }
export interface DashboardClass { id: string; nome: string; matriculas: { count: number }[] }

// Select only dashboard fields; every page uses the signed-in client's existing RLS.
// Use a stable order and continue until exhausted, including churches with >1,000 records.
export async function loadDashboardPeople(congregation: string): Promise<DashboardPerson[]> {
  const rows: DashboardPerson[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from('pessoas')
      .select('id,nome_completo,nome_preferencial,whatsapp,telefone,data_nascimento,data_cadastro,status')
      .eq('congregacao_id', congregation).order('id').range(offset, offset + 499);
    if (error) throw error;
    rows.push(...(data ?? []) as DashboardPerson[]);
    if (!data || data.length < 500) return rows;
  }
}

export async function loadDashboardCards(congregation: string): Promise<DashboardCard[]> {
  const rows: DashboardCard[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from('cartoes_membro')
      .select('id,pessoa_id,numero,valido_ate,status,created_at')
      .eq('congregacao_id', congregation)
      .order('created_at', { ascending: false }).order('id').range(offset, offset + 499);
    if (error) throw error;
    rows.push(...(data ?? []) as DashboardCard[]);
    if (!data || data.length < 500) return rows;
  }
}

export async function loadDashboardFinance(congregation: string, start: string, end: string): Promise<DashboardFinanceEntry[]> {
  const rows: DashboardFinanceEntry[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from('lancamentos_financeiros')
      .select('id,tipo,valor,data_lancamento').eq('congregacao_id', congregation).eq('status', 'confirmado')
      .gte('data_lancamento', start).lte('data_lancamento', end)
      .order('id').range(offset, offset + 499);
    if (error) throw error;
    rows.push(...(data ?? []) as DashboardFinanceEntry[]);
    if (!data || data.length < 500) return rows;
  }
}

export async function loadDashboardClasses(congregation: string): Promise<DashboardClass[]> {
  const rows: DashboardClass[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from('ensino_turmas')
      .select('id,nome,matriculas:ensino_matriculas(count)')
      .eq('matriculas.status', 'ativa')
      .eq('congregacao_id', congregation).eq('tipo', 'ebd').eq('status', 'ativa')
      .order('id').range(offset, offset + 499);
    if (error) throw error;
    rows.push(...(data ?? []) as unknown as DashboardClass[]);
    if (!data || data.length < 500) return rows;
  }
}

export async function loadDashboardPending(congregation: string): Promise<number> {
  const { count, error } = await supabase.from('pre_cadastros_membros')
    .select('id', { count: 'exact', head: true }).eq('congregacao_id', congregation).eq('status', 'pendente');
  if (error) throw error;
  return count ?? 0;
}
