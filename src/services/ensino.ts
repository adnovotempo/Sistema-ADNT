import { todayIsoDate } from '@/utils/date';
import { supabase } from '@/lib/supabase';
import type {
  AttendanceRecord,
  AttendanceRosterItem,
  TeachingClass,
  TeachingClassInput,
  TeachingClassStatus,
  TeachingEnrollment,
  TeachingLesson,
  TeachingLessonInput,
  MemberStudy,
} from '@/types/ensino';

const TEACHING_CLASS_SELECT = `
  id, congregacao_id, departamento_id, professor_pessoa_id, secretario_pessoa_id, nome, tipo,
  descricao, local, dia_semana, horario, data_inicio, data_fim, idade_minima, idade_maxima, status,
  created_at, updated_at, ordem,
  congregacao:congregacoes(id, nome, nome_curto),
  departamento:departamentos(id, nome),
  professor:pessoas!ensino_turmas_professor_pessoa_id_fkey(id, nome_completo, foto_url),
  matriculas:ensino_matriculas(id, status),
  aulas:ensino_aulas(id, status)
`;

export async function listTeachingClasses(congregacaoId?: string, status?: TeachingClassStatus): Promise<TeachingClass[]> {
  let query = supabase.from('ensino_turmas').select(TEACHING_CLASS_SELECT).order('ordem', { ascending: true }).order('nome', { ascending: true });
  if (congregacaoId) query = query.eq('congregacao_id', congregacaoId);
  if (status) query = query.eq('status', status);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as TeachingClass[];
}

export async function getTeachingClassById(id: string): Promise<TeachingClass | null> {
  const { data, error } = await supabase.from('ensino_turmas').select(TEACHING_CLASS_SELECT).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as TeachingClass | null;
}

export async function createTeachingClass(input: TeachingClassInput): Promise<TeachingClass> {
  const { data, error } = await supabase.from('ensino_turmas').insert(input).select(TEACHING_CLASS_SELECT).single();
  if (error) throw error;
  return data as unknown as TeachingClass;
}

export async function updateTeachingClass(id: string, input: TeachingClassInput): Promise<TeachingClass> {
  const { data, error } = await supabase.from('ensino_turmas').update(input).eq('id', id).select(TEACHING_CLASS_SELECT).single();
  if (error) throw error;
  return data as unknown as TeachingClass;
}

export async function deleteTeachingClass(id: string): Promise<void> {
  const { error } = await supabase.from('ensino_turmas').delete().eq('id', id);
  if (error) throw error;
}

export async function listTeachingEnrollments(turmaId: string): Promise<TeachingEnrollment[]> {
  const { data, error } = await supabase
    .from('ensino_matriculas')
    .select(`
      id, turma_id, pessoa_id, data_matricula, status, observacoes,
      pessoa:pessoas(id, nome_completo, telefone, whatsapp, email, foto_url, status)
    `)
    .eq('turma_id', turmaId)
    .eq('status', 'ativa')
    .order('data_matricula', { ascending: true });
  if (error) throw error;
  const items = (data ?? []) as unknown as TeachingEnrollment[];
  return items.sort((a, b) => (a.pessoa?.nome_completo ?? '').localeCompare(b.pessoa?.nome_completo ?? '', 'pt-BR'));
}

export async function enrollTeachingStudent(turmaId: string, pessoaId: string, observacoes?: string, dataMatricula = todayIsoDate()): Promise<void> {
  const { error } = await supabase.from('ensino_matriculas').upsert({
    turma_id: turmaId,
    pessoa_id: pessoaId,
    data_matricula: dataMatricula,
    status: 'ativa',
    observacoes: observacoes?.trim() || null,
  }, { onConflict: 'turma_id,pessoa_id' });
  if (error) throw error;
}

export async function cancelTeachingEnrollment(id: string): Promise<void> {
  const { error } = await supabase.from('ensino_matriculas').update({ status: 'cancelada' }).eq('id', id);
  if (error) throw error;
}

