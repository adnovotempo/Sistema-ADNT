import { supabase } from "@/lib/supabase";
export interface EbdReportLesson {
  id: string;
  turma_id: string;
  data_aula: string;
  titulo: string;
  status: string;
  visitantes: number;
  biblias: number;
  revistas: number;
  ofertas: number;
  matriculados: number | null;
  turma: { nome: string; congregacao_id: string };
  presencas: Array<{
    status: string;
    matricula_id: string;
    matricula: {
      pessoa_id: string;
      pessoa: { nome_completo: string } | null;
    } | null;
  }>;
}
export async function loadEbdReport(
  start: string,
  end: string,
  congregation?: string,
): Promise<EbdReportLesson[]> {
  const rows: EbdReportLesson[] = [];
  for (let offset = 0; ; offset += 500) {
    let q = supabase
      .from("ensino_aulas")
      .select(
        "id,turma_id,data_aula,titulo,status,visitantes,biblias,revistas,ofertas,matriculados,turma:ensino_turmas!inner(nome,congregacao_id),presencas:ensino_presencas(status,matricula_id,matricula:ensino_matriculas(pessoa_id,pessoa:pessoas(nome_completo)))",
      )
      .gte("data_aula", start)
      .lte("data_aula", end)
      .neq("status", "cancelada")
      .order("data_aula")
      .order("id")
      .range(offset, offset + 499);
    if (congregation) q = q.eq("turma.congregacao_id", congregation);
    const { data, error } = await q;
    if (error) throw error;
    rows.push(...((data ?? []) as unknown as EbdReportLesson[]));
    if (!data || data.length < 500) break;
  }
  return rows;
}
