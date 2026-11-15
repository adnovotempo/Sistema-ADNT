import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
const source = readFileSync(
  new URL("../src/utils/ebd.ts", import.meta.url),
  "utf8",
);
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const { aggregateEbd, quarterBounds, winners } = await import(
  "data:text/javascript;base64," + Buffer.from(compiled).toString("base64")
);
assert.deepEqual(quarterBounds(2026, 1), {
  start: "2026-01-01",
  end: "2026-03-31",
});
assert.deepEqual(quarterBounds(2028, 4), {
  start: "2028-10-01",
  end: "2028-12-31",
});
const lesson = (id, classe, date, records, ofertas = 0.1) => ({
  id,
  turma_id: classe,
  turma: { nome: classe },
  data_aula: date,
  status: "realizada",
  visitantes: 2,
  biblias: 3,
  revistas: 1,
  ofertas,
  matriculados: records.length,
  presencas: records.map(([student, status]) => ({
    matricula_id: student,
    status,
    matricula: { pessoa: { nome_completo: student } },
  })),
});
const rows = [
  lesson("1", "A", "2026-01-04", [
    ["Ana", "presente"],
    ["Bia", "falta"],
  ]),
  lesson(
    "2",
    "A",
    "2026-02-01",
    [
      ["Ana", "justificada"],
      ["Bia", "presente"],
      ["Caio", "presente"],
    ],
    0.2,
  ),
  {
    ...lesson("3", "B", "2026-02-01", [["Davi", "presente"]]),
    status: "cancelada",
  },
];
const report = aggregateEbd(rows);
assert.equal(report.classes.length, 1);
assert.equal(report.classes[0].presentes, 3);
assert.equal(report.classes[0].ausentes, 2);
assert.equal(report.classes[0].ofertas, 0.3);
assert.equal(report.students[0].nome, "Caio");
assert.equal(report.students[0].aulas, 1);
assert.deepEqual(report.students[0].meses, [0, 1, 0]);
assert.equal(
  winners(
    [
      { nome: "A", n: 2 },
      { nome: "B", n: 2 },
    ],
    (c) => c.n,
  ),
  "A · B",
);
assert.equal(
  winners([{ nome: "A", n: 0 }], (c) => c.n),
  "Sem pontuação",
);
console.log(
  "EBD: períodos, chamadas, matrícula posterior, empates, faltas justificadas e valores aprovados.",
);
