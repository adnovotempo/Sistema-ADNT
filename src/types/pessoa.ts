export type PessoaStatus = 'ativo' | 'inativo' | 'transferido' | 'falecido';
export type PessoaEstadoCivil = 'casado' | 'nao_casado';
export type PessoaPapelFamilia = 'pai' | 'mae' | 'filho';

export interface Pessoa {
  dados_nao_aplicaveis?: string[];
  id: string;
  familia_id: string | null;
  congregacao_id: string;
  nome_completo: string;
  nome_preferencial: string | null;
  data_nascimento: string | null;
  sexo: string | null;
  estado_civil: PessoaEstadoCivil | null;
  conjuge_convertido: boolean | null;
  conjuge_id: string | null;
  pai_id?: string | null;
  mae_id?: string | null;
  cpf: string | null;
  rg: string | null;
  telefone: string | null;
  whatsapp: string | null;
  email: string | null;
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
  data_cadastro: string;
  data_batismo: string | null;
  batizado_aguas: boolean;
  dons_musicais: string[];
  instrumento_musical: string | null;
  cargos_eclesiasticos: string[];
  cargos_administrativos: string[];
  status: PessoaStatus;
  foto_url: string | null;
  observacoes: string | null;
  papel_familia: PessoaPapelFamilia | null;
  /** Preenchido quando o cadastro foi arquivado (não excluído). */
  arquivado_em?: string | null;
  motivo_arquivamento?: string | null;
  created_at: string;
  updated_at: string;
}

export type PessoaCreateInput = Omit<Pessoa, 'id' | 'created_at' | 'updated_at' | 'arquivado_em' | 'motivo_arquivamento'>;
export type PessoaUpdateInput = Partial<PessoaCreateInput>;

export interface PessoaCongregacaoResumo {
  id: string;
  nome: string;
  nome_curto: string | null;
}

export interface PessoaFamiliaResumo {
  id: string;
  nome: string;
}

export interface PessoaConjugeResumo {
  id: string;
  nome_completo: string;
  nome_preferencial: string | null;
}

export interface PessoaListItem extends Pessoa {
  congregacao: PessoaCongregacaoResumo | null;
  familia: PessoaFamiliaResumo | null;
  conjuge: PessoaConjugeResumo | null;
  pai?: PessoaConjugeResumo | null;
  mae?: PessoaConjugeResumo | null;
}

export interface PessoaListFilters {
  busca?: string;
  status?: PessoaStatus | '';
  congregacaoId?: string;
  familiaId?: string;
  /** Lista só os cadastros arquivados. Sem isso, eles ficam de fora. */
  arquivados?: boolean;
  pagina?: number;
  porPagina?: number;
}

export interface PessoaListResult {
  items: PessoaListItem[];
  total: number;
  pagina: number;
  porPagina: number;
}

export interface PessoaSelectOption {
  id: string;
  congregacao_id: string;
  nome_completo: string;
  status: PessoaStatus;
  familia_id?: string | null;
  papel_familia?: PessoaPapelFamilia | null;
}

export const PESSOA_STATUS_LABELS: Record<PessoaStatus, string> = {
  ativo: 'Ativo',
  inativo: 'Inativo',
  transferido: 'Transferido',
  falecido: 'Falecido',
};

export const PESSOA_ESTADO_CIVIL_LABELS: Record<PessoaEstadoCivil, string> = {
  casado: 'Casado(a)',
  nao_casado: 'Não casado(a)',
};

export const PESSOA_PAPEL_FAMILIA_LABELS: Record<PessoaPapelFamilia, string> = {
  pai: 'Pai',
  mae: 'Mãe',
  filho: 'Filho(a)',
};
