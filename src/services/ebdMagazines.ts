import { supabase } from "@/lib/supabase";
export interface MagazinePeriod {
  id: string;
  congregacao_id: string;
  ano: number;
  trimestre: number;
  encerrado: boolean;
}
export interface MagazineType {
  id: string;
  periodo_id: string;
  nome: string;
  preco_centavos: number;
  recebido: number;
}
export interface MagazineOrder {
  id: string;
  periodo_id: string;
  tipo_id: string;
  pessoa_id: string;
  turma_id: string;
  familia_id: string | null;
  quantidade: number;
  entregue: number;
  preco_centavos: number;
  confirmado: boolean;
}
export interface EbdPerson {
  id: string;
  nome_completo: string;
  familia_id: string | null;
  papel_familia: string | null;
  whatsapp: string | null;
  telefone: string | null;
  foto_url: string | null;
}
export interface MagazinePix {
  congregacao_id: string;
  chave: string;
  tipo: string;
  beneficiario: string;
  banco: string;
  cidade: string;
}
export interface MagazineStudent {
  periodo_id: string;
  pessoa_id: string;
  turma_id: string;
}
export interface MagazinePayment {
  id: string;
  periodo_id: string;
  grupo_id: string;
  valor_centavos: number;
  created_at: string;
}
export interface MagazineResponsible {
  periodo_id: string;
  grupo_id: string;
  pessoa_id: string;
}
async function all<T>(
  table: string,
  field: string,
  value: string,
  columns = "*",
): Promise<T[]> {
  const rows: T[] = [];
  for (let n = 0; ; n += 500) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .eq(field, value)
      .order(
        table === "ebd_revista_pix"
          ? "congregacao_id"
          : table === "ebd_revista_responsaveis"
            ? "grupo_id"
            : table === "ebd_alunos_trimestre"
              ? "pessoa_id"
              : "id",
      )
      .range(n, n + 499);
    if (error) throw error;
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < 500) return rows;
  }
}
export async function loadMagazineBase(cid: string) {
  const [periods, register, classes, pix] = await Promise.all([
    all<MagazinePeriod>("ebd_revista_periodos", "congregacao_id", cid),
    supabase.rpc("cadastro_revistas_ebd", { p_congregacao: cid }),
    supabase
      .from("ensino_turmas")
      .select("id,nome")
      .eq("congregacao_id", cid)
      .eq("tipo", "ebd")
      .order("ordem")
      .order("nome"),
    all<MagazinePix>("ebd_revista_pix", "congregacao_id", cid),
  ]);
  if (register.error) throw register.error;
  const { people, families } = register.data as {
    people: EbdPerson[];
    families: { id: string; nome: string; codigo: number }[];
  };
  if (classes.error) throw classes.error;
  return {
    periods: periods.sort((a, b) => b.ano - a.ano || b.trimestre - a.trimestre),
    people: people.sort((a, b) =>
      a.nome_completo.localeCompare(b.nome_completo, "pt-BR"),
    ),
    families,
    classes: classes.data as { id: string; nome: string }[],
    pix: (pix[0] ?? null) as MagazinePix | null,
  };
}
export async function loadMagazinePeriod(pid: string) {
  const [types, orders, payments, responsibles, students] = await Promise.all([
    all<MagazineType>("ebd_revista_tipos", "periodo_id", pid),
    all<MagazineOrder>("ebd_revista_pedidos", "periodo_id", pid),
    all<MagazinePayment>("ebd_revista_pagamentos", "periodo_id", pid),
    all<MagazineResponsible>("ebd_revista_responsaveis", "periodo_id", pid),
    all<MagazineStudent>("ebd_alunos_trimestre", "periodo_id", pid),
  ]);
  return { types, orders, payments, responsibles, students };
}
export async function magazineAction(
  action: string,
  data: Record<string, unknown>,
): Promise<string> {
  const { data: result, error } = await supabase.rpc("gerenciar_revistas_ebd", {
    p_acao: action,
    p_dados: data,
  });
  if (error) throw error;
  return result as string;
}
export const magazineMoney = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export function parseMagazineMoney(text: string) {
  // Aceita "R$ 1.234,56" (campo formatado) e "15,00".
  let clean = text.trim().replace(/\s|R\$/g, "");
  if (clean.includes(",")) clean = clean.replace(/\./g, "");
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(clean))
    throw new Error("Informe um valor como 15,00.");
  const n = Math.round(Number(clean.replace(",", ".")) * 100);
  if (!Number.isSafeInteger(n) || n > 2147483647)
    throw new Error("Valor inválido.");
  return n;
}
