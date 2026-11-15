export interface Congregacao {
  id: string;
  nome: string;
  nome_curto: string | null;
  cidade: string | null;
  estado: string | null;
  endereco: string | null;
  ativo: boolean;
  created_at: string;
  updated_at: string;
}

export interface CongregationContextValue {
  congregacoes: Congregacao[];
  congregacaoAtual: Congregacao | null;
  congregacaoAtualId: string | null;
  setCongregacaoAtual: (id: string) => void;
  loading: boolean;
  error: string | null;
  refreshCongregacoes: () => Promise<void>;
}
