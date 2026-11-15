export interface CongregationSettings {
  congregacao_id: string;
  cnpj: string | null;
  telefone: string | null;
  whatsapp: string | null;
  email: string | null;
  site_url: string | null;
  instagram_url: string | null;
  youtube_url: string | null;
  slogan: string | null;
  horario_atendimento: string | null;
  observacoes: string | null;
  atualizado_por: string | null;
  created_at: string;
  updated_at: string;
}

export type CongregationSettingsInput = Omit<
  CongregationSettings,
  'atualizado_por' | 'created_at' | 'updated_at'
>;
