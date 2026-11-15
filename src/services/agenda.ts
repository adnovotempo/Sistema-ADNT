import { supabase } from '@/lib/supabase';
import type { AgendaEvent, AgendaEventInput, AgendaFilters, PublicAgendaEvent } from '@/types/agenda';

const AGENDA_SELECT = `
  id, congregacao_id, departamento_id, grupo_id, responsavel_pessoa_id,
  titulo, tipo, descricao, local, data_inicio, data_fim, dia_inteiro,
  status, publico, destaque, observacoes, criado_por, atualizado_por,
  created_at, updated_at,
  congregacao:congregacoes(id, nome, nome_curto),
  departamento:departamentos(id, nome),
  grupo:grupos(id, nome),
  responsavel:pessoas!agenda_eventos_responsavel_pessoa_id_fkey(id, nome_completo, telefone, whatsapp)
`;

export async function listAgendaEvents(filters: AgendaFilters = {}): Promise<AgendaEvent[]> {
  let query = supabase
    .from('agenda_eventos')
    .select(AGENDA_SELECT)
    .order('data_inicio', { ascending: true })
    .limit(5000);

  if (filters.congregacaoId) query = query.eq('congregacao_id', filters.congregacaoId);
  if (filters.dataInicio) query = query.gte('data_fim', filters.dataInicio);
  if (filters.dataFim) query = query.lte('data_inicio', filters.dataFim);
  if (filters.tipo) query = query.eq('tipo', filters.tipo);
  if (filters.status) query = query.eq('status', filters.status);
  const search = filters.busca?.trim().replace(/[,()%_]/g, '');
  if (search) query = query.or(`titulo.ilike.%${search}%,descricao.ilike.%${search}%,local.ilike.%${search}%`);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as AgendaEvent[];
}

export async function getAgendaEventById(id: string): Promise<AgendaEvent | null> {
  const { data, error } = await supabase
    .from('agenda_eventos')
    .select(AGENDA_SELECT)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as AgendaEvent | null;
}

export async function createAgendaEvent(input: AgendaEventInput): Promise<AgendaEvent> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw authError ?? new Error('Sessão não encontrada.');
  const { data, error } = await supabase
    .from('agenda_eventos')
    .insert({ ...input, criado_por: authData.user.id, atualizado_por: authData.user.id })
    .select(AGENDA_SELECT)
    .single();
  if (error) throw error;
  return data as unknown as AgendaEvent;
}

export async function updateAgendaEvent(id: string, input: AgendaEventInput): Promise<AgendaEvent> {
  const { data, error } = await supabase
    .from('agenda_eventos')
    .update(input)
    .eq('id', id)
    .select(AGENDA_SELECT)
    .single();
  if (error) throw error;
  return data as unknown as AgendaEvent;
}

export async function cancelAgendaEvent(id: string): Promise<void> {
  const { error } = await supabase.from('agenda_eventos').update({ status: 'cancelado' }).eq('id', id);
  if (error) throw error;
}

export async function deleteAgendaEvent(id: string): Promise<void> {
  const { error } = await supabase.from('agenda_eventos').delete().eq('id', id);
  if (error) throw error;
}

export async function listPublicAgendaEvents(start?: string, end?: string, limit = 100): Promise<PublicAgendaEvent[]> {
  const { data, error } = await supabase.rpc('listar_agenda_publica', {
    p_inicio: start ?? new Date().toISOString(),
    p_fim: end ?? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
    p_limite: limit,
  });
  if (error) throw error;
  return (data ?? []) as PublicAgendaEvent[];
}
