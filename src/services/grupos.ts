import { supabase } from '@/lib/supabase';
import type { Group, GroupInput, OrganizationMember } from '@/types/organizacao';

const GROUP_SELECT = `
  id, congregacao_id, departamento_id, nome, descricao, ativo, created_at, updated_at,
  congregacao:congregacoes(id, nome, nome_curto),
  membros:pessoa_grupos(id, ativo)
`;

export async function listGroups(congregacaoId?: string): Promise<Group[]> {
  let query = supabase.from('grupos').select(GROUP_SELECT).order('nome', { ascending: true });
  if (congregacaoId) query = query.eq('congregacao_id', congregacaoId);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as Group[];
}

export async function getGroupById(id: string): Promise<Group | null> {
  const { data, error } = await supabase
    .from('grupos')
    .select(GROUP_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data as unknown as Group | null;
}

export async function createGroup(input: GroupInput): Promise<Group> {
  const { data, error } = await supabase
    .from('grupos')
    .insert({ ...input, departamento_id: null })
    .select(GROUP_SELECT)
    .single();

  if (error) throw error;
  return data as unknown as Group;
}

export async function updateGroup(id: string, input: GroupInput): Promise<Group> {
  const { data, error } = await supabase
    .from('grupos')
    .update({ ...input, departamento_id: null })
    .eq('id', id)
    .select(GROUP_SELECT)
    .single();

  if (error) throw error;
  return data as unknown as Group;
}

export async function deleteGroup(id: string): Promise<void> {
  const { error } = await supabase.from('grupos').delete().eq('id', id);
  if (error) throw error;
}

export async function listGroupMembers(grupoId: string): Promise<OrganizationMember[]> {
  const { data, error } = await supabase
    .from('pessoa_grupos')
    .select(`
      id, pessoa_id, funcao, data_entrada, ativo,
      pessoa:pessoas(id, nome_completo, telefone, whatsapp, email, foto_url, status)
    `)
    .eq('grupo_id', grupoId)
    .eq('ativo', true)
    .order('data_entrada', { ascending: false });

  if (error) throw error;
  const items = (data ?? []) as unknown as OrganizationMember[];
  return items.sort((a, b) => (a.pessoa?.nome_completo ?? '').localeCompare(b.pessoa?.nome_completo ?? '', 'pt-BR'));
}

export async function addGroupMember(grupoId: string, pessoaId: string, funcao?: string): Promise<void> {
  const { error } = await supabase.rpc('vincular_pessoa_grupo', {
    p_grupo_id: grupoId,
    p_pessoa_id: pessoaId,
    p_funcao: funcao?.trim() || null,
  });
  if (error) throw error;
}

export async function removeGroupMember(vinculoId: string): Promise<void> {
  const { error } = await supabase
    .from('pessoa_grupos')
    .update({ ativo: false, data_saida: new Date().toISOString().slice(0, 10) })
    .eq('id', vinculoId);

  if (error) throw error;
}
