export type TeachingClassType = 'ebd' | 'discipulado' | 'curso' | 'estudo_biblico' | 'outro';
export type TeachingClassStatus = 'planejada' | 'ativa' | 'concluida' | 'cancelada';
export type TeachingEnrollmentStatus = 'ativa' | 'concluida' | 'cancelada';
export type TeachingLessonStatus = 'planejada' | 'realizada' | 'cancelada';
export type AttendanceStatus = 'presente' | 'falta' | 'justificada';

export interface TeachingClass {
  ordem?: number;
  id: string;
  congregacao_id: string;
  departamento_id: string | null;
  professor_pessoa_id: string | null;
  /** Secretário(a) da classe: faz a chamada e os relatórios pelo Portal. */
  secretario_pessoa_id?: string | null;
  nome: string;
  tipo: TeachingClassType;
  descricao: string | null;
  local: string | null;
  dia_semana: number | null;
  horario: string | null;
  data_inicio: string | null;
  data_fim: string | null;
  /** Faixa etária para recomendar alunos na matrícula. */
  idade_minima?: number | null;
  idade_maxima?: number | null;
  status: TeachingClassStatus;
  created_at: string;
  updated_at: string;
  congregacao: { id: string; nome: string; nome_curto: string | null } | null;
  departamento: { id: string; nome: string } | null;
  professor: { id: string; nome_completo: string; foto_url: string | null } | null;
  matriculas?: Array<{ id: string; status: TeachingEnrollmentStatus }>;
  aulas?: Array<{ id: string; status: TeachingLessonStatus }>;
}

export type TeachingClassInput = Omit<TeachingClass, 'id' | 'created_at' | 'updated_at' | 'congregacao' | 'departamento' | 'professor' | 'matriculas' | 'aulas'>;

export interface TeachingEnrollment {
  id: string;
  turma_id: string;
  pessoa_id: string;
  data_matricula: string;
  status: TeachingEnrollmentStatus;
  observacoes: string | null;
  pessoa: {
    id: string;
    nome_completo: string;
    telefone: string | null;
    whatsapp: string | null;
    email: string | null;
    foto_url: string | null;
    status: string;
  } | null;
}

export interface TeachingLesson {
  visitantes?: number;
  biblias?: number;
  revistas?: number;
  ofertas?: number;
  matriculados?: number | null;
  id: string;
  turma_id: string;
  titulo: string;
  data_aula: string;
  conteudo: string | null;
  observacoes: string | null;
  status: TeachingLessonStatus;
  created_at: string;
  updated_at: string;
  presencas?: Array<{ id: string; status: AttendanceStatus }>;
  turma?: { id: string; nome: string; congregacao_id: string } | null;
}

export interface TeachingLessonInput {
  turma_id: string;
  titulo: string;
  data_aula: string;
  conteudo: string | null;
  observacoes: string | null;
  status: TeachingLessonStatus;
}

export interface MemberStudy {
  turma_id: string;
  turma_nome: string;
  turma_tipo: TeachingClassType;
  turma_descricao: string | null;
  local: string | null;
  dia_semana: number | null;
  horario: string | null;
  professor_nome: string | null;
  proxima_aula_id: string | null;
  proxima_aula_titulo: string | null;
  proxima_aula_data: string | null;
  proxima_aula_conteudo: string | null;
}

export interface AttendanceRecord {
  aula_id: string;
  matricula_id: string;
  status: AttendanceStatus;
  observacoes: string | null;
}

export interface AttendanceRosterItem extends TeachingEnrollment {
  attendance: AttendanceRecord | null;
}

export const TEACHING_CLASS_TYPE_LABELS: Record<TeachingClassType, string> = {
  ebd: 'Escola Bíblica Dominical',
  discipulado: 'Discipulado',
  curso: 'Curso',
  estudo_biblico: 'Estudo bíblico',
  outro: 'Outro',
};

export const TEACHING_CLASS_STATUS_LABELS: Record<TeachingClassStatus, string> = {
  planejada: 'Planejada',
  ativa: 'Ativa',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
};

export const TEACHING_LESSON_STATUS_LABELS: Record<TeachingLessonStatus, string> = {
  planejada: 'Planejada',
  realizada: 'Realizada',
  cancelada: 'Cancelada',
};

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  presente: 'Presente',
  falta: 'Falta',
  justificada: 'Falta justificada',
};

export const WEEKDAY_LABELS: Record<number, string> = {
  0: 'Domingo',
  1: 'Segunda-feira',
  2: 'Terça-feira',
  3: 'Quarta-feira',
  4: 'Quinta-feira',
  5: 'Sexta-feira',
  6: 'Sábado',
};
