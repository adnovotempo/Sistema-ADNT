export const MUSICAL_GIFTS = [
  'Canto', 'Violão', 'Guitarra', 'Contrabaixo', 'Teclado', 'Piano',
  'Bateria', 'Percussão', 'Saxofone', 'Trompete', 'Trombone',
  'Flauta', 'Violino', 'Viola', 'Violoncelo', 'Regência', 'Músico',
  'Líder', 'Maestro', 'Vocalista', 'Técnica de som',
] as const;

export const GIFTS_AND_SKILLS = [
  'Palavra / Pregação',
  'EBD',
  'Evangelismo',
  'Discipulado',
  'Intercessão / Oração',
  'Aconselhamento',
  'Liderança',
  'Administração',
  'Organização',
  'Comunicação',
  'Oratória',
  'Recepção / Hospitalidade',
  'Acolhimento',
  'Visitação',
  'Ação Social',
  'Missões',
  'Trabalho com Crianças',
  'Trabalho com Adolescentes',
  'Trabalho com Jovens',
  'Trabalho com Casais / Famílias',
  'Canto / Vocal',
  'Instrumento Musical',
  'Regência',
  'Músico',
  'Líder',
  'Maestro',
  'Vocalista',
  'Composição Musical',
  'Sonoplastia / Operação de Áudio',
  'Iluminação',
  'Projeção / Multimídia',
  'Fotografia',
  'Filmagem',
  'Edição de Vídeo',
  'Design Gráfico',
  'Redes Sociais',
  'Transmissão / Live',
  'Informática / Tecnologia',
  'Desenvolvimento de Sistemas / Sites',
  'Manutenção Elétrica',
  'Manutenção Eletrônica',
  'Manutenção Predial',
  'Construção / Reforma',
  'Marcenaria',
  'Serralheria',
  'Pintura',
  'Decoração',
  'Artesanato',
  'Culinária',
  'Organização de Eventos',
  'Cerimonial',
  'Segurança',
  'Transporte / Motorista',
  'Limpeza / Zeladoria',
  'Contabilidade / Finanças',
  'Secretaria',
  'Gestão de Pessoas',
  'Mediação de Conflitos',
  'Criatividade / Artes',
  'Teatro',
  'Dança / Coreografia',
  'Libras / Interpretação',
  'Idiomas',
  'Escrita / Produção de Conteúdo',
] as const;

export const MUSICAL_INSTRUMENTS = [
  'Violão',
  'Guitarra',
  'Contrabaixo',
  'Teclado',
  'Piano',
  'Bateria',
  'Percussão',
  'Saxofone',
  'Trompete',
  'Trombone',
  'Flauta',
  'Clarinete',
  'Violino',
  'Viola',
  'Violoncelo',
  'Acordeão',
  'Outro instrumento',
] as const;

export const ECCLESIASTICAL_OFFICES = [
  'Pastor Presidente', 'Pastor Local', 'Pastor Auxiliar', 'Evangelista',
  'Presbítero', 'Missionário(a)', 'Diácono', 'Diaconisa', 'Obreiro', 'Cooperador', 'Cooperadora',
] as const;

export const ADMINISTRATIVE_OFFICES = [
  'Presidente', 'Vice-Presidente', 'Secretário Geral', '1º Secretário Local',
  '2º Secretário Local', 'Tesoureiro Geral', '1º Tesoureiro Local',
  '2º Tesoureiro Local', 'Conselho Fiscal', 'Maestro do Coral', 'Líder do Diaconato',
] as const;

export interface PreRegistration {
  id: string;
  protocolo: string;
  congregacao_id: string;
  nome_completo: string;
  nome_preferencial: string | null;
  data_nascimento: string | null;
  sexo: string | null;
  estado_civil: 'casado' | 'nao_casado' | null;
  conjuge_convertido: boolean | null;
  cpf: string | null;
  rg: string | null;
  telefone: string | null;
  whatsapp: string | null;
  email: string | null;
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
  batizado_aguas: boolean;
  data_batismo: string | null;
  dons_musicais: string[];
  instrumento_musical: string | null;
  cargos_eclesiasticos: string[];
  cargos_administrativos: string[];
  observacoes: string | null;
  /** Ausente enquanto a migração da foto não for aplicada; apagada após a avaliação. */
  foto_base64?: string | null;
  status: 'pendente' | 'aprovado' | 'rejeitado';
  pessoa_id: string | null;
  motivo_rejeicao: string | null;
  created_at: string;
  congregacao?: { id: string; nome: string; nome_curto: string | null } | null;
}

export interface MemberCard {
  id: string;
  numero: number;
  pessoa_id: string;
  congregacao_id: string;
  emitido_em: string;
  valido_ate: string;
  status: 'emitido' | 'vencido' | 'cancelado';
  observacoes: string | null;
  created_at: string;
  pessoa?: {
    id: string;
    nome_completo: string;
    nome_preferencial: string | null;
    foto_url: string | null;
    cpf: string | null;
    rg: string | null;
    data_nascimento: string | null;
    sexo: string | null;
    telefone: string | null;
    whatsapp: string | null;
    email: string | null;
    endereco: string | null;
    numero: string | null;
    complemento: string | null;
    bairro: string | null;
    cidade: string | null;
    estado: string | null;
    data_batismo: string | null;
    batizado_aguas: boolean;
    cargos_eclesiasticos: string[];
    cargos_administrativos: string[];
  } | null;
  congregacao?: { id: string; nome: string; nome_curto: string | null } | null;
}

export interface UserNotification {
  id: string;
  titulo: string;
  mensagem: string;
  tipo: 'informativo' | 'aviso' | 'urgente';
  link_url: string | null;
  lida_em: string | null;
  created_at: string;
}
