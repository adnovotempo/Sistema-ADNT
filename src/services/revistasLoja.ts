import { supabase } from '@/lib/supabase';

export type MagazineAgeGroup = 'adulto' | 'jovens' | 'juvenil' | 'adolescente' | 'pre_adolescente' | 'primarios' | 'jardim_infancia' | 'maternal' | 'geral';

export const MAGAZINE_AGE_GROUPS: { id: MagazineAgeGroup; label: string }[] = [
  { id: 'adulto', label: 'Adulto' },
  { id: 'jovens', label: 'Jovens' },
  { id: 'juvenil', label: 'Juvenil' },
  { id: 'adolescente', label: 'Adolescente' },
  { id: 'pre_adolescente', label: 'Pré-Adolescente' },
  { id: 'primarios', label: 'Primários' },
  { id: 'jardim_infancia', label: 'Jardim de Infância' },
  { id: 'maternal', label: 'Maternal' },
  { id: 'geral', label: 'Geral / Secretaria' },
];
export const MAGAZINE_AGE_LABELS = Object.fromEntries(MAGAZINE_AGE_GROUPS.map((item) => [item.id, item.label])) as Record<MagazineAgeGroup, string>;

/** Sugestões de tipo; o campo aceita outros. "Professor" no nome indica o material de quem ensina. */
export const MAGAZINE_KINDS = ['Aluno', 'Professor', 'Aluno Ampliada', 'Professor Ampliada', 'Livro de apoio', 'Visuais do Professor', 'Secretaria'];

export interface StoreMagazine {
  id: string;
  nome: string;
  faixa_etaria: MagazineAgeGroup;
  tipo: string;
  valor_compra_centavos: number;
  valor_venda_centavos: number;
  ativo: boolean;
  turmas: { id: string; nome: string }[];
}

export interface StoreMagazineCatalog {
  pode_editar: boolean;
  revistas: StoreMagazine[];
  turmas: { id: string; nome: string }[];
}

export interface StoreMagazineInput {
  nome: string;
  faixa_etaria: MagazineAgeGroup;
  tipo: string;
  valor_compra_centavos: number;
  valor_venda_centavos: number;
  ativo: boolean;
  turmas: string[];
}

export async function loadStoreMagazines(congregacaoId: string): Promise<StoreMagazineCatalog> {
  const { data, error } = await supabase.rpc('listar_revistas_loja', { p_congregacao: congregacaoId });
  if (error) throw error;
  return data as StoreMagazineCatalog;
}

export async function saveStoreMagazine(congregacaoId: string, id: string | null, input: StoreMagazineInput): Promise<string> {
  const { data, error } = await supabase.rpc('salvar_revista_loja', { p_id: id, p_dados: { ...input, congregacao_id: congregacaoId } });
  if (error) throw error;
  return data as string;
}

/** "excluida" ou "desativada" (quando já houve pedido dela). */
export async function deleteStoreMagazine(id: string): Promise<'excluida' | 'desativada'> {
  const { data, error } = await supabase.rpc('excluir_revista_loja', { p_id: id });
  if (error) throw error;
  return data as 'excluida' | 'desativada';
}
