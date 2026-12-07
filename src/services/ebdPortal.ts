import { supabase } from '@/lib/supabase';
import type { MagazinePix } from '@/services/ebdMagazines';

/** Pessoa da família pela qual o membro pode pedir. */
export interface FamilyMember { id: string; nome: string; eu: boolean }

export async function loadMyFamily(): Promise<FamilyMember[]> {
  const { data, error } = await supabase.rpc('minha_familia_portal');
  if (error) throw error;
  return (data ?? []) as FamilyMember[];
}

export type MagazineAudience = 'aluno' | 'professor';
export interface PortalMagazineType { id: string; nome: string; preco_centavos: number; categoria: 'revista' | 'livro_apoio'; turmas: Array<{ turma_id: string; publico: MagazineAudience }> }
export interface PortalFamilyPerson { id: string; nome: string; eu: boolean; classes: Array<{ turma_id: string; turma_nome: string; publico: MagazineAudience }> }
export interface PortalMagazineOrder { id: string; pessoa_id: string; tipo_id: string; quantidade: number; entregue: number; preco_centavos: number; turma_nome: string; origem: 'secretaria' | 'portal' }
export interface PortalMagazines {
  periodo: null | { id: string; ano: number; trimestre: number; pedidos_inicio: string | null; pedidos_fim: string | null; encerrado: boolean; aberto: boolean };
  congregacao?: string; familia_nome?: string; grupo_id?: string;
  familia?: PortalFamilyPerson[]; tipos?: PortalMagazineType[]; pedidos?: PortalMagazineOrder[];
  pago_centavos?: number; informado_em?: string | null; pix?: MagazinePix | null;
}

export async function loadPortalMagazines(): Promise<PortalMagazines> {
  const { data, error } = await supabase.rpc('ebd_revistas_portal');
  if (error) throw error;
  return (data ?? { periodo: null }) as PortalMagazines;
}

export interface MagazineOrderLine { pessoa_id: string; tipo_id: string; quantidade: number }
export async function saveMagazineOrder(periodId: string, lines: MagazineOrderLine[]): Promise<void> {
  const { error } = await supabase.rpc('ebd_salvar_pedido_revistas', { p_periodo: periodId, p_itens: lines });
  if (error) throw error;
}

export async function informMagazinePayment(periodId: string): Promise<void> {
  const { error } = await supabase.rpc('ebd_informar_pagamento_revistas', { p_periodo: periodId });
  if (error) throw error;
}

/** Revistas recomendadas para a pessoa: as ligadas às classes dela (aluno ou professor). */
export function recommendedMagazines(person: PortalFamilyPerson, types: PortalMagazineType[]): PortalMagazineType[] {
  return types.filter((type) => type.turmas.some((link) => person.classes.some((entry) => entry.turma_id === link.turma_id && entry.publico === link.publico)));
}

// ---- Superintendente ----

export async function configureMagazineWindow(periodId: string, start: string | null, end: string | null): Promise<void> {
  const { error } = await supabase.rpc('configurar_revistas_ebd', { p_acao: 'janela', p_dados: { periodo_id: periodId, inicio: start ?? '', fim: end ?? '' } });
  if (error) throw error;
}

export async function linkMagazineClasses(periodId: string, typeId: string, category: 'revista' | 'livro_apoio', classes: Array<{ turma_id: string; publico: MagazineAudience }>): Promise<void> {
  const { error } = await supabase.rpc('configurar_revistas_ebd', { p_acao: 'vincular', p_dados: { periodo_id: periodId, tipo_id: typeId, categoria: category, turmas: classes } });
  if (error) throw error;
}

export interface MagazineWindowPeriod { id: string; ano: number; trimestre: number; encerrado: boolean; pedidos_inicio: string | null; pedidos_fim: string | null }
export async function listMagazineWindows(congregacaoId: string): Promise<MagazineWindowPeriod[]> {
  const { data, error } = await supabase.from('ebd_revista_periodos').select('id, ano, trimestre, encerrado, pedidos_inicio, pedidos_fim').eq('congregacao_id', congregacaoId).order('ano', { ascending: false }).order('trimestre', { ascending: false }).limit(12);
  if (error) throw error;
  return (data ?? []) as MagazineWindowPeriod[];
}

export interface MagazineTypeLinks { id: string; nome: string; categoria: 'revista' | 'livro_apoio'; preco_centavos: number; turmas: Array<{ turma_id: string; publico: MagazineAudience }> }
export async function listMagazineTypeLinks(periodId: string): Promise<MagazineTypeLinks[]> {
  const { data, error } = await supabase.from('ebd_revista_tipos').select('id, nome, categoria, preco_centavos, turmas:ebd_revista_tipo_turmas(turma_id, publico)').eq('periodo_id', periodId).order('nome');
  if (error) throw error;
  return (data ?? []) as MagazineTypeLinks[];
}

export interface CpadReport {
  periodo: { id: string; ano: number; trimestre: number; encerrado: boolean; pedidos_inicio: string | null; pedidos_fim: string | null; congregacao: string };
  tipos: Array<{ tipo_id: string; nome: string; categoria: 'revista' | 'livro_apoio'; preco_centavos: number; valor_compra_centavos?: number | null; quantidade: number; professor: number; aluno: number; portal: number; recebido: number }>;
  por_classe: Array<{ turma: string; tipo: string; quantidade: number }>;
  fila: Array<{ grupo_id: string; nome: string; total_centavos: number; pago_centavos: number; quitado_em: string | null; informado_em: string | null; quantidade: number }>;
}
export async function loadCpadReport(periodId: string): Promise<CpadReport> {
  const { data, error } = await supabase.rpc('relatorio_cpad_revistas', { p_periodo: periodId });
  if (error) throw error;
  return data as CpadReport;
}
