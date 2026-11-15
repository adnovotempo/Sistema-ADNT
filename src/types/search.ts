export type DashboardSearchCategory =
  | 'Navegação'
  | 'Pessoas'
  | 'Famílias'
  | 'Departamentos'
  | 'Grupos'
  | 'Louvor'
  | 'Coral'
  | 'Pré-cadastros'
  | 'Cartões'
  | 'EBD'
  | 'Patrimônio'
  | 'Agenda'
  | 'Comunicação'
  | 'Documentos'
  | 'Financeiro';

export interface DashboardSearchResult {
  id: string;
  category: DashboardSearchCategory;
  title: string;
  description: string;
  path: string;
}
