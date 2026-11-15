import { supabase } from '@/lib/supabase';
import type { Permissao, PersonAdministrativeAccess, UsuarioSistema } from '@/types/usuario';

export const PRINCIPAL_ADMIN_EMAIL = 'adnovotempo019@gmail.com';

export async function ensurePrincipalAdministratorAccess(): Promise<void> {
  const { data, error } = await supabase.rpc('garantir_administrador_principal_atual');

  if (error) throw error;
  if (data !== true) {
    throw new Error('A sessão atual não corresponde ao Administrador Geral principal.');
  }
}

export async function getUsuarioSistema(
  userId: string,
): Promise<UsuarioSistema | null> {
  const { data, error } = await supabase
    .from('usuarios_sistema')
    .select(
      'id, pessoa_id, nome_exibicao, role, scope, congregacao_id, departamento_id, grupo_id, ativo',
    )
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return (data as UsuarioSistema | null) ?? null;
}

export async function getPermissoesUsuario(
  userId: string,
): Promise<Permissao[]> {
  const { data, error } = await supabase
    .from('usuario_permissoes')
    .select(
      'permissao_id, permitido, permissoes(id, codigo, nome, descricao, modulo)',
    )
    .eq('usuario_id', userId)
    .eq('permitido', true);

  if (error) {
    throw error;
  }

  const permissoes: Permissao[] = (data ?? [])
    .map((row) => row.permissoes as unknown as Permissao | null)
    .filter((p): p is Permissao => p !== null);

  return permissoes;
}

export async function listPermissionCatalog(): Promise<Permissao[]> {
  const { data, error } = await supabase
    .from('permissoes')
    .select('id, codigo, nome, descricao, modulo')
    .order('modulo')
    .order('nome');

  if (error) throw error;
  return (data ?? []) as Permissao[];
}

export async function getPersonAdministrativeAccess(
  pessoaId: string,
): Promise<PersonAdministrativeAccess> {
  const { data, error } = await supabase.rpc('obter_acesso_administrativo_pessoa', {
    p_pessoa_id: pessoaId,
  });

  if (error) throw error;
  return data as PersonAdministrativeAccess;
}

export async function savePersonAdministrativeAccess(
  pessoaId: string,
  permissionCodes: string[],
  ativo: boolean,
): Promise<PersonAdministrativeAccess> {
  const { data, error } = await supabase.rpc('configurar_acesso_administrativo_pessoa', {
    p_pessoa_id: pessoaId,
    p_permissoes: permissionCodes,
    p_ativo: ativo,
  });

  if (error) throw error;
  return data as PersonAdministrativeAccess;
}
