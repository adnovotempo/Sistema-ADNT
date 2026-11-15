export type CommunicationType = 'informativo' | 'aviso' | 'urgente' | 'celebracao';
export type CommunicationAudience = 'todos' | 'departamento' | 'grupo';

export interface CommunicationNotice {
  id: string;
  congregacao_id: string;
  departamento_id: string | null;
  grupo_id: string | null;
  titulo: string;
  mensagem: string;
  tipo: CommunicationType;
  publico_alvo: CommunicationAudience;
  publicado_em: string;
  expira_em: string | null;
  fixado: boolean;
  ativo: boolean;
  link_url: string | null;
  link_rotulo: string | null;
  criado_por: string | null;
  atualizado_por: string | null;
  created_at: string;
  updated_at: string;
  congregacao: { id: string; nome: string; nome_curto: string | null } | null;
  departamento: { id: string; nome: string } | null;
  grupo: { id: string; nome: string } | null;
}

export interface CommunicationInput {
  congregacao_id: string;
  departamento_id: string | null;
  grupo_id: string | null;
  titulo: string;
  mensagem: string;
  tipo: CommunicationType;
  publico_alvo: CommunicationAudience;
  publicado_em: string;
  expira_em: string | null;
  fixado: boolean;
  ativo: boolean;
  link_url: string | null;
  link_rotulo: string | null;
}

export interface CommunicationFilters {
  busca?: string;
  congregacaoId?: string;
  tipo?: CommunicationType;
  publicoAlvo?: CommunicationAudience;
  situacao?: 'ativos' | 'agendados' | 'expirados' | 'arquivados';
}

export interface MemberCommunicationNotice {
  id: string;
  titulo: string;
  mensagem: string;
  tipo: CommunicationType;
  publicado_em: string;
  expira_em: string | null;
  fixado: boolean;
  link_url: string | null;
  link_rotulo: string | null;
  congregacao_nome: string;
  departamento_nome: string | null;
  grupo_nome: string | null;
}

export const COMMUNICATION_TYPE_LABELS: Record<CommunicationType, string> = {
  informativo: 'Informativo',
  aviso: 'Aviso',
  urgente: 'Urgente',
  celebracao: 'Celebração',
};

export const COMMUNICATION_AUDIENCE_LABELS: Record<CommunicationAudience, string> = {
  todos: 'Toda a congregação',
  departamento: 'Departamento específico',
  grupo: 'Grupo específico',
};
