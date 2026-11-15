import { supabase } from '@/lib/supabase';
import type {
  CommunicationFilters,
  CommunicationInput,
  CommunicationNotice,
  MemberCommunicationNotice,
} from '@/types/comunicacao';

const COMMUNICATION_SELECT = `
  id, congregacao_id, departamento_id, grupo_id, titulo, mensagem, tipo,
  publico_alvo, publicado_em, expira_em, fixado, ativo, link_url, link_rotulo,
  criado_por, atualizado_por, created_at, updated_at,
  congregacao:congregacoes(id, nome, nome_curto),
  departamento:departamentos(id, nome),
  grupo:grupos(id, nome)
`;

export async function listCommunicationNotices(filters: CommunicationFilters = {}): Promise<CommunicationNotice[]> {
  let query = supabase
    .from('comunicados')
    .select(COMMUNICATION_SELECT)
    .order('fixado', { ascending: false })
    .order('publicado_em', { ascending: false })
    .limit(1000);

  if (filters.congregacaoId) query = query.eq('congregacao_id', filters.congregacaoId);
  if (filters.tipo) query = query.eq('tipo', filters.tipo);
  if (filters.publicoAlvo) query = query.eq('publico_alvo', filters.publicoAlvo);
  const now = new Date().toISOString();
  if (filters.situacao === 'ativos') query = query.eq('ativo', true).lte('publicado_em', now).or(`expira_em.is.null,expira_em.gt.${now}`);
  if (filters.situacao === 'agendados') query = query.eq('ativo', true).gt('publicado_em', now);
  if (filters.situacao === 'expirados') query = query.eq('ativo', true).not('expira_em', 'is', null).lte('expira_em', now);
  if (filters.situacao === 'arquivados') query = query.eq('ativo', false);
  const search = filters.busca?.trim().replace(/[,()%_]/g, '');
  if (search) query = query.or(`titulo.ilike.%${search}%,mensagem.ilike.%${search}%`);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as CommunicationNotice[];
}

export async function getCommunicationNoticeById(id: string): Promise<CommunicationNotice | null> {
  const { data, error } = await supabase.from('comunicados').select(COMMUNICATION_SELECT).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as CommunicationNotice | null;
}

export async function createCommunicationNotice(input: CommunicationInput): Promise<CommunicationNotice> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw authError ?? new Error('Sessão não encontrada.');
  const { data, error } = await supabase
    .from('comunicados')
    .insert({ ...input, criado_por: authData.user.id, atualizado_por: authData.user.id })
    .select(COMMUNICATION_SELECT)
    .single();
  if (error) throw error;
  return data as unknown as CommunicationNotice;
}

export async function updateCommunicationNotice(id: string, input: CommunicationInput): Promise<CommunicationNotice> {
  const { data, error } = await supabase.from('comunicados').update(input).eq('id', id).select(COMMUNICATION_SELECT).single();
  if (error) throw error;
  return data as unknown as CommunicationNotice;
}

export async function archiveCommunicationNotice(id: string): Promise<void> {
  const { error } = await supabase.from('comunicados').update({ ativo: false }).eq('id', id);
  if (error) throw error;
}

export async function dispatchCommunicationPushNotifications(communicationId: string): Promise<void> {
  const { error } = await supabase.functions.invoke('send-card-expiry-notifications', {
    body: { comunicadoId: communicationId },
  });
  if (error) throw error;
}

export async function listMemberCommunicationNotices(limit = 20): Promise<MemberCommunicationNotice[]> {
  const { data, error } = await supabase.rpc('listar_comunicados_membro', { p_limite: limit });
  if (error) throw error;
  return (data ?? []) as MemberCommunicationNotice[];
}
