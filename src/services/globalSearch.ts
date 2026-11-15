import { NAV_ITEMS } from '@/lib/navigation';
import { supabase } from '@/lib/supabase';
import type { DashboardSearchResult } from '@/types/search';

type SearchTask = Promise<DashboardSearchResult[]>;

function cleanSearch(value: string) {
  return value.trim().replace(/[,()%_]/g, '').slice(0, 80);
}

function hasPermission(codes: string[], code: string) {
  return codes.includes(code);
}

function navigationResults(term: string, codes: string[]): DashboardSearchResult[] {
  const normalized = term.toLocaleLowerCase('pt-BR');
  return NAV_ITEMS
    .filter((item) => item.enabled && (!item.requiredPermission || hasPermission(codes, item.requiredPermission)))
    .filter((item) => item.label.toLocaleLowerCase('pt-BR').includes(normalized))
    .map((item) => ({
      id: `nav-${item.path}`,
      category: 'Navegação' as const,
      title: item.label,
      description: 'Abrir módulo do painel',
      path: item.path,
    }));
}

export async function searchDashboard(
  value: string,
  permissionCodes: string[],
  congregationId: string | null,
): Promise<DashboardSearchResult[]> {
  const term = cleanSearch(value);
  if (term.length < 2) return [];
  const pattern = `%${term}%`;
  const tasks: SearchTask[] = [];

  if (hasPermission(permissionCodes, 'pessoas.visualizar')) {
    tasks.push((async () => {
      let query = supabase.from('pessoas').select('id, nome_completo, nome_preferencial, cpf, congregacao_id')
        .or(`nome_completo.ilike.${pattern},nome_preferencial.ilike.${pattern},cpf.ilike.${pattern}`).limit(6);
      if (congregationId) query = query.eq('congregacao_id', congregationId);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: `pessoa-${row.id}`, category: 'Pessoas' as const, title: row.nome_preferencial || row.nome_completo,
        description: row.nome_preferencial ? row.nome_completo : (row.cpf || 'Cadastro de pessoa'),
        path: `/dashboard/pessoas/${row.id}`,
      }));
    })());
    tasks.push((async () => {
      const { data, error } = await supabase.from('familias').select('id, nome').ilike('nome', pattern).limit(5);
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: `familia-${row.id}`, category: 'Famílias' as const, title: row.nome,
        description: 'Cadastro familiar', path: `/dashboard/familias/${row.id}`,
      }));
    })());
  }

  if (hasPermission(permissionCodes, 'departamentos.visualizar')) tasks.push((async () => {
    let query = supabase.from('departamentos').select('id, nome, descricao, congregacao_id')
      .or(`nome.ilike.${pattern},descricao.ilike.${pattern}`).limit(5);
    if (congregationId) query = query.eq('congregacao_id', congregationId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({ id: `departamento-${row.id}`, category: 'Departamentos' as const, title: row.nome, description: row.descricao || 'Departamento', path: `/dashboard/departamentos/${row.id}` }));
  })());

  if (hasPermission(permissionCodes, 'grupos.visualizar')) tasks.push((async () => {
    let query = supabase.from('grupos').select('id, nome, descricao, congregacao_id')
      .or(`nome.ilike.${pattern},descricao.ilike.${pattern}`).limit(5);
    if (congregationId) query = query.eq('congregacao_id', congregationId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({ id: `grupo-${row.id}`, category: 'Grupos' as const, title: row.nome, description: row.descricao || 'Grupo', path: `/dashboard/grupos/${row.id}` }));
  })());

  if (hasPermission(permissionCodes, 'louvor.visualizar')) tasks.push((async () => {
    let query = supabase.from('louvor_repertorio').select('id, titulo, artista, tom, congregacao_id')
      .eq('ativo', true).or(`titulo.ilike.${pattern},artista.ilike.${pattern},tom.ilike.${pattern}`).limit(5);
    if (congregationId) query = query.eq('congregacao_id', congregationId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: `louvor-${row.id}`,
      category: 'Louvor' as const,
      title: row.titulo,
      description: [row.artista, row.tom ? `Tom ${row.tom}` : null].filter(Boolean).join(' · ') || 'Música do repertório',
      path: '/dashboard/louvor',
    }));
  })());

  if (hasPermission(permissionCodes, 'coral.visualizar')) tasks.push((async () => {
    let query = supabase.from('coral_hinos').select('id, titulo, autor, tom, congregacao_id')
      .eq('ativo', true).or(`titulo.ilike.${pattern},autor.ilike.${pattern},tom.ilike.${pattern}`).limit(5);
    if (congregationId) query = query.eq('congregacao_id', congregationId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: `coral-${row.id}`,
      category: 'Coral' as const,
      title: row.titulo,
      description: [row.autor, row.tom ? `Tom ${row.tom}` : null].filter(Boolean).join(' · ') || 'Hino do Coral',
      path: '/dashboard/coral',
    }));
  })());

  if (hasPermission(permissionCodes, 'pre_cadastros.visualizar')) tasks.push((async () => {
    let query = supabase.from('pre_cadastros_membros')
      .select('id, nome_completo, nome_preferencial, email, telefone, whatsapp, status, congregacao_id')
      .or(`nome_completo.ilike.${pattern},nome_preferencial.ilike.${pattern},email.ilike.${pattern},telefone.ilike.${pattern},whatsapp.ilike.${pattern}`).limit(5);
    if (congregationId) query = query.eq('congregacao_id', congregationId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: `pre-cadastro-${row.id}`,
      category: 'Pré-cadastros' as const,
      title: row.nome_preferencial || row.nome_completo,
      description: `${row.status} · ${row.email || row.whatsapp || row.telefone || 'Contato não informado'}`,
      path: '/dashboard/pre-cadastros',
    }));
  })());

  if (hasPermission(permissionCodes, 'cartoes.visualizar') && /^\d+$/.test(term)) tasks.push((async () => {
    let query = supabase.from('cartoes_membro')
      .select('id, numero, status, valido_ate, congregacao_id')
      .eq('numero', Number(term)).limit(5);
    if (congregationId) query = query.eq('congregacao_id', congregationId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: `cartao-${row.id}`,
      category: 'Cartões' as const,
      title: `Cartão nº ${String(row.numero).padStart(6, '0')}`,
      description: `${row.status} · válido até ${new Date(`${row.valido_ate}T00:00:00Z`).toLocaleDateString('pt-BR')}`,
      path: '/dashboard/cartoes',
    }));
  })());

  if (hasPermission(permissionCodes, 'ensino.visualizar')) tasks.push((async () => {
    let query = supabase.from('ensino_turmas').select('id, nome, descricao, tipo, congregacao_id')
      .or(`nome.ilike.${pattern},descricao.ilike.${pattern},tipo.ilike.${pattern}`).limit(5);
    if (congregationId) query = query.eq('congregacao_id', congregationId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({ id: `ensino-${row.id}`, category: 'EBD' as const, title: row.nome, description: row.descricao || 'Classe da EBD', path: `/dashboard/ensino/turmas/${row.id}` }));
  })());

  if (hasPermission(permissionCodes, 'patrimonio.visualizar')) tasks.push((async () => {
    let query = supabase.from('patrimonio_itens').select('id, nome, codigo, categoria, congregacao_id')
      .or(`nome.ilike.${pattern},codigo.ilike.${pattern},categoria.ilike.${pattern}`).limit(5);
    if (congregationId) query = query.eq('congregacao_id', congregationId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({ id: `patrimonio-${row.id}`, category: 'Patrimônio' as const, title: row.nome, description: `${row.codigo} · ${row.categoria}`, path: `/dashboard/patrimonio/${row.id}` }));
  })());

  if (hasPermission(permissionCodes, 'agenda.visualizar')) tasks.push((async () => {
    let query = supabase.from('agenda_eventos').select('id, titulo, local, data_inicio, congregacao_id')
      .or(`titulo.ilike.${pattern},local.ilike.${pattern},descricao.ilike.${pattern}`).limit(5);
    if (congregationId) query = query.eq('congregacao_id', congregationId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({ id: `agenda-${row.id}`, category: 'Agenda' as const, title: row.titulo, description: row.local || new Date(row.data_inicio).toLocaleDateString('pt-BR'), path: '/dashboard/agenda' }));
  })());

  if (hasPermission(permissionCodes, 'comunicacao.visualizar')) tasks.push((async () => {
    let query = supabase.from('comunicados').select('id, titulo, mensagem, congregacao_id')
      .or(`titulo.ilike.${pattern},mensagem.ilike.${pattern}`).limit(5);
    if (congregationId) query = query.eq('congregacao_id', congregationId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({ id: `comunicado-${row.id}`, category: 'Comunicação' as const, title: row.titulo, description: row.mensagem.slice(0, 90), path: '/dashboard/comunicacao' }));
  })());

  if (hasPermission(permissionCodes, 'documentos.visualizar')) tasks.push((async () => {
    let query = supabase.from('documentos').select('id, titulo, categoria, numero_documento, congregacao_id')
      .or(`titulo.ilike.${pattern},categoria.ilike.${pattern},numero_documento.ilike.${pattern},nome_arquivo.ilike.${pattern}`).limit(5);
    if (congregationId) query = query.eq('congregacao_id', congregationId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({ id: `documento-${row.id}`, category: 'Documentos' as const, title: row.titulo, description: row.numero_documento ? `${row.categoria} · ${row.numero_documento}` : row.categoria, path: '/dashboard/documentos' }));
  })());

  if (hasPermission(permissionCodes, 'financeiro.visualizar')) tasks.push((async () => {
    let query = supabase.from('lancamentos_financeiros').select('id, descricao, categoria, pessoa_nome, congregacao_id')
      .or(`descricao.ilike.${pattern},categoria.ilike.${pattern},pessoa_nome.ilike.${pattern}`).limit(5);
    if (congregationId) query = query.eq('congregacao_id', congregationId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({ id: `financeiro-${row.id}`, category: 'Financeiro' as const, title: row.descricao || row.categoria, description: row.pessoa_nome ? `${row.categoria} · ${row.pessoa_nome}` : row.categoria, path: '/dashboard/financeiro' }));
  })());

  const settled = await Promise.allSettled(tasks);
  return [
    ...navigationResults(term, permissionCodes),
    ...settled.flatMap((result) => result.status === 'fulfilled' ? result.value : []),
  ].slice(0, 35);
}
