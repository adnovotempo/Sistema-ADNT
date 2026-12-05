import { supabase } from '@/lib/supabase';
import type { CommunicationType } from '@/types/comunicacao';

export type LeadershipKind = 'louvor' | 'coral' | 'turma' | 'departamento';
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
