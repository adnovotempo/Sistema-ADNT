export type ContributionKind = 'dizimo' | 'oferta' | 'contribuicao' | 'loja';
export type PixContributionStatus = 'criando' | 'aguardando_pagamento' | 'pago' | 'expirado' | 'cancelado' | 'erro';

export interface MemberPerson {
  data_nascimento?: string | null;
  sexo?: string | null;
  cpf?: string | null;
  rg?: string | null;
  whatsapp?: string | null;
  cep?: string | null;
  endereco?: string | null;
  numero?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  estado?: string | null;
  dados_nao_aplicaveis?: string[];
  id: string;
  congregacao_id: string;
  nome_completo: string;
  nome_preferencial: string | null;
  foto_url: string | null;
  email: string | null;
  telefone: string | null;
  congregacao: {
    id: string;
    nome: string;
    nome_curto: string | null;
  } | null;
}

export interface MemberProfile {
  auth_user_id: string;
  pessoa_id: string;
  ativo: boolean;
  pessoa: MemberPerson;
}

export type MemberAccessStatus = 'idle' | 'loading' | 'authorized' | 'unauthorized' | 'error';

export interface MemberContextValue {
  profile: MemberProfile | null;
  accessStatus: MemberAccessStatus;
  resolvedUserId: string | null;
  refresh: () => Promise<void>;
}

export interface PixContribution {
  id: string;
  membro_auth_user_id: string | null;
  pessoa_id: string | null;
  pessoa_nome: string;
  congregacao_id: string;
  tipo: ContributionKind;
  valor_solicitado: number;
  valor_recebido: number | null;
  txid: string;
  status: PixContributionStatus;
  pix_copia_cola: string | null;
  location: string | null;
  expira_em: string | null;
  pago_em: string | null;
  end_to_end_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PixChargeResult {
  contribution: PixContribution;
  qrCodeDataUrl: string;
}

export interface MemberPortalAccess {
  auth_user_id: string;
  pessoa_id: string;
  ativo: boolean;
  created_at: string;
}

export const CONTRIBUTION_KIND_LABELS: Record<ContributionKind, string> = {
  dizimo: 'Dízimo',
  oferta: 'Oferta',
  contribuicao: 'Contribuição',
  loja: 'Loja',
};

export const PIX_STATUS_LABELS: Record<PixContributionStatus, string> = {
  criando: 'Criando cobrança',
  aguardando_pagamento: 'Aguardando pagamento',
  pago: 'Pago',
  expirado: 'Expirado',
  cancelado: 'Cancelado',
  erro: 'Erro na cobrança',
};

export interface MemberContributionRecord {
  id: string;
  origem: 'pix' | 'lancamento';
  tipo: ContributionKind;
  categoria: string | null;
  valor: number;
  status: PixContributionStatus;
  data: string;
  data_lancamento: string | null;
  expira_em: string | null;
  pix_id: string | null;
}
