import { supabase } from '@/lib/supabase';
import type { CommunicationType } from '@/types/comunicacao';
import type { PessoaEstadoCivil } from '@/types/pessoa';

export type LeadershipKind = 'louvor' | 'coral' | 'diaconato' | 'turma' | 'departamento';
export interface Leadership { tipo: LeadershipKind; id: string; nome: string; congregacao_id: string; papel: string }

export interface DepartmentNotice {
  id: string; titulo: string; mensagem: string; tipo: CommunicationType; publicado_em: string; expira_em: string | null;
  fixado: boolean; ativo: boolean; link_url: string | null; link_rotulo: string | null;
}
export interface DepartmentNoticeInput {
  id?: string; titulo: string; mensagem: string; tipo: CommunicationType; publicado_em: string; expira_em: string | null;
  fixado: boolean; ativo: boolean; link_url: string; link_rotulo: string;
}

/** Grupos que o membro lidera. Sem a atualização do banco, volta vazio. */
export async function listMyLeaderships(): Promise<Leadership[]> {
  const { data, error } = await supabase.rpc('minhas_liderancas');
  if (error) {
    if (error.code === 'PGRST202') return [];
    throw error;
  }
  return (data ?? []) as Leadership[];
}

export async function sendClassMessage(classId: string, title: string, message: string): Promise<number> {
  const { data, error } = await supabase.rpc('enviar_recado_turma', { p_turma: classId, p_titulo: title, p_mensagem: message });
  if (error) throw error;
  return Number(data ?? 0);
}

export async function listDepartmentNotices(departmentId: string): Promise<DepartmentNotice[]> {
  const { data, error } = await supabase.rpc('comunicados_departamento_lider', { p_departamento: departmentId });
  if (error) throw error;
  return (data ?? []) as DepartmentNotice[];
}

export async function saveDepartmentNotice(departmentId: string, input: DepartmentNoticeInput): Promise<string> {
  const { data, error } = await supabase.rpc('salvar_comunicado_departamento', { p_departamento: departmentId, p_dados: input });
  if (error) throw error;
  return data as string;
}

/** Membro do departamento visto pelo secretário(a): só dados de cadastro. */
export interface GroupMemberData {
  id: string; nome_completo: string; nome_preferencial: string | null; foto_url: string | null; funcao: string | null;
  data_nascimento: string | null; sexo: string | null; estado_civil: PessoaEstadoCivil | null; conjuge_convertido: boolean | null;
  cpf: string | null; rg: string | null; telefone: string | null; whatsapp: string | null; email: string | null;
  cep: string | null; endereco: string | null; numero: string | null; bairro: string | null; cidade: string | null; estado: string | null;
  dados_nao_aplicaveis: string[];
}

export async function listDepartmentMembers(departmentId: string): Promise<GroupMemberData[]> {
  const { data, error } = await supabase.rpc('membros_departamento_secretario', { p_departamento: departmentId });
  if (error) throw error;
  return (data ?? []) as GroupMemberData[];
}

export async function updateDepartmentMember(departmentId: string, personId: string, dados: Record<string, unknown>) {
  const { error } = await supabase.rpc('atualizar_dados_membro_departamento', { p_departamento: departmentId, p_pessoa: personId, p_dados: dados });
  if (error) throw error;
}

export async function addDepartmentMember(departmentId: string, personId: string) {
  const { error } = await supabase.rpc('adicionar_membro_departamento', { p_departamento: departmentId, p_pessoa: personId });
  if (error) throw error;
}

/** Grupos do membro para a aba Grupos do Portal. */
export interface MyDiaconatoDuty {
  evento_id: string; titulo: string; data_inicio: string; dia_inteiro: boolean; local: string | null; status: string; observacoes: string;
  funcoes: { funcao: string; observacoes: string }[] | null;
}
export interface MyGroups {
  diaconato: { classificacao: string; escalas: MyDiaconatoDuty[] } | null;
  departamentos: { id: string; nome: string; descricao: string | null; logo_path: string | null; funcao: string | null; lideranca: { nome: string; funcao: string }[] }[];
}

export async function listMyGroups(): Promise<MyGroups> {
  const { data, error } = await supabase.rpc('meus_grupos_portal');
  if (error) {
    if (error.code === 'PGRST202') return { diaconato: null, departamentos: [] };
    throw error;
  }
  return (data ?? { diaconato: null, departamentos: [] }) as MyGroups;
}
