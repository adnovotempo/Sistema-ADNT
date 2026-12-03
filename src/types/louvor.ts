export type PraiseRehearsalStatus = 'agendado' | 'realizado' | 'cancelado';

export interface PraiseSong {
  id: string;
  congregacao_id: string;
  titulo: string;
  artista: string | null;
  tom: string | null;
  letra: string | null;
  cifra: string | null;
  letra_url: string | null;
  audio_url: string | null;
  video_url: string | null;
  observacoes: string | null;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface PraiseRehearsal {
  id: string;
  congregacao_id: string;
  titulo: string;
  inicio: string;
  fim: string | null;
  local: string | null;
  observacoes: string | null;
  status: PraiseRehearsalStatus;
  created_at: string;
  escalas?: PraiseScaleEntry[];
}

export interface PraiseScaleEntry {
  id: string;
  ensaio_id: string;
  pessoa_id: string;
  funcao: string;
  observacoes: string | null;
  confirmado: boolean;
  pessoa: { id: string; nome_completo: string; foto_url: string | null; dons_musicais: string[] } | null;
}

export interface PraiseTeamMember {
  id: string;
  congregacao_id: string;
  pessoa_id: string;
  funcao: string;
  instrumento: string | null;
  observacoes: string | null;
  ativo: boolean;
  created_at: string;
  updated_at: string;
  pessoa: {
    id: string;
    nome_completo: string;
    nome_preferencial: string | null;
    foto_url: string | null;
    dons_musicais: string[];
  } | null;
}

export interface PraiseRehearsalSong {
  id: string;
  ensaio_id: string;
  repertorio_id: string;
  /** Tom desta escala; sem ele, vale o tom da música. */
  tom?: string | null;
  ordem: number;
  observacoes: string | null;
  musica: PraiseSong | null;
}

export interface MemberPraiseRehearsal extends PraiseRehearsal {
  repertorio: PraiseRehearsalSong[];
  minhaEscala: PraiseScaleEntry[];
}

export interface MemberPraiseData {
  integrante: PraiseTeamMember;
  ensaios: MemberPraiseRehearsal[];
}

export type PraiseSongInput = Omit<PraiseSong, 'id' | 'created_at' | 'updated_at'>;
export type PraiseRehearsalInput = Omit<PraiseRehearsal, 'id' | 'created_at' | 'escalas'>;
