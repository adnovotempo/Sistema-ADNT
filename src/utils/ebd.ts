import type { EbdReportLesson } from "../services/ebdReports";
export const quarterBounds = (year: number, quarter: number) => {
  const start = `${year}-${String((quarter - 1) * 3 + 1).padStart(2, "0")}-01`;
  const end = new Date(Date.UTC(year, quarter * 3, 0))
    .toISOString()
    .slice(0, 10);
  return { start, end };
};
export function aggregateEbd(lessons: EbdReportLesson[]) {
  const classes = new Map<
    string,
    {
      id: string;
      nome: string;
      aulas: number;
      matriculados: number;
      presentes: number;
      ausentes: number;
      visitantes: number;
      biblias: number;
      revistas: number;
      ofertas: number;
    }
  >();
  const students = new Map<
    string,
    {
      id: string;
      nome: string;
      classe: string;
      turmaId: string;
      presentes: number;
      aulas: number;
      meses: number[];
      dates: Record<string, string>;
    }
  >();
  for (const l of lessons.filter((l) => l.status === "realizada")) {
    const c = classes.get(l.turma_id) ?? {
      id: l.turma_id,
      nome: l.turma.nome,
      aulas: 0,
      matriculados: 0,
      presentes: 0,
      ausentes: 0,
      visitantes: 0,
      biblias: 0,
      revistas: 0,
      ofertas: 0,
    };
    c.aulas++;
    c.matriculados += l.matriculados ?? l.presencas.length;
    c.presentes += l.presencas.filter((p) => p.status === "presente").length;
    c.ausentes += l.presencas.filter((p) => p.status !== "presente").length;
    c.visitantes += l.visitantes;
    c.biblias += l.biblias;
    c.revistas += l.revistas;
    c.ofertas += Math.round(Number(l.ofertas) * 100);
    classes.set(c.id, c);
    for (const p of l.presencas) {
      const key = `${l.turma_id}:${p.matricula_id}`;
      const st = students.get(key) ?? {
        id: key,
        nome: p.matricula?.pessoa?.nome_completo ?? "Cadastro indisponível",
        classe: c.nome,
        turmaId: c.id,
        presentes: 0,
        aulas: 0,
        meses: [0, 0, 0],
        dates: {},
      };
      st.aulas++;
      st.dates[l.id] = p.status;
      if (p.status === "presente") {
        st.presentes++;
        st.meses[(Number(l.data_aula.slice(5, 7)) - 1) % 3]++;
      }
      students.set(key, st);
    }
  }
  return {
    classes: [...classes.values()].map((c) => ({
      ...c,
      ofertas: c.ofertas / 100,
    })),
    students: [...students.values()].sort(
      (a, b) =>
        b.presentes / b.aulas - a.presentes / a.aulas ||
        b.presentes - a.presentes ||
        a.nome.localeCompare(b.nome, "pt-BR"),
    ),
  };
}
export function winners<T extends { nome: string }>(
  classes: T[],
  value: (c: T) => number,
) {
  const max = Math.max(0, ...classes.map(value));
  return max > 0
    ? classes
        .filter((c) => value(c) === max)
        .map((c) => c.nome)
        .join(" · ")
    : "Sem pontuação";
}
