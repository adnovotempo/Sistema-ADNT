export interface DiaconatoPerson {
  id: string;
  nome_completo: string;
  foto_url: string | null;
  telefone: string | null;
  whatsapp: string | null;
  email: string | null;
  data_nascimento: string | null;
  data_batismo: string | null;
  cargos_eclesiasticos: string[];
  status: string;
}
export interface DiaconatoMember {
  id: string;
  pessoa_id: string;
  classificacao: string;
  observacoes: string;
  ativo: boolean;
}
export interface DiaconatoEvent {
  id: string;
  titulo: string;
  data_inicio: string;
  data_fim: string;
  dia_inteiro: boolean;
  local: string | null;
  status: string;
  tipo: string;
}
export interface DiaconatoDuty {
  id: string;
  integrante_id: string | null;
  funcao: string;
  observacoes: string;
  ordem: number;
}
export interface DiaconatoSchedule {
  id: string;
  evento_id: string;
  status: "rascunho" | "definida";
  observacoes: string;
  versao: number;
  updated_at: string;
  funcoes: DiaconatoDuty[];
}
export interface DiaconatoData {
  funcoes: DiaconatoRole[];
  eventos_semanais?: DiaconatoEvent[];
  integrantes: DiaconatoMember[];
  pessoas: DiaconatoPerson[];
  eventos: DiaconatoEvent[];
  escalas: DiaconatoSchedule[];
}
export interface DiaconatoRole {
  id: string;
  nome: string;
  descricao: string;
  ativo: boolean;
  ordem: number;
}
