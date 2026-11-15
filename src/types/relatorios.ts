import type { PessoaListItem, PessoaStatus } from '@/types/pessoa';

export interface MemberDepartmentLink {
  ativo: boolean;
  departamento: { id: string; nome: string } | null;
}

export interface MemberGroupLink {
  ativo: boolean;
  grupo: { id: string; nome: string } | null;
}

export interface MemberReportItem extends PessoaListItem {
  departamentos: MemberDepartmentLink[];
  grupos: MemberGroupLink[];
}

export interface MemberReportFilters {
  busca?: string;
  congregacaoId?: string;
  status?: PessoaStatus;
  sexo?: 'masculino' | 'feminino';
  idadeMinima?: number;
  idadeMaxima?: number;
  departamentoId?: string;
  grupoId?: string;
  familia?: 'com_familia' | 'sem_familia';
  completude?: 'completos' | 'incompletos';
}
