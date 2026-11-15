export interface Permissao {
  id: string;
  codigo: string;
  nome: string;
  descricao: string | null;
  modulo: string;
}

export interface UsuarioSistema {
  id: string;
  pessoa_id: string | null;
  nome_exibicao: string | null;
  role: UserRole;
  scope: UserScope;
  congregacao_id: string | null;
  departamento_id: string | null;
  grupo_id: string | null;
  ativo: boolean;
}

export interface PersonAdministrativeAccess {
  possui_conta: boolean;
  usuario_id: string | null;
  acesso_configurado: boolean;
  ativo: boolean;
  role: UserRole;
  scope: UserScope;
  congregacao_id: string | null;
  protegido: boolean;
  permissoes: string[];
}

export type UserRole =
  | 'secretaria_geral'
  | 'secretaria_congregacao'
  | 'tesouraria_geral'
  | 'tesouraria_congregacao'
  | 'pastor'
  | 'lider'
  | 'usuario';

export type UserScope = 'global' | 'congregation' | 'department' | 'group';

export type AdministrativeAccessStatus =
  | 'idle'
  | 'loading'
  | 'authorized'
  | 'unauthorized'
  | 'error';

export interface CurrentUserContextValue {
  usuario: UsuarioSistema | null;
  permissoes: Permissao[];
  permissaoCodes: string[];
  accessStatus: AdministrativeAccessStatus;
  resolvedUserId: string | null;
  error: string | null;
  refresh: () => Promise<void>;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  secretaria_geral: 'Secretaria Geral',
  secretaria_congregacao: 'Secretaria da Congregação',
  tesouraria_geral: 'Tesouraria Geral',
  tesouraria_congregacao: 'Tesouraria da Congregação',
  pastor: 'Pastor',
  lider: 'Líder',
  usuario: 'Usuário',
};
