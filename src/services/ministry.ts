import { supabase } from '@/lib/supabase';

export type MinistryModule = 'louvor' | 'coral';
export type ScaleAnswer = 'pendente' | 'confirmado' | 'recusado';

export interface RundownItem { titulo: string; minutos: number | null }
export interface MinistryPerson { id: string; nome_completo: string; nome_preferencial: string | null; foto_url: string | null }
export interface MinistryScaleEntry {
  id: string; pessoa_id: string; funcao: string; resposta: ScaleAnswer; motivo_recusa: string | null; presenca: string | null;
  pessoa: MinistryPerson | null;
}
export interface MinistryEventSong { id: string; tom: string | null; ordem: number; titulo: string; autor: string | null; tomOriginal: string | null; links: { label: string; url: string }[] }
export interface MinistryEvent {
  id: string; congregacao_id: string; tipo: 'ensaio' | 'culto'; titulo: string; inicio: string; fim: string | null;
  local: string | null; observacoes: string | null; status: 'agendado' | 'realizado' | 'cancelado'; serie_id: string | null;
  roteiro: RundownItem[]; pessoas: MinistryScaleEntry[]; musicas: MinistryEventSong[];
}
export interface MinistrySong { id: string; titulo: string; autor: string | null; tom: string | null }
export interface MinistryTeamMember { pessoa_id: string; nome: string; foto_url: string | null; funcao: string; instrumento: string | null }
export interface MinistryUnavailability { id: string; pessoa_id: string; inicio: string; fim: string; motivo: string | null }
export interface MinistryEventInput {
  id?: string; congregacao_id: string; tipo: 'ensaio' | 'culto'; titulo: string; inicio: string; fim: string | null; local: string; observacoes: string;
  roteiro: RundownItem[]; pessoas: { pessoa_id: string; funcao: string }[]; musicas: { id: string; tom: string }[]; proximas: { inicio: string; fim: string | null }[];
}
export interface MemberScaleEntry { ensaio_id: string; funcao: string; resposta: ScaleAnswer; nome: string; minha: boolean }

const CONFIG = {
  louvor: { links: 'louvor_ensaio_repertorio', item: 'louvor_repertorio', author: 'artista', urls: [['Letra', 'letra_url'], ['Áudio', 'audio_url'], ['Vídeo', 'video_url']] },
  coral: { links: 'coral_ensaio_hinos', item: 'coral_hinos', author: 'autor', urls: [['Partitura', 'partitura_url'], ['Áudio', 'audio_url'], ['Vídeo', 'video_url']] },
} as const;

interface RawEvent extends Omit<MinistryEvent, 'musicas' | 'pessoas' | 'roteiro'> {
  roteiro: RundownItem[] | null;
  pessoas: MinistryScaleEntry[] | null;
  musicas: { tom: string | null; ordem: number; musica: Record<string, string | null> | null }[] | null;
}

/** Escalas dos últimos 12 meses em diante, com equipe e repertório. */
export async function listMinistryEvents(module: MinistryModule, congregation: string): Promise<MinistryEvent[]> {
  const config = CONFIG[module];
  const from = new Date(Date.now() - 365 * 86400000).toISOString();
  const rows: RawEvent[] = [];
  for (let start = 0; ; start += 200) {
    const { data, error } = await supabase.from(`${module}_ensaios`).select(`
      id, congregacao_id, tipo, titulo, inicio, fim, local, observacoes, status, serie_id, roteiro,
      pessoas:${module}_escalas(id, pessoa_id, funcao, resposta, motivo_recusa, presenca, pessoa:pessoas(id, nome_completo, nome_preferencial, foto_url)),
      musicas:${config.links}(tom, ordem, musica:${config.item}(id, titulo, ${config.author}, tom, ${config.urls.map(([, column]) => column).join(', ')}))
    `).eq('congregacao_id', congregation).gte('inicio', from).order('inicio').order('id').range(start, start + 199);
    if (error) throw error;
    rows.push(...(data ?? []) as unknown as RawEvent[]);
    if (!data || data.length < 200) break;
  }
  return rows.map((row) => ({
    ...row,
    roteiro: row.roteiro ?? [],
    pessoas: (row.pessoas ?? []).sort((a, b) => a.funcao.localeCompare(b.funcao, 'pt-BR') || (a.pessoa?.nome_completo ?? '').localeCompare(b.pessoa?.nome_completo ?? '', 'pt-BR')),
    musicas: (row.musicas ?? []).filter((item) => item.musica).sort((a, b) => a.ordem - b.ordem).map(({ tom, ordem, musica }) => ({
      id: musica!.id!, tom, ordem, titulo: musica!.titulo!, autor: musica![config.author], tomOriginal: musica!.tom,
      links: config.urls.flatMap(([label, column]) => musica![column] ? [{ label, url: musica![column]! }] : []),
    })),
  }));
}

export async function saveMinistryEvent(module: MinistryModule, input: MinistryEventInput): Promise<string> {
  const { data, error } = await supabase.rpc('salvar_escala_ministerio', { p_modulo: module, p_dados: input });
  if (error) throw error;
  return data as string;
}

export async function cancelMinistryEvent(module: MinistryModule, id: string): Promise<void> {
  const { error } = await supabase.from(`${module}_ensaios`).update({ status: 'cancelado' }).eq('id', id);
  if (error) throw error;
}

export async function notifyMinistryEvent(module: MinistryModule, id: string): Promise<number> {
  const { data, error } = await supabase.rpc('notificar_escala_ministerio', { p_modulo: module, p_ensaio: id });
  if (error) throw error;
  return Number(data ?? 0);
}

export async function listUnavailability(personIds: string[]): Promise<MinistryUnavailability[]> {
  if (!personIds.length) return [];
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const { data, error } = await supabase.from('ministerio_indisponibilidades').select('id, pessoa_id, inicio, fim, motivo').in('pessoa_id', personIds).gte('fim', today).order('inicio');
  if (error) throw error;
  return (data ?? []) as MinistryUnavailability[];
}

export async function addUnavailability(input: Omit<MinistryUnavailability, 'id'>): Promise<void> {
  const { error } = await supabase.from('ministerio_indisponibilidades').insert(input);
  if (error) throw error;
}

export async function removeUnavailability(id: string): Promise<void> {
  const { error } = await supabase.from('ministerio_indisponibilidades').delete().eq('id', id);
  if (error) throw error;
}

export async function listMemberScales(module: MinistryModule): Promise<MemberScaleEntry[]> {
  const { data, error } = await supabase.rpc('escalas_do_membro', { p_modulo: module });
  if (error) throw error;
  return (data ?? []) as MemberScaleEntry[];
}

export async function answerScale(module: MinistryModule, eventId: string, answer: 'confirmado' | 'recusado', reason?: string): Promise<void> {
  const { error } = await supabase.rpc('responder_escala_ministerio', { p_modulo: module, p_ensaio: eventId, p_resposta: answer, p_motivo: reason?.trim() || null });
  if (error) throw error;
}
