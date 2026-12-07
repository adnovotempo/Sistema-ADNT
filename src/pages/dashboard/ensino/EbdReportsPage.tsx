import { LOGO_URL } from '@/lib/appPaths';
import { ReportExport } from '@/components/ui/ReportExport';
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { BrazilianDateInput } from "@/components/ui/BrazilianDateInput";
import { useEbdCongregation } from "@/hooks/useEbdCongregation";
import { loadEbdReport, type EbdReportLesson } from "@/services/ebdReports";
import { aggregateEbd, quarterBounds, winners } from "@/utils/ebd";
import {
  todayIsoDate,
  isoDateToBrazilian,
  parseBrazilianDate,
} from "@/utils/date";
const money = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const rate = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
/** Relatórios da EBD. Com embedded, aparece dentro da aba Relatórios da página da EBD. */
export function EbdReportsPage({ embedded = false }: { embedded?: boolean }) {
  const { congregacaoAtualId, congregacoes, setCongregacaoAtual } = useEbdCongregation();
  const [mode, setMode] = useState("dia");
  const [day, setDay] = useState(isoDateToBrazilian(todayIsoDate()));
  const [year, setYear] = useState(new Date().getFullYear());
  const [quarter, setQuarter] = useState(
    Math.floor(new Date().getMonth() / 3) + 1,
  );
  const [rows, setRows] = useState<EbdReportLesson[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [classId, setClassId] = useState("");
  const date = parseBrazilianDate(day, { allowFuture: true }).iso;
  const { start, end } =
    mode === "dia"
      ? { start: date, end: date }
      : quarterBounds(year >= 1900 && year <= 2200 ? year : 2026, quarter);
  useEffect(() => {
    let active = true;
    setRows([]);
    setError("");
    if (!congregacaoAtualId || !start || !end || year < 1900 || year > 2200) return;
    setLoading(true);
    loadEbdReport(start, end, congregacaoAtualId ?? undefined)
      .then((r) => {
        if (active) setRows(r);
      })
      .catch(() => {
        if (active)
          setError(
            "Não foi possível carregar o relatório. Confira a atualização da EBD e tente novamente.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [start, end, year, congregacaoAtualId, retry]);
  const { classes, students } = useMemo(() => aggregateEbd(rows), [rows]);
  const selectedStudents = students.filter(
    (s) => !classId || s.turmaId === classId,
  );
  const pending = rows.filter((r) => r.status !== "realizada").length;
  const totals = classes.reduce(
    (t, c) => ({
      presentes: t.presentes + c.presentes,
      ausentes: t.ausentes + c.ausentes,
      visitantes: t.visitantes + c.visitantes,
      biblias: t.biblias + c.biblias,
      revistas: t.revistas + c.revistas,
      ofertas: Math.round((t.ofertas + c.ofertas) * 100) / 100,
    }),
    {
      presentes: 0,
      ausentes: 0,
      visitantes: 0,
      biblias: 0,
      revistas: 0,
      ofertas: 0,
    },
  );
  return (
    <div className={embedded ? "" : "container-page py-8 sm:py-10"}>
      <div className="print:hidden">
        {!embedded && <Link
          to="/dashboard/ensino"
          className="text-sm font-semibold text-primary-700"
        >
          ← Voltar à EBD
        </Link>}
        <div className={`${embedded ? "mb-6" : "my-6"} flex flex-wrap items-center justify-between gap-4`}>
          {embedded ? <h2 className="text-xl font-bold">Relatórios da EBD</h2> : <h1 className="text-3xl font-extrabold">Relatórios da EBD</h1>}
          <ReportExport target="ebd-report" filename={`relatorio-ebd-${mode}-${start}`} landscape width={1500} disabled={loading || !!error || classes.length === 0} />
        </div>
        <Card className="mb-6 grid gap-4 p-5 sm:grid-cols-3">
          <Select label="Congregação da EBD" value={congregacaoAtualId ?? ''} disabled={congregacoes.length < 2} onChange={e => setCongregacaoAtual(e.target.value)}>{congregacoes.map(c => <option key={c.id} value={c.id}>{c.nome_curto || c.nome}</option>)}</Select>
          <Select
            label="Período"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="dia">Resumo de uma data</option>
            <option value="trimestre">Trimestre</option>
          </Select>
          {mode === "dia" ? (
            <BrazilianDateInput
              label="Data da aula"
              value={day}
              onChange={setDay}
              allowFuture
            />
          ) : (
            <>
              <Input
                label="Ano"
                type="number"
                min="1900"
                max="2200"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
              />
              <Select
                label="Trimestre"
                value={quarter}
                onChange={(e) => setQuarter(Number(e.target.value))}
              >
                {[1, 2, 3, 4].map((q) => (
                  <option key={q} value={q}>
                    {q}º trimestre
                  </option>
                ))}
              </Select>
            </>
          )}
          <Select
            label="Registro e ranking da classe"
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
          >
            <option value="">Todas as classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </Select>
        </Card>
      </div>
      {loading ? (
        <p role="status">Carregando relatório…</p>
      ) : error ? (
        <Card className="p-6">
          <p role="alert">{error}</p>
          <Button className="mt-3" onClick={() => setRetry((v) => v + 1)}>
            Tentar novamente
          </Button>
        </Card>
      ) : (
        <section id="ebd-report" className="ebd-print-area space-y-6">
          <header className="flex items-center gap-4 border-b border-surface-200 pb-5">
            <img
              src={LOGO_URL}
              alt="AD Novo Tempo"
              className="h-16 w-auto object-contain"
            />
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-primary-700">
                Escola Bíblica Dominical
              </p>
              <h2 className="mt-1 text-2xl font-bold">
                {mode === "dia"
                  ? `Relatório de ${day}`
                  : `${quarter}º trimestre de ${year}`}
              </h2>
              <p className="text-sm text-surface-500">
                {congregacoes.find((c) => c.id === congregacaoAtualId)?.nome ??
                  "Congregações autorizadas"}
              </p>
            </div>
          </header>
          {pending > 0 && (
            <p className="rounded-xl bg-amber-50 p-4 text-amber-900">
              Relatório parcial: {pending} aula(s) ainda não concluída(s). Os
              totais consideram somente aulas realizadas.
            </p>
          )}
          {!classes.length ? (
            <Card className="p-8 text-center">
              Nenhuma aula concluída neste período.
            </Card>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  ["Presentes", totals.presentes],
                  ["Ausentes", totals.ausentes],
                  ["Assistência", totals.presentes + totals.visitantes],
                  ["Bíblias", totals.biblias],
                  ["Revistas", totals.revistas],
                  ["Ofertas", money(totals.ofertas)],
                ].map(([label, v]) => (
                  <Card key={label} className="p-4">
                    <p className="text-xs text-surface-500">{label}</p>
                    <p className="mt-2 text-2xl font-bold">{v}</p>
                  </Card>
                ))}
              </div>
              <Card className="overflow-x-auto p-5">
                <h3 className="mb-4 text-lg font-bold">
                  Consolidado de todas as classes
                </h3>
                <table className="report-table">
                  <thead>
                    <tr>
                      {[
                        "Classe",
                        "Aulas",
                        "Matriculados¹",
                        "Presentes",
                        "Ausentes",
                        "Visitantes",
                        "Assistência",
                        "Bíblias",
                        "Revistas",
                        "Ofertas",
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {classes.map((c) => (
                      <tr key={c.id}>
                        <th>{c.nome}</th>
                        <td>{c.aulas}</td>
                        <td>{c.matriculados}</td>
                        <td>{c.presentes}</td>
                        <td>{c.ausentes}</td>
                        <td>{c.visitantes}</td>
                        <td>{c.presentes + c.visitantes}</td>
                        <td>{c.biblias}</td>
                        <td>{c.revistas}</td>
                        <td>{money(c.ofertas)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-surface-500">
                  ¹ No trimestre, soma dos matriculados em cada chamada.
                  Ausentes incluem faltas justificadas. Ofertas são totais
                  informados pelas classes.
                </p>
              </Card>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {(["presentes", "biblias", "revistas", "ofertas"] as const).map(
                  (k, i) => (
                    <Card
                      key={k}
                      className="border-primary-100 bg-primary-50 p-5"
                    >
                      <Trophy className="mb-3 text-primary-700" size={21} />
                      <p className="text-xs font-bold uppercase text-primary-700">
                        {["Presença", "Bíblias", "Revistas", "Ofertas"][i]}
                      </p>
                      <p className="mt-2 font-bold">
                        {winners(classes, (c) => c[k])}
                      </p>
                      <p className="mt-2 text-xs text-surface-600">
                        Maior total absoluto; empates são compartilhados.
                      </p>
                    </Card>
                  ),
                )}
              </div>
              {mode === "trimestre" && (
                <Card className="p-5">
                  <h3 className="text-lg font-bold">Frequência por classe</h3>
                  <div className="mt-5 space-y-5">
                    {classes.map((c) => (
                      <div key={c.id}>
                        <div className="mb-2 flex justify-between gap-4 text-sm">
                          <strong>{c.nome}</strong>
                          <span>
                            {rate(c.presentes, c.presentes + c.ausentes)}% ·{" "}
                            {c.presentes} presenças / {c.presentes + c.ausentes}{" "}
                            chamadas
                          </span>
                        </div>
                        <div className="h-3 rounded-full bg-surface-100">
                          <div
                            className="h-full rounded-full bg-primary-600"
                            style={{
                              width: `${rate(c.presentes, c.presentes + c.ausentes)}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
              {mode === "trimestre" &&
                classes
                  .filter((c) => !classId || c.id === classId)
                  .map((c) => {
                    const ls = rows.filter(
                      (l) => l.turma_id === c.id && l.status === "realizada",
                    );
                    return (
                      <Card key={c.id} className="overflow-x-auto p-5">
                        <h3 className="text-lg font-bold">
                          {c.nome} · registro e destaques
                        </h3>
                        <p className="mb-4 mt-2 text-xs text-surface-500">
                          Ranking por percentual de presença; desempate por
                          presenças. P = presente, F = falta, J = justificada, —
                          = sem chamada. Aulas sem registro individual não
                          entram no percentual.
                        </p>
                        <table className="report-table">
                          <thead>
                            <tr>
                              <th>Posição</th>
                              <th>Aluno</th>
                              {ls.map((l) => (
                                <th key={l.id} title={l.titulo}>
                                  {l.data_aula.slice(8)}/
                                  {l.data_aula.slice(5, 7)}
                                </th>
                              ))}
                              <th>Mês 1</th>
                              <th>Mês 2</th>
                              <th>Mês 3</th>
                              <th>Total</th>
                              <th>Frequência</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedStudents
                              .filter((s) => s.turmaId === c.id)
                              .map((s, i, arr) => (
                                <tr key={s.id}>
                                  <td>
                                    {arr.findIndex(
                                      (a) =>
                                        a.presentes * s.aulas ===
                                          s.presentes * a.aulas &&
                                        a.presentes === s.presentes,
                                    ) + 1 || i + 1}
                                    º
                                  </td>
                                  <th>{s.nome}</th>
                                  {ls.map((l) => (
                                    <td key={l.id}>
                                      {(
                                        {
                                          presente: "P",
                                          falta: "F",
                                          justificada: "J",
                                        } as Record<string, string>
                                      )[s.dates[l.id]] ?? "—"}
                                    </td>
                                  ))}
                                  {s.meses.map((m, j) => (
                                    <td key={j}>{m}</td>
                                  ))}
                                  <td>
                                    {s.presentes}/{s.aulas}
                                  </td>
                                  <td>{rate(s.presentes, s.aulas)}%</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </Card>
                    );
                  })}
            </>
          )}
        </section>
      )}
    </div>
  );
}
