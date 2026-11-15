import type { ContributionKind } from '@/types/member';

export interface FinancialEntry {
  id: string;
  congregacao_id: string;
  tipo: 'entrada' | 'saida';
  categoria: string;
  descricao: string | null;
  valor: number;
  data_lancamento: string;
  status: 'confirmado' | 'cancelado';
  origem: string;
  contribuicao_pix_id: string | null;
  pessoa_id: string | null;
  pessoa_nome: string | null;
  referencia_externa: string | null;
  forma_pagamento: FinancialPaymentMethod | null;
  observacoes: string | null;
  criado_por: string | null;
  created_at: string;
  congregacao: {
    id: string;
    nome: string;
    nome_curto: string | null;
  } | null;
  contribuicao: {
    id: string;
    tipo: ContributionKind;
    txid: string;
  } | null;
}

export interface FinancialFilters {
  congregacaoId?: string;
  dataInicio?: string;
  dataFim?: string;
  categoria?: string;
  pessoaId?: string;
  tipo?: FinancialEntryKind;
  status?: FinancialEntryStatus;
  origem?: 'manual' | 'pix_portal_membro';
}

export type FinancialEntryKind = 'entrada' | 'saida';
export type FinancialEntryStatus = 'confirmado' | 'cancelado';
export type FinancialPaymentMethod = 'dinheiro' | 'pix' | 'transferencia' | 'cartao' | 'boleto' | 'outro';

export interface FinancialEntryInput {
  congregacao_id: string;
  tipo: FinancialEntryKind;
  categoria: string;
  descricao: string | null;
  valor: number;
  data_lancamento: string;
  forma_pagamento: FinancialPaymentMethod | null;
  pessoa_id: string | null;
  pessoa_nome: string | null;
  observacoes: string | null;
  status?: FinancialEntryStatus;
}

export const FINANCIAL_PAYMENT_LABELS: Record<FinancialPaymentMethod, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  transferencia: 'Transferência',
  cartao: 'Cartão',
  boleto: 'Boleto',
  outro: 'Outro',
};
