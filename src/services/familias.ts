import { supabase } from '@/lib/supabase';
import { listarPessoas } from '@/services/pessoas';
import type {
  Familia,
  FamiliaCreateInput,
  FamiliaListFilters,
  FamiliaListResult,
  FamiliaUpdateInput,
} from '@/types/familia';
import type { PessoaListItem } from '@/types/pessoa';
import type { PessoaPapelFamilia } from '@/types/pessoa';

export async function listarFamilias(filters: FamiliaListFilters = {}): Promise<FamiliaListResult> {
  const pagina = Math.max(filters.pagina ?? 1, 1);
  const porPagina = Math.min(Math.max(filters.porPagina ?? 20, 1), 200);
  const inicio = (pagina - 1) * porPagina;
  const fim = inicio + porPagina - 1;

  let query = supabase
    .from('familias')
    .select('id, codigo, nome, observacoes, created_at, updated_at', { count: 'exact' })
    .order('codigo', { ascending: true })
    .range(inicio, fim);

  const busca = filters.busca?.trim().replace(/[%_]/g, '');
  if (busca) query = query.ilike('nome', `%${busca}%`);

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    items: (data ?? []) as Familia[],
    total: count ?? 0,
    pagina,
    porPagina,
  };
}

export async function buscarFamiliaPorId(id: string): Promise<Familia | null> {
  const { data, error } = await supabase
    .from('familias')
    .select('id, codigo, nome, observacoes, created_at, updated_at')
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return data as Familia | null;
}

export async function criarFamilia(input: FamiliaCreateInput): Promise<Familia> {
  const { data, error } = await supabase.from('familias').insert(input).select('*').single();
  if (error) throw error;
  return data as Familia;
}

export async function atualizarFamilia(id: string, input: FamiliaUpdateInput): Promise<Familia> {
  const { data, error } = await supabase
    .from('familias')
    .update(input)
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data as Familia;
}

export async function excluirFamilia(id: string): Promise<void> {
  const { error } = await supabase.from('familias').delete().eq('id', id);
  if (error) throw error;
}

export async function listarPessoasDaFamilia(familiaId: string): Promise<PessoaListItem[]> {
  const result = await listarPessoas({ familiaId, pagina: 1, porPagina: 100 });
  return result.items;
}

export async function vincularPessoaFamilia(
  pessoaId: string,
  familiaId: string,
  papel: PessoaPapelFamilia,
): Promise<void> {
  const { error } = await supabase
    .from('pessoas')
    .update({ familia_id: familiaId, papel_familia: papel })
    .eq('id', pessoaId);
  if (error) throw error;
}

export async function removerPessoaFamilia(pessoaId: string): Promise<void> {
  const { error } = await supabase
    .from('pessoas')
    .update({ familia_id: null, papel_familia: null })
    .eq('id', pessoaId);
  if (error) throw error;
}

/** Opções de vínculo: não dependem de código, contagem ou campos administrativos. */
export async function listarFamiliasParaSelecao(): Promise<Array<Pick<Familia, 'id' | 'nome'>>> {
  const items: Array<Pick<Familia, 'id' | 'nome'>> = [];
  for (let inicio = 0; ; inicio += 200) {
    const { data, error } = await supabase.from('familias').select('id, nome')
      .order('nome').order('id').range(inicio, inicio + 199);
    if (error) throw error;
    items.push(...(data ?? []));
    if ((data?.length ?? 0) < 200) return items;
  }
}
