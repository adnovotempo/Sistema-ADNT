export type AgendaEventType = 'culto' | 'reuniao' | 'ensaio' | 'ensino' | 'evento' | 'atendimento' | 'outro';
export type AgendaEventStatus = 'agendado' | 'concluido' | 'cancelado';

export interface AgendaEvent {
  id: string;
  congregacao_id: string;
  departamento_id: string | null;
  grupo_id: string | null;
  responsavel_pessoa_id: string | null;
  titulo: string;
  tipo: AgendaEventType;
  descricao: string | null;
  local: string | null;
  data_inicio: string;
  data_fim: string;
  dia_inteiro: boolean;
  status: AgendaEventStatus;
  publico: boolean;
  destaque: boolean;
  observacoes: string | null;
  criado_por: string | null;
  atualizado_por: string | null;
  created_at: string;
  updated_at: string;
  congregacao: { id: string; nome: string; nome_curto: string | null } | null;
  departamento: { id: string; nome: string } | null;
  grupo: { id: string; nome: string } | null;
  responsavel: { id: string; nome_completo: string; telefone: string | null; whatsapp: string | null } | null;
}

export interface AgendaEventInput {
  congregacao_id: string;
  departamento_id: string | null;
  grupo_id: string | null;
  responsavel_pessoa_id: string | null;
  titulo: string;
  tipo: AgendaEventType;
  descricao: string | null;
  local: string | null;
  data_inicio: string;
  data_fim: string;
  dia_inteiro: boolean;
  status: AgendaEventStatus;
  publico: boolean;
  destaque: boolean;
  observacoes: string | null;
}

export interface AgendaFilters {
  congregacaoId?: string;
  dataInicio?: string;
  dataFim?: string;
  tipo?: AgendaEventType;
  status?: AgendaEventStatus;
  busca?: string;
}

export interface PublicAgendaEvent {
  id: string;
  congregacao_id: string;
  congregacao_nome: string;
  congregacao_nome_curto: string | null;
  titulo: string;
  tipo: AgendaEventType;
  descricao: string | null;
  local: string | null;
  data_inicio: string;
  data_fim: string;
  dia_inteiro: boolean;
  destaque: boolean;
}

export const AGENDA_TYPE_LABELS: Record<AgendaEventType, string> = {
  culto: 'Culto',
  reuniao: 'Reunião',
  ensaio: 'Ensaio',
  ensino: 'EBD',
  evento: 'Evento especial',
  atendimento: 'Atendimento',
  outro: 'Outro',
};

export const AGENDA_STATUS_LABELS: Record<AgendaEventStatus, string> = {
  agendado: 'Agendado',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};
