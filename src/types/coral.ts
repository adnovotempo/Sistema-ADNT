export interface CoralPersonSummary {
  id: string;
  nome_completo: string;
  nome_preferencial: string | null;
  foto_url: string | null;
}

export interface CoralConfiguration {
  congregacao_id: string;
  maestro_id: string | null;
  maestro: CoralPersonSummary | null;
  created_at: string;
  updated_at: string;
}

export interface CoralMember {
  id: string;
  congregacao_id: string;
  pessoa_id: string;
  funcao: string;
  naipe: string | null;
  instrumento: string | null;
  observacoes: string | null;
  ativo: boolean;
  created_at: string;
  updated_at: string;
  pessoa: CoralPersonSummary | null;
}

export const CORAL_VOICE_PARTS = ['Soprano', 'Contralto', 'Tenor', 'Baixo', 'Instrumental', 'Outro'] as const;
export interface CoralHymnAudio {
  naipe: string;
  arquivo_path: string;
  arquivo_nome: string;
}

export interface CoralHymn {
  id: string;
  congregacao_id: string;
  titulo: string;
  autor: string | null;
  tom: string | null;
  letra: string | null;
  partitura_path: string | null;
  partitura_nome: string | null;
  audios: CoralHymnAudio[];
  partitura_url: string | null;
  audio_url: string | null;
  video_url: string | null;
  observacoes: string | null;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface CoralRehearsal {
  tipo: 'ensaio' | 'culto';
  id: string;
  congregacao_id: string;
  titulo: string;
  inicio: string;
  fim: string | null;
  local: string | null;
  observacoes: string | null;
  status: 'agendado' | 'realizado' | 'cancelado';
  comunicado_enviado_em: string | null;
  created_at: string;
  updated_at: string;
}

export interface CoralRehearsalHymn {
  id: string;
  ensaio_id: string;
  hino_id: string;
  /** Tom desta escala; sem ele, vale o tom do hino. */
  tom?: string | null;
  ordem: number;
  observacoes: string | null;
  hino: CoralHymn | null;
}

export interface CoralScaleEntry {
  id: string;
  ensaio_id: string;
  pessoa_id: string;
  funcao: string;
  instrumento: string | null;
  observacoes: string | null;
  confirmado: boolean;
  pessoa: CoralPersonSummary | null;
}

export interface MemberCoralRehearsal extends CoralRehearsal {
  hinos: CoralRehearsalHymn[];
  minhaEscala: CoralScaleEntry[];
}

export interface MemberCoralData {
  integrante: CoralMember;
  maestro: CoralPersonSummary | null;
  ensaios: MemberCoralRehearsal[];
}

export interface CoralHymnInput {
  congregacao_id: string;
  titulo: string;
  autor: string | null;
  tom: string | null;
  letra: string | null;
  partitura_url: string | null;
  audio_url: string | null;
  video_url: string | null;
  observacoes: string | null;
  ativo: boolean;
}

export interface CoralRehearsalInput {
  tipo: 'ensaio' | 'culto';
  congregacao_id: string;
  titulo: string;
  inicio: string;
  fim: string | null;
  local: string | null;
  observacoes: string | null;
  status: CoralRehearsal['status'];
}

export interface DefineChoirmasterResult {
  maestro_id: string;
  conta_configurada: boolean;
}