export async function listTeachingLessons(turmaId: string): Promise<TeachingLesson[]> {
  const { data, error } = await supabase
    .from('ensino_aulas')
    .select('visitantes, biblias, revistas, ofertas, matriculados, id, turma_id, titulo, data_aula, conteudo, observacoes, status, created_at, updated_at, presencas:ensino_presencas(id, status)')
    .eq('turma_id', turmaId)
    .order('data_aula', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as TeachingLesson[];
}

export async function getTeachingLessonById(id: string): Promise<TeachingLesson | null> {
  const { data, error } = await supabase
    .from('ensino_aulas')
    .select('visitantes, biblias, revistas, ofertas, matriculados, id, turma_id, titulo, data_aula, conteudo, observacoes, status, created_at, updated_at, turma:ensino_turmas(id, nome, congregacao_id)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as TeachingLesson | null;
}

export async function createTeachingLesson(input: TeachingLessonInput): Promise<TeachingLesson> {
  const { data, error } = await supabase.from('ensino_aulas').insert(input).select('*').single();
  if (error) throw error;
  return data as TeachingLesson;
}

export async function updateTeachingLesson(id: string, input: TeachingLessonInput): Promise<TeachingLesson> {
  const { data, error } = await supabase.from('ensino_aulas').update(input).eq('id', id).select('*').single();
  if (error) throw error;
  return data as TeachingLesson;
}

export async function deleteTeachingLesson(id: string): Promise<void> {
  const { error } = await supabase.from('ensino_aulas').delete().eq('id', id);
  if (error) throw error;
}

export async function getAttendanceRoster(aulaId: string, turmaId: string): Promise<AttendanceRosterItem[]> {
  const [lesson, enrollmentResult, presencesResult] = await Promise.all([
    getTeachingLessonById(aulaId),
    supabase.from('ensino_matriculas').select('*, pessoa:pessoas(id,nome_completo,telefone,whatsapp,email,foto_url,status)').eq('turma_id', turmaId),
    supabase.from('ensino_presencas').select('aula_id,matricula_id,status,observacoes').eq('aula_id', aulaId),
  ]);
  if (!lesson || lesson.turma_id !== turmaId) throw new Error('Aula inválida');
  if (enrollmentResult.error) throw enrollmentResult.error;
  if (presencesResult.error) throw presencesResult.error;
  const presences = (presencesResult.data ?? []) as AttendanceRecord[];
  return ((enrollmentResult.data ?? []) as unknown as TeachingEnrollment[])
    .filter(m => (lesson.matriculados == null && m.status === 'ativa' && m.data_matricula <= lesson.data_aula) || presences.some(p => p.matricula_id === m.id))
    .map(m => ({ ...m, attendance: presences.find(p => p.matricula_id === m.id) ?? null }))
    .sort((a,b) => (a.pessoa?.nome_completo ?? '').localeCompare(b.pessoa?.nome_completo ?? '', 'pt-BR'));
}

export interface LessonTotals { visitantes: number; biblias: number; revistas: number; ofertas: number }
export async function saveAttendance(aulaId: string, records: AttendanceRecord[], totals: LessonTotals): Promise<void> {
  const { error } = await supabase.rpc('salvar_chamada_ebd', {
    p_aula: aulaId, p_registros: records, p_visitantes: totals.visitantes,
    p_biblias: totals.biblias, p_revistas: totals.revistas, p_ofertas: totals.ofertas,
  });
  if (error) throw error;
}

export async function listCurrentMemberStudies(): Promise<MemberStudy[]> {
  const { data, error } = await supabase.rpc('listar_estudos_membro');
  if (error) throw error;
  return (data ?? []) as MemberStudy[];
}

export async function reorderTeachingClasses(congregacaoId: string, ids: string[]): Promise<void> {
  const { error } = await supabase.rpc('reordenar_classes_ebd', { p_congregacao: congregacaoId, p_ids: ids });
  if (error) throw error;
}

/** Indicados para a classe: pelo departamento ligado (participantes e regras) ou pela faixa etária da classe. */
export interface ClassRecommendation { pessoa_id: string; nome_completo: string; idade: number | null; turma_atual: string | null }
export async function listClassRecommendations(turmaId: string): Promise<ClassRecommendation[]> {
  const { data, error } = await supabase.rpc('recomendacoes_turma', { p_turma: turmaId });
  if (error) throw error;
  return (data ?? []) as ClassRecommendation[];
}

/** Cancela a aula sem apagar o registro (feriado, evento da igreja...). */
export async function setTeachingLessonStatus(id: string, status: 'planejada' | 'cancelada'): Promise<void> {
  const { error } = await supabase.from('ensino_aulas').update({ status }).eq('id', id);
  if (error) throw error;
}

export interface EbdLessonSettings { congregacao_id: string; aulas_automaticas: boolean; dia_semana: number; hora: number }
export const DEFAULT_EBD_LESSON_SETTINGS = { aulas_automaticas: true, dia_semana: 0, hora: 8 };
export async function getEbdLessonSettings(congregacaoId: string): Promise<EbdLessonSettings> {
  const { data, error } = await supabase.from('ebd_configuracoes').select('congregacao_id, aulas_automaticas, dia_semana, hora').eq('congregacao_id', congregacaoId).maybeSingle();
  if (error) throw error;
  return (data as EbdLessonSettings | null) ?? { congregacao_id: congregacaoId, ...DEFAULT_EBD_LESSON_SETTINGS };
}
export async function saveEbdLessonSettings(settings: EbdLessonSettings): Promise<void> {
  const { error } = await supabase.rpc('salvar_configuracao_aulas_ebd', { p_congregacao: settings.congregacao_id, p_automaticas: settings.aulas_automaticas, p_dia: settings.dia_semana, p_hora: settings.hora });
  if (error) throw error;
}

/** Aula mais próxima de hoje de cada classe que a pessoa acompanha (tela inicial do app). */
export interface EbdLessonPanelItem {
  turma_id: string; turma_nome: string; lider: boolean;
  aula_id: string | null; titulo: string | null; data_aula: string | null; status: 'planejada' | 'realizada' | 'cancelada' | null;
  alunos: number; presentes: number; ofertas: number | null; visitantes: number | null;
}
export async function loadEbdLessonPanel(): Promise<EbdLessonPanelItem[]> {
  const { data, error } = await supabase.rpc('aulas_ebd_painel');
  if (error) throw error;
  return (data ?? []) as EbdLessonPanelItem[];
}
