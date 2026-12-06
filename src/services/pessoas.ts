import { supabase } from '@/lib/supabase';
import type {
  Pessoa,
  PessoaCreateInput,
  PessoaConjugeResumo,
  PessoaListFilters,
  PessoaListItem,
  PessoaListResult,
  PessoaSelectOption,
  PessoaUpdateInput,
} from '@/types/pessoa';

const PESSOA_SELECT = `
  id, familia_id, congregacao_id, nome_completo, nome_preferencial, dados_nao_aplicaveis,
  data_nascimento, sexo, estado_civil, conjuge_convertido, conjuge_id, pai_id, mae_id,
  cpf, rg, telefone, whatsapp, email, cep,
  endereco, numero, complemento, bairro, cidade, estado, data_cadastro,
  data_batismo, batizado_aguas, dons_musicais, instrumento_musical, cargos_eclesiasticos,
  cargos_administrativos, status, foto_url, observacoes, created_at, updated_at,
  papel_familia, arquivado_em, motivo_arquivamento,
  congregacao:congregacoes(id, nome, nome_curto),
  familia:familias(id, nome)
`;

// Resolve self-references explicitly: the API schema cache may omit these
// relationships. Both requests use the current session and its existing RLS.
async function carregarParentes(items: PessoaListItem[]): Promise<PessoaListItem[]> {
  const ids = [...new Set(items.flatMap((item) =>
    [item.pai_id, item.mae_id, item.conjuge_id].filter((id): id is string => Boolean(id)),
  ))];
  const parentes = new Map<string, PessoaConjugeResumo>();
  for (let offset = 0; offset < ids.length; offset += 100) {
    const { data, error } = await supabase
      .from('pessoas')
      .select('id, nome_completo, nome_preferencial')
      .in('id', ids.slice(offset, offset + 100));
    if (error) throw error;
    for (const pessoa of (data ?? []) as PessoaConjugeResumo[]) {
      parentes.set(pessoa.id, pessoa);
    }
  }
  return items.map((item) => ({
    ...item,
    pai: item.pai_id ? parentes.get(item.pai_id) ?? null : null,
    mae: item.mae_id ? parentes.get(item.mae_id) ?? null : null,
    conjuge: item.conjuge_id ? parentes.get(item.conjuge_id) ?? null : null,
  }));
}

export async function listarPessoas(filters: PessoaListFilters = {}): Promise<PessoaListResult> {
  const pagina = Math.max(filters.pagina ?? 1, 1);
  const porPagina = Math.min(Math.max(filters.porPagina ?? 12, 1), 100);
  const inicio = (pagina - 1) * porPagina;
  const fim = inicio + porPagina - 1;

  let query = supabase
    .from('pessoas')
    .select(PESSOA_SELECT, { count: 'exact' })
    .order('nome_completo', { ascending: true })
    .range(inicio, fim);

  const busca = filters.busca?.trim().replace(/[%_]/g, '');
  if (busca) query = query.ilike('nome_completo', `%${busca}%`);
  if (filters.status) query = query.eq('status', filters.status);
  query = filters.arquivados ? query.not('arquivado_em', 'is', null) : query.is('arquivado_em', null);
  if (filters.congregacaoId) query = query.eq('congregacao_id', filters.congregacaoId);
  if (filters.familiaId === 'sem-familia') query = query.is('familia_id', null);
  else if (filters.familiaId) query = query.eq('familia_id', filters.familiaId);

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    items: await carregarParentes((data ?? []) as unknown as PessoaListItem[]),
    total: count ?? 0,
    pagina,
    porPagina,
  };
}

export async function buscarPessoaPorId(id: string): Promise<PessoaListItem | null> {
  const { data, error } = await supabase
    .from('pessoas')
    .select(PESSOA_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  const [pessoa] = await carregarParentes([data as unknown as PessoaListItem]);
  return pessoa;
}

export async function criarPessoa(input: PessoaCreateInput): Promise<Pessoa> {
  const { data, error } = await supabase.from('pessoas').insert(input).select('*').single();
  if (error) throw error;
  return data as Pessoa;
}

export async function atualizarPessoa(id: string, input: PessoaUpdateInput): Promise<Pessoa> {
  const { data, error } = await supabase
    .from('pessoas')
    .update(input)
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data as Pessoa;
}

export async function excluirPessoa(id: string): Promise<void> {
  const { error } = await supabase.from('pessoas').delete().eq('id', id);
  if (error) throw error;
}

/** Arquiva o cadastro: fica inativo e fora das listas, sem excluir nada. */
export async function arquivarPessoa(id: string, motivo?: string): Promise<void> {
  const { error } = await supabase.rpc('arquivar_pessoa', { p_pessoa: id, p_motivo: motivo?.trim() || null });
  if (error) throw error;
}

/** Desarquiva: a pessoa volta com a situação que tinha antes. */
export async function desarquivarPessoa(id: string): Promise<void> {
  const { error } = await supabase.rpc('desarquivar_pessoa', { p_pessoa: id });
  if (error) throw error;
}

export async function listarPessoasParaSelecao(congregacaoId?: string): Promise<PessoaSelectOption[]> {
  // Também atende líderes no Portal do Membro, que veem só nome e situação.
  const { data, error } = await supabase.rpc('listar_pessoas_selecao', { p_congregacao: congregacaoId ?? null });
  if (error) throw error;
  return (data ?? []) as PessoaSelectOption[];
}

export async function listarPessoasParaFamilia(): Promise<PessoaSelectOption[]> {
  const { data, error } = await supabase
    .from('pessoas')
    .select('id, congregacao_id, nome_completo, status, familia_id, papel_familia')
    .eq('status', 'ativo')
    .order('nome_completo', { ascending: true })
    .limit(2000);

  if (error) throw error;
  return (data ?? []) as PessoaSelectOption[];
}

export async function salvarVinculoConjuge(
  pessoaId: string,
  estadoCivil: 'casado' | 'nao_casado' | null,
  conjugeConvertido: boolean | null,
  conjugeId: string | null,
): Promise<void> {
  const { error } = await supabase.rpc('salvar_vinculo_conjuge', {
    p_pessoa_id: pessoaId,
    p_estado_civil: estadoCivil,
    p_conjuge_convertido: conjugeConvertido,
    p_conjuge_id: conjugeId,
  });
  if (error) throw error;
}

export async function salvarFiliacaoFamilia(pessoaId: string, paiId: string | null, maeId: string | null): Promise<void> {
  const { error } = await supabase.rpc('salvar_filiacao_familia', { p_pessoa: pessoaId, p_pai: paiId, p_mae: maeId });
  if (error) throw error;
}

export async function salvarRelacoesFamilia(pessoaId: string, estadoCivil: string | null, convertido: boolean | null, conjugeId: string | null, paiId: string | null, maeId: string | null): Promise<void> {
 const {error} = await supabase.rpc('salvar_relacoes_familia', {p_pessoa:pessoaId,p_estado_civil:estadoCivil,p_convertido:convertido,p_conjuge:conjugeId,p_pai:paiId,p_mae:maeId});
 if(error) throw error;
}
