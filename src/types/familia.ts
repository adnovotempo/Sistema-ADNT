export interface Familia {
  codigo: number;
  id: string;
  nome: string;
  observacoes: string | null;
  created_at: string;
  updated_at: string;
}

export type FamiliaCreateInput = Pick<Familia, 'nome' | 'observacoes'>;
export type FamiliaUpdateInput = Partial<FamiliaCreateInput>;

export interface FamiliaListFilters {
  busca?: string;
  pagina?: number;
  porPagina?: number;
}

export interface FamiliaListResult {
  items: Familia[];
  total: number;
  pagina: number;
  porPagina: number;
}

export interface FamiliaMemberOption {
  id: string;
  congregacao_id: string;
  nome_completo: string;
  status: 'ativo' | 'inativo' | 'transferido' | 'falecido';
  familia_id: string | null;
  papel_familia: import('@/types/pessoa').PessoaPapelFamilia | null;
}
