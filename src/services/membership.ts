import { supabase } from '@/lib/supabase';
import type { MemberCard, PreRegistration, UserNotification } from '@/types/membership';

export async function sendPublicPreRegistration(data: Record<string, unknown>, photo: string | null = null): Promise<{ id: string; photoSaved: boolean }> {
  if (photo) {
    const { data: id, error } = await supabase.rpc('enviar_pre_cadastro_membro_com_foto', { p_dados: data, p_foto: photo });
    if (!error) return { id: id as string, photoSaved: true };
    // PGRST202: a migração da foto ainda não foi aplicada. O cadastro segue sem
    // ela e o formulário avisa a pessoa.
    if (error.code !== 'PGRST202') throw error;
  }
  const { data: id, error } = await supabase.rpc('enviar_pre_cadastro_membro', { p_dados: data });
  if (error) throw error;
  return { id: id as string, photoSaved: !photo };
}

export async function listPreRegistrations(congregacaoId?: string, status = 'pendente'): Promise<PreRegistration[]> {
  let query = supabase.from('pre_cadastros_membros').select('*, congregacao:congregacoes(id, nome, nome_curto)').eq('status', status).order('created_at', { ascending: false });
  if (congregacaoId) query = query.eq('congregacao_id', congregacaoId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as PreRegistration[];
}

export async function evaluatePreRegistration(id: string, action: 'aprovar' | 'rejeitar', observation?: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('avaliar_pre_cadastro_membro', { p_id: id, p_acao: action, p_observacao: observation ?? null });
  if (error) throw error;
  return data as string | null;
}

const CARD_COLUMNS = `
    *, pessoa:pessoas(
      id, nome_completo, nome_preferencial, foto_url, cpf, rg,
      data_nascimento, sexo, telefone, whatsapp, email,
      endereco, numero, complemento, bairro, cidade, estado,
      data_batismo, batizado_aguas, cargos_eclesiasticos, cargos_administrativos
    ),
    congregacao:congregacoes(id, nome, nome_curto)
  `;

export async function listMemberCards(congregacaoId?: string): Promise<MemberCard[]> {
  let query = supabase.from('cartoes_membro').select(CARD_COLUMNS).order('created_at', { ascending: false });
  if (congregacaoId) query = query.eq('congregacao_id', congregacaoId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as MemberCard[];
}

/** Cartões emitidos e dentro da validade das pessoas informadas. */
export async function listValidCardsOfPeople(personIds: string[]): Promise<MemberCard[]> {
  if (!personIds.length) return [];
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const { data, error } = await supabase.from('cartoes_membro').select(CARD_COLUMNS).in('pessoa_id', personIds).eq('status', 'emitido').gte('valido_ate', today);
  if (error) throw error;
  return (data ?? []) as unknown as MemberCard[];
}

export async function getOwnMemberCard(personId: string): Promise<MemberCard | null> {
  const { data, error } = await supabase.from('cartoes_membro')
    .select(CARD_COLUMNS)
    .eq('pessoa_id', personId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as MemberCard | null;
}

export async function issueMemberCard(personId: string): Promise<MemberCard> {
  const { data, error } = await supabase.rpc('emitir_cartao_membro', { p_pessoa_id: personId });
  if (error) throw error;
  return data as MemberCard;
}

export async function processCardAlerts(): Promise<void> {
  const { error } = await supabase.rpc('processar_alertas_cartoes');
  if (error) throw error;
}

export async function listOwnNotifications(limit = 30): Promise<UserNotification[]> {
  const { data, error } = await supabase.from('notificacoes_usuario').select('*').order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []) as UserNotification[];
}

export async function markNotificationRead(id: string): Promise<void> {
  const { error } = await supabase.from('notificacoes_usuario').update({ lida_em: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}
