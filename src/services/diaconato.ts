import { supabase } from "@/lib/supabase";
import type { DiaconatoData, DiaconatoDuty } from "@/types/diaconato";
import { addDays, churchDate, monthWeeks } from '@/utils/diaconato';
export async function loadDiaconato(
  congregationId: string,
  year: number,
  month: number,
): Promise<DiaconatoData> {
  const weeks = monthWeeks(year, month);
  const { data, error } = await supabase.rpc("listar_diaconato_v2", {
    p_congregacao: congregationId,
    p_inicio: `${weeks[0]}T00:00:00-03:00`,
    p_fim: `${addDays(weeks[weeks.length - 1], 7)}T00:00:00-03:00`,
  });
  if (error) throw error;
  const result = data as DiaconatoData;
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  return { ...result, eventos_semanais: result.eventos, eventos: result.eventos.filter(e => churchDate(e.data_inicio).startsWith(prefix)) };
}
export async function saveDiaconatoRole(congregationId: string, id: string | null, name: string, description: string, active: boolean, order: number) {
  const { error } = await supabase.rpc('salvar_funcao_diaconato', {
    p_congregacao: congregationId, p_id: id, p_nome: name.trim(), p_descricao: description.trim(), p_ativo: active, p_ordem: order,
  });
  if (error) throw error;
}
export async function saveDiaconatoMember(
  congregationId: string,
  personId: string,
  classification: string,
  notes: string,
  active: boolean,
) {
  const { error } = await supabase.rpc("salvar_integrante_diaconato", {
    p_congregacao: congregationId,
    p_pessoa: personId,
    p_classificacao: classification,
    p_observacoes: notes,
    p_ativo: active,
  });
  if (error) throw error;
}
export async function saveDiaconatoSchedule(
  eventId: string,
  version: number,
  status: string,
  notes: string,
  duties: DiaconatoDuty[],
) {
  const { error } = await supabase.rpc("salvar_escala_diaconato", {
    p_evento: eventId,
    p_versao: version,
    p_status: status,
    p_observacoes: notes,
    p_funcoes: duties.map((d) => ({
      integrante_id: d.integrante_id || null,
      funcao: d.funcao.trim(),
      observacoes: d.observacoes.trim(),
    })),
  });
  if (error) throw error;
}
export function diaconatoError(error: unknown) {
  const message = (error as { message?: string })?.message ?? "";
  const known = [
    "Sem permissão",
    "Evento cancelado",
    "Esta escala foi alterada",
    "Preencha todos",
    "Selecione um integrante ativo",
    "Já existe uma função",
    "Nome da função",
  ];
  if (['PGRST202', '42P01', '42883'].includes((error as { code?: string })?.code ?? ''))
    return 'O banco de dados precisa da atualização do Diaconato. Aplique as migrations pendentes, incluindo 20261115233121_diaconato_funcoes.sql.';
  if ((error as { code?: string })?.code === '42501') return 'Seu usuário não tem permissão para acessar o diaconato desta congregação.';
  if (known.some((v) => message.startsWith(v))) return message;
  if (message.includes("diaconato_funcao_pessoa_unica"))
    return "A mesma pessoa está repetida na mesma função. Revise a escala.";
  return "Não foi possível salvar. Confira os dados, a atualização do banco e tente novamente.";
}
