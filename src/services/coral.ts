import { supabase } from '@/lib/supabase';
import type {
  CoralConfiguration,
  CoralHymn,
  CoralHymnInput,
  CoralMember,
  CoralRehearsal,
  CoralRehearsalHymn,
  CoralRehearsalInput,
  CoralScaleEntry,
  DefineChoirmasterResult,
  MemberCoralData,
  MemberCoralRehearsal,
} from '@/types/coral';

export async function getCoralConfiguration(congregationId: string): Promise<CoralConfiguration | null> {
  const { data, error } = await supabase.from('coral_configuracoes').select(`
    congregacao_id, maestro_id, created_at, updated_at,
    maestro:pessoas!coral_configuracoes_maestro_id_fkey(id, nome_completo, nome_preferencial, foto_url)
  `).eq('congregacao_id', congregationId).maybeSingle();
  if (error) throw error;
  return data as unknown as CoralConfiguration | null;
}

export async function defineChoirmaster(congregationId: string, personId: string): Promise<DefineChoirmasterResult> {
  const { data, error } = await supabase.rpc('definir_maestro_coral', {
    p_congregacao_id: congregationId,
    p_pessoa_id: personId,
  });
  if (error) throw error;
  return data as DefineChoirmasterResult;
}

export async function listCoralMembers(congregationId?: string): Promise<CoralMember[]> {
  let query = supabase.from('coral_integrantes').select(`
    id, congregacao_id, pessoa_id, funcao, naipe, instrumento, observacoes, ativo, created_at, updated_at,
    pessoa:pessoas(id, nome_completo, nome_preferencial, foto_url)
  `).eq('ativo', true).order('funcao').order('created_at');
  if (congregationId) query = query.eq('congregacao_id', congregationId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as CoralMember[];
}

export async function saveCoralMember(input: {
  congregacao_id: string;
  pessoa_id: string;
  funcao: string;
  naipe: string | null;
  instrumento: string | null;
  observacoes: string | null;
}): Promise<void> {
  const { error } = await supabase.from('coral_integrantes').upsert(
    { ...input, ativo: true },
    { onConflict: 'congregacao_id,pessoa_id' },
  );
  if (error) throw error;
}

export async function removeCoralMember(id: string): Promise<void> {
  const { error } = await supabase.from('coral_integrantes').update({ ativo: false }).eq('id', id);
  if (error) throw error;
}

export async function listCoralHymns(congregationId?: string): Promise<CoralHymn[]> {
  let query = supabase.from('coral_hinos').select('*, audios:coral_hino_audios(naipe, arquivo_path, arquivo_nome)').eq('ativo', true).order('titulo');
  if (congregationId) query = query.eq('congregacao_id', congregationId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as CoralHymn[];
}

export async function saveCoralHymn(input: CoralHymnInput, id?: string): Promise<CoralHymn> {
  const query = id
    ? supabase.from('coral_hinos').update(input).eq('id', id)
    : supabase.from('coral_hinos').insert(input);
  const { data, error } = await query.select('*').single();
  if (error) throw error;
  return data as CoralHymn;
}

export async function archiveCoralHymn(id: string): Promise<void> {
  const { error } = await supabase.from('coral_hinos').update({ ativo: false }).eq('id', id);
  if (error) throw error;
}

export async function listCoralRehearsals(congregationId?: string): Promise<CoralRehearsal[]> {
  let query = supabase.from('coral_ensaios').select('*').order('inicio', { ascending: false }).limit(200);
  if (congregationId) query = query.eq('congregacao_id', congregationId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as CoralRehearsal[];
}

export async function saveCoralRehearsal(input: CoralRehearsalInput, hymnIds: string[]): Promise<CoralRehearsal> {
  const { data, error } = await supabase.rpc('agendar_evento_coral', { p_dados: input, p_hino_ids: hymnIds });
  if (error) throw error;
  return data as CoralRehearsal;
}

export async function listCoralRehearsalHymns(rehearsalId: string): Promise<CoralRehearsalHymn[]> {
  const { data, error } = await supabase.from('coral_ensaio_hinos').select(`
    id, ensaio_id, hino_id, ordem, observacoes,
    hino:coral_hinos(*, audios:coral_hino_audios(naipe, arquivo_path, arquivo_nome))
  `).eq('ensaio_id', rehearsalId).order('ordem').order('created_at');
  if (error) throw error;
  return (data ?? []) as unknown as CoralRehearsalHymn[];
}

export async function addCoralRehearsalHymn(rehearsalId: string, hymnId: string, order: number): Promise<void> {
  const { error } = await supabase.from('coral_ensaio_hinos').insert({
    ensaio_id: rehearsalId,
    hino_id: hymnId,
    ordem: order,
  });
  if (error) throw error;
}

export async function removeCoralRehearsalHymn(id: string): Promise<void> {
  const { error } = await supabase.from('coral_ensaio_hinos').delete().eq('id', id);
  if (error) throw error;
}

export async function listCoralScale(rehearsalId: string): Promise<CoralScaleEntry[]> {
  const { data, error } = await supabase.from('coral_escalas').select(`
    id, ensaio_id, pessoa_id, funcao, instrumento, observacoes, confirmado,
    pessoa:pessoas(id, nome_completo, nome_preferencial, foto_url)
  `).eq('ensaio_id', rehearsalId).order('funcao');
  if (error) throw error;
  return (data ?? []) as unknown as CoralScaleEntry[];
}

export async function addCoralScaleEntry(input: {
  ensaio_id: string;
  pessoa_id: string;
  funcao: string;
  instrumento: string | null;
}): Promise<void> {
  const { error } = await supabase.from('coral_escalas').insert(input);
  if (error) throw error;
}

export async function removeCoralScaleEntry(id: string): Promise<void> {
  const { error } = await supabase.from('coral_escalas').delete().eq('id', id);
  if (error) throw error;
}

export async function notifyCoralRehearsal(rehearsalId: string): Promise<number> {
  const { data, error } = await supabase.rpc('enfileirar_notificacoes_ensaio_coral', {
    p_ensaio_id: rehearsalId,
  });
  if (error) throw error;
  return Number(data ?? 0);
}

export async function listCurrentMemberCoral(personId: string): Promise<MemberCoralData | null> {
  const { data: memberData, error: memberError } = await supabase.from('coral_integrantes').select(`
    id, congregacao_id, pessoa_id, funcao, naipe, instrumento, observacoes, ativo, created_at, updated_at,
    pessoa:pessoas(id, nome_completo, nome_preferencial, foto_url)
  `).eq('pessoa_id', personId).eq('ativo', true).maybeSingle();
  if (memberError) throw memberError;
  if (!memberData) return null;

  const integrante = memberData as unknown as CoralMember;
  const [configuration, rehearsalResult] = await Promise.all([
    getCoralConfiguration(integrante.congregacao_id),
    supabase.from('coral_ensaios').select('*')
      .eq('congregacao_id', integrante.congregacao_id)
      .eq('status', 'agendado')
      .gte('inicio', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
      .order('inicio')
      .limit(20),
  ]);
  if (rehearsalResult.error) throw rehearsalResult.error;
  const rehearsals = (rehearsalResult.data ?? []) as CoralRehearsal[];
  if (rehearsals.length === 0) return { integrante, maestro: configuration?.maestro ?? null, ensaios: [] };

  const ids = rehearsals.map((item) => item.id);
  const [{ data: hymnData, error: hymnError }, { data: scaleData, error: scaleError }] = await Promise.all([
    supabase.from('coral_ensaio_hinos').select(`
      id, ensaio_id, hino_id, ordem, observacoes,
      hino:coral_hinos(*, audios:coral_hino_audios(naipe, arquivo_path, arquivo_nome))
    `).in('ensaio_id', ids).order('ordem'),
    supabase.from('coral_escalas').select(`
      id, ensaio_id, pessoa_id, funcao, instrumento, observacoes, confirmado,
      pessoa:pessoas(id, nome_completo, nome_preferencial, foto_url)
    `).in('ensaio_id', ids).eq('pessoa_id', personId),
  ]);
  if (hymnError) throw hymnError;
  if (scaleError) throw scaleError;

  const hymns = (hymnData ?? []) as unknown as CoralRehearsalHymn[];
  const scales = (scaleData ?? []) as unknown as CoralScaleEntry[];
  const ensaios: MemberCoralRehearsal[] = rehearsals.map((rehearsal) => ({
    ...rehearsal,
    hinos: hymns.filter((item) => item.ensaio_id === rehearsal.id),
    minhaEscala: scales.filter((item) => item.ensaio_id === rehearsal.id),
  }));

  return { integrante, maestro: configuration?.maestro ?? null, ensaios };
}
