import { supabase } from '@/lib/supabase';
import type { CongregationSettings, CongregationSettingsInput } from '@/types/configuracao';

const SETTINGS_SELECT = `
  congregacao_id, cnpj, telefone, whatsapp, email, site_url, instagram_url,
  youtube_url, slogan, horario_atendimento, observacoes, atualizado_por,
  created_at, updated_at
`;

export async function getCongregationSettings(congregacaoId: string): Promise<CongregationSettings | null> {
  const { data, error } = await supabase
    .from('configuracoes_congregacao')
    .select(SETTINGS_SELECT)
    .eq('congregacao_id', congregacaoId)
    .maybeSingle();
  if (error) throw error;
  return data as CongregationSettings | null;
}

export async function saveCongregationSettings(input: CongregationSettingsInput): Promise<CongregationSettings> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) throw authError ?? new Error('Sessão não encontrada.');
  const { data, error } = await supabase
    .from('configuracoes_congregacao')
    .upsert({ ...input, atualizado_por: authData.user.id }, { onConflict: 'congregacao_id' })
    .select(SETTINGS_SELECT)
    .single();
  if (error) throw error;
  return data as CongregationSettings;
}

export async function updateOwnDisplayName(userId: string, displayName: string): Promise<void> {
  const { error } = await supabase
    .from('usuarios_sistema')
    .update({ nome_exibicao: displayName.trim() })
    .eq('id', userId);
  if (error) throw error;
}
