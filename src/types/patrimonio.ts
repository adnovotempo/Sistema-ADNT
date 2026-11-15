export type PatrimonyStatus = 'ativo' | 'manutencao' | 'emprestado' | 'baixado';
export type PatrimonyCondition = 'excelente' | 'bom' | 'regular' | 'ruim' | 'inservivel';
export type PatrimonyAcquisition = 'compra' | 'doacao' | 'transferencia' | 'outro';
export type PatrimonyMovementType = 'cadastro' | 'atualizacao' | 'transferencia' | 'manutencao' | 'retorno' | 'emprestimo' | 'baixa' | 'reativacao';

export interface PatrimonyItem {
  id: string;
  congregacao_id: string;
  codigo: string;
  nome: string;
  categoria: string;
  descricao: string | null;
  marca: string | null;
  modelo: string | null;
  numero_serie: string | null;
  data_aquisicao: string | null;
  valor_aquisicao: number | null;
  forma_aquisicao: PatrimonyAcquisition;
  fornecedor: string | null;
  nota_fiscal: string | null;
  localizacao: string | null;
  responsavel_pessoa_id: string | null;
  estado_conservacao: PatrimonyCondition;
  status: PatrimonyStatus;
  data_baixa: string | null;
  motivo_baixa: string | null;
  observacoes: string | null;
  criado_por: string | null;
  atualizado_por: string | null;
  created_at: string;
  updated_at: string;
  congregacao: { id: string; nome: string; nome_curto: string | null } | null;
  responsavel: { id: string; nome_completo: string; telefone: string | null; whatsapp: string | null } | null;
}

export interface PatrimonyInput {
  congregacao_id: string;
  codigo: string;
  nome: string;
  categoria: string;
  descricao: string | null;
  marca: string | null;
  modelo: string | null;
  numero_serie: string | null;
  data_aquisicao: string | null;
  valor_aquisicao: number | null;
  forma_aquisicao: PatrimonyAcquisition;
  fornecedor: string | null;
  nota_fiscal: string | null;
  localizacao: string | null;
  responsavel_pessoa_id: string | null;
  estado_conservacao: PatrimonyCondition;
  status: PatrimonyStatus;
  data_baixa: string | null;
  motivo_baixa: string | null;
  observacoes: string | null;
}

export interface PatrimonyFilters {
  busca?: string;
  congregacaoId?: string;
  categoria?: string;
  status?: PatrimonyStatus;
  estado?: PatrimonyCondition;
}

export interface PatrimonyMovement {
  id: string;
  patrimonio_item_id: string;
  tipo: PatrimonyMovementType;
  data_movimentacao: string;
  status_anterior: PatrimonyStatus | null;
  status_novo: PatrimonyStatus | null;
  estado_anterior: PatrimonyCondition | null;
  estado_novo: PatrimonyCondition | null;
  localizacao_anterior: string | null;
  localizacao_nova: string | null;
  responsavel_anterior_id: string | null;
  responsavel_novo_id: string | null;
  observacoes: string | null;
  responsavel_anterior: { id: string; nome_completo: string } | null;
  responsavel_novo: { id: string; nome_completo: string } | null;
}

export const PATRIMONY_STATUS_LABELS: Record<PatrimonyStatus, string> = {
  ativo: 'Ativo',
  manutencao: 'Em manutenção',
  emprestado: 'Emprestado',
  baixado: 'Baixado',
};

export const PATRIMONY_CONDITION_LABELS: Record<PatrimonyCondition, string> = {
  excelente: 'Excelente',
  bom: 'Bom',
  regular: 'Regular',
  ruim: 'Ruim',
  inservivel: 'Inservível',
};

export const PATRIMONY_ACQUISITION_LABELS: Record<PatrimonyAcquisition, string> = {
  compra: 'Compra',
  doacao: 'Doação',
  transferencia: 'Transferência',
  outro: 'Outro',
};

export const PATRIMONY_MOVEMENT_LABELS: Record<PatrimonyMovementType, string> = {
  cadastro: 'Cadastro',
  atualizacao: 'Atualização',
  transferencia: 'Transferência',
  manutencao: 'Envio para manutenção',
  retorno: 'Retorno da manutenção',
  emprestimo: 'Empréstimo',
  baixa: 'Baixa',
  reativacao: 'Reativação',
};
