import { supabase } from '@/lib/supabase';
import type {
  MemberPraiseData,
  MemberPraiseRehearsal,
  PraiseRehearsal,
  PraiseRehearsalInput,
  PraiseRehearsalSong,
  PraiseScaleEntry,
  PraiseSong,
  PraiseSongInput,
  PraiseTeamMember,
} from '@/types/louvor';

export async function listPraiseSongs(congregacaoId?: string): Promise<PraiseSong[]> {
  let query = supabase.from('louvor_repertorio').select('*').eq('ativo', true).order('titulo');
  if (congregacaoId) query = query.eq('congregacao_id', congregacaoId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as PraiseSong[];
}

export async function savePraiseSong(input: PraiseSongInput, id?: string): Promise<PraiseSong> {
  const query = id ? supabase.from('louvor_repertorio').update(input).eq('id', id) : supabase.from('louvor_repertorio').insert(input);
  const { data, error } = await query.select('*').single();
  if (error) throw error;
  return data as PraiseSong;
}

export async function archivePraiseSong(id: string): Promise<void> {
  const { error } = await supabase.from('louvor_repertorio').update({ ativo: false }).eq('id', id);
  if (error) throw error;
}

export async function listPraiseRehearsals(congregacaoId?: string): Promise<PraiseRehearsal[]> {
  let query = supabase.from('louvor_ensaios').select('*').order('inicio', { ascending: false }).limit(200);
  if (congregacaoId) query = query.eq('congregacao_id', congregacaoId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as PraiseRehearsal[];
}

export async function savePraiseRehearsal(input: PraiseRehearsalInput, id?: string): Promise<PraiseRehearsal> {
  const query = id ? supabase.from('louvor_ensaios').update(input).eq('id', id) : supabase.from('louvor_ensaios').insert(input);
  const { data, error } = await query.select('*').single();
  if (error) throw error;
  return data as PraiseRehearsal;
}

export async function listPraiseScale(rehearsalId: string): Promise<PraiseScaleEntry[]> {
  const { data, error } = await supabase.from('louvor_escalas').select(`
    id, ensaio_id, pessoa_id, funcao, observacoes, confirmado,
    pessoa:pessoas(id, nome_completo, foto_url, dons_musicais)
  `).eq('ensaio_id', rehearsalId).order('funcao');
  if (error) throw error;
  return (data ?? []) as unknown as PraiseScaleEntry[];
}

export async function addPraiseScaleEntry(rehearsalId: string, personId: string, role: string): Promise<void> {
  const { error } = await supabase.from('louvor_escalas').insert({ ensaio_id: rehearsalId, pessoa_id: personId, funcao: role.trim() });
  if (error) throw error;
}

export async function removePraiseScaleEntry(id: string): Promise<void> {
  const { error } = await supabase.from('louvor_escalas').delete().eq('id', id);
  if (error) throw error;
}

export async function listPraiseTeam(congregacaoId?: string): Promise<PraiseTeamMember[]> {
  let query = supabase.from('louvor_integrantes').select(`
    id, congregacao_id, pessoa_id, funcao, instrumento, observacoes, ativo, created_at, updated_at,
    pessoa:pessoas(id, nome_completo, nome_preferencial, foto_url, dons_musicais)
  `).eq('ativo', true).order('funcao').order('created_at');
  if (congregacaoId) query = query.eq('congregacao_id', congregacaoId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as PraiseTeamMember[];
}

export async function savePraiseTeamMember(input: {
  congregacao_id: string;
  pessoa_id: string;
  funcao: string;
  instrumento: string | null;
}): Promise<void> {
  const { error } = await supabase.from('louvor_integrantes').upsert(
    { ...input, ativo: true },
    { onConflict: 'congregacao_id,pessoa_id' },
  );
  if (error) throw error;
}

export async function removePraiseTeamMember(id: string): Promise<void> {
  const { error } = await supabase.from('louvor_integrantes').update({ ativo: false }).eq('id', id);
  if (error) throw error;
}

export async function listPraiseRehearsalSongs(rehearsalId: string): Promise<PraiseRehearsalSong[]> {
  const { data, error } = await supabase.from('louvor_ensaio_repertorio').select(`
    id, ensaio_id, repertorio_id, ordem, observacoes,
    musica:louvor_repertorio(*)
  `).eq('ensaio_id', rehearsalId).order('ordem').order('created_at');
  if (error) throw error;
  return (data ?? []) as unknown as PraiseRehearsalSong[];
}

export async function addPraiseRehearsalSong(rehearsalId: string, songId: string, order: number): Promise<void> {
  const { error } = await supabase.from('louvor_ensaio_repertorio').insert({
    ensaio_id: rehearsalId,
    repertorio_id: songId,
    ordem: order,
  });
  if (error) throw error;
}

export async function removePraiseRehearsalSong(id: string): Promise<void> {
  const { error } = await supabase.from('louvor_ensaio_repertorio').delete().eq('id', id);
  if (error) throw error;
}

export async function listCurrentMemberPraise(personId: string): Promise<MemberPraiseData | null> {
  const { data: member, error: memberError } = await supabase.from('louvor_integrantes').select(`
    id, congregacao_id, pessoa_id, funcao, instrumento, observacoes, ativo, created_at, updated_at,
    pessoa:pessoas(id, nome_completo, nome_preferencial, foto_url, dons_musicais)
  `).eq('pessoa_id', personId).eq('ativo', true).maybeSingle();
  if (memberError) throw memberError;
  if (!member) return null;

  const teamMember = member as unknown as PraiseTeamMember;
  const from = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: rehearsalData, error: rehearsalError } = await supabase.from('louvor_ensaios')
    .select('*')
    .eq('congregacao_id', teamMember.congregacao_id)
    .eq('status', 'agendado')
    .gte('inicio', from)
    .order('inicio')
    .limit(20);
  if (rehearsalError) throw rehearsalError;

  const rehearsals = (rehearsalData ?? []) as PraiseRehearsal[];
  if (rehearsals.length === 0) return { integrante: teamMember, ensaios: [] };
  const rehearsalIds = rehearsals.map((item) => item.id);

  const [{ data: repertoireData, error: repertoireError }, { data: scaleData, error: scaleError }] = await Promise.all([
    supabase.from('louvor_ensaio_repertorio').select(`
      id, ensaio_id, repertorio_id, ordem, observacoes,
      musica:louvor_repertorio(*)
    `).in('ensaio_id', rehearsalIds).order('ordem'),
    supabase.from('louvor_escalas').select(`
      id, ensaio_id, pessoa_id, funcao, observacoes, confirmado,
      pessoa:pessoas(id, nome_completo, foto_url, dons_musicais)
    `).in('ensaio_id', rehearsalIds).eq('pessoa_id', personId),
  ]);
  if (repertoireError) throw repertoireError;
  if (scaleError) throw scaleError;

  const repertoire = (repertoireData ?? []) as unknown as PraiseRehearsalSong[];
  const scale = (scaleData ?? []) as unknown as PraiseScaleEntry[];
  const items: MemberPraiseRehearsal[] = rehearsals.map((rehearsal) => ({
    ...rehearsal,
    repertorio: repertoire.filter((item) => item.ensaio_id === rehearsal.id),
    minhaEscala: scale.filter((item) => item.ensaio_id === rehearsal.id),
  }));

  return { integrante: teamMember, ensaios: items };
}

export async function schedulePraiseRehearsal(input: { congregacaoId: string; inicio: string; fim: string | null; observacoes: string | null; pessoas: string[]; musicas: string[] }): Promise<void> {
  const { error } = await supabase.rpc('agendar_ensaio_louvor_completo', {
    p_congregacao: input.congregacaoId, p_inicio: input.inicio, p_fim: input.fim,
    p_observacoes: input.observacoes, p_pessoas: input.pessoas, p_musicas: input.musicas,
  });
  if (error) throw error;
}
