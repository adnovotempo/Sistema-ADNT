export type DocumentStatus = 'ativo' | 'arquivado';

export interface ChurchDocument {
  id: string;
  congregacao_id: string;
  departamento_id: string | null;
  grupo_id: string | null;
  titulo: string;
  categoria: string;
  descricao: string | null;
  numero_documento: string | null;
  data_documento: string | null;
  validade_em: string | null;
  status: DocumentStatus;
  storage_path: string;
  nome_arquivo: string;
  mime_type: string;
  tamanho_bytes: number;
  criado_por: string | null;
  atualizado_por: string | null;
  created_at: string;
  updated_at: string;
  congregacao: { id: string; nome: string; nome_curto: string | null } | null;
  departamento: { id: string; nome: string } | null;
  grupo: { id: string; nome: string } | null;
}

export interface DocumentMetadataInput {
  congregacao_id: string;
  departamento_id: string | null;
  grupo_id: string | null;
  titulo: string;
  categoria: string;
  descricao: string | null;
  numero_documento: string | null;
  data_documento: string | null;
  validade_em: string | null;
  status: DocumentStatus;
}

export interface DocumentFilters {
  busca?: string;
  congregacaoId?: string;
  categoria?: string;
  status?: DocumentStatus;
  validade?: 'validos' | 'vence_30_dias' | 'vencidos' | 'sem_validade';
}

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  ativo: 'Ativo',
  arquivado: 'Arquivado',
};

export const DEFAULT_DOCUMENT_CATEGORIES = [
  'Ata',
  'Certificado',
  'Contrato',
  'Estatuto',
  'Fiscal',
  'Licença',
  'Ofício',
  'Relatório',
  'Outro',
] as const;
