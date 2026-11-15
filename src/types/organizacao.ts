export type DepartmentSexCriterion = 'todos' | 'masculino' | 'feminino';
export type DepartmentCivilCriterion = 'todos' | 'solteiro' | 'casado_ou_viuvo';

export interface OrganizationCongregation {
  id: string;
  nome: string;
  nome_curto: string | null;
}

export const DEPARTMENT_MEMBER_ROLES = ['Membro', 'Vocalista', 'Músico', 'Solista', 'Apoio'];
export const DEPARTMENT_LEADER_ROLES = ['Líder', 'Vice-líder', 'Coordenador(a)', 'Secretário(a)', 'Tesoureiro(a)', 'Regente', 'Conselheiro(a)'];

export interface Department {
  logo_path?: string | null;
  logo_url?: string | null;
  id: string;
  congregacao_id: string;
  nome: string;
  descricao: string | null;
  idade_minima: number | null;
  idade_maxima: number | null;
  criterio_sexo: DepartmentSexCriterion;
  criterio_estado_civil: DepartmentCivilCriterion;
  ativo: boolean;
  created_at: string;
  updated_at: string;
  congregacao: OrganizationCongregation | null;
  membros?: Array<{ id: string; ativo: boolean }>;
}

export type DepartmentInput = Omit<Department, 'id' | 'created_at' | 'updated_at' | 'congregacao' | 'membros' | 'logo_url'>;

export interface Group {
  id: string;
  congregacao_id: string;
  departamento_id: string | null;
  nome: string;
  descricao: string | null;
  ativo: boolean;
  created_at: string;
  updated_at: string;
  congregacao: OrganizationCongregation | null;
  membros?: Array<{ id: string; ativo: boolean }>;
}

export type GroupInput = Omit<Group, 'id' | 'created_at' | 'updated_at' | 'congregacao' | 'membros' | 'departamento_id'>;

export interface OrganizationMember {
  id: string;
  pessoa_id: string;
  funcao: string | null;
  data_entrada: string | null;
  ativo: boolean;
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

export const DEPARTMENT_SEX_LABELS: Record<DepartmentSexCriterion, string> = {
  todos: 'Todos',
  masculino: 'Homens',
  feminino: 'Mulheres',
};

export const DEPARTMENT_CIVIL_LABELS: Record<DepartmentCivilCriterion, string> = {
  todos: 'Qualquer estado civil',
  solteiro: 'Solteiros',
  casado_ou_viuvo: 'Casados ou viúvos',
};
