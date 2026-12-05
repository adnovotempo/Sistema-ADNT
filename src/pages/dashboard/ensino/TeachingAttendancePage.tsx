import { useAreaContext } from '@/contexts/LeaderScope';
import { PessoaAvatar } from '@/components/pessoas/PessoaAvatar';
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ClipboardCheck, Save, UserRound } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/hooks/useToast";
import {
  getAttendanceRoster,
  getTeachingLessonById,
  saveAttendance,
  type LessonTotals,
} from "@/services/ensino";
import type {
  AttendanceRecord,
  AttendanceRosterItem,
  AttendanceStatus,
  TeachingLesson,
} from "@/types/ensino";
import { ATTENDANCE_STATUS_LABELS } from "@/types/ensino";

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });

export function TeachingAttendancePage() {
  const { id: turmaId, aulaId } = useParams();
  const navigate = useNavigate();
  const { ensinoBase } = useAreaContext();
  const { showToast } = useToast();
  const [lesson, setLesson] = useState<TeachingLesson | null>(null);
  const [roster, setRoster] = useState<AttendanceRosterItem[]>([]);
  const [records, setRecords] = useState<
    Record<string, { status: AttendanceStatus | ""; observacoes: string }>
  >({});
  const [totals, setTotals] = useState<LessonTotals>({
    visitantes: 0,
    biblias: 0,
    revistas: 0,
    ofertas: 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!turmaId || !aulaId) return;
    let active = true;
    setLoading(true);
    void Promise.all([
      getTeachingLessonById(aulaId),
      getAttendanceRoster(aulaId, turmaId),
    ])
      .then(([lessonItem, rosterItems]) => {
        if (!active || !lessonItem || lessonItem.turma_id !== turmaId) {
          if (active) setError(true);
          return;
        }
        setLesson(lessonItem);
        setTotals({
          visitantes: lessonItem.visitantes ?? 0,
          biblias: lessonItem.biblias ?? 0,
          revistas: lessonItem.revistas ?? 0,
          ofertas: Number(lessonItem.ofertas ?? 0),
        });
        setRoster(rosterItems);
        setRecords(
          Object.fromEntries(
            rosterItems.map((entry) => [
              entry.id,
              {
                status: entry.attendance?.status ?? "",
                observacoes: entry.attendance?.observacoes ?? "",
              },
            ]),
          ),
        );
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [aulaId, turmaId]);

  const summary = useMemo(
    () =>
      Object.values(records).reduce(
        (result, record) => ({
          ...result,
          [record.status || "pendente"]:
            result[record.status || "pendente"] + 1,
        }),
        { presente: 0, falta: 0, justificada: 0, pendente: 0 },
      ),
    [records],
  );

  const submit = async () => {
    if (!aulaId) return;
    if (summary.pendente) {
      showToast("Marque a presença de todos os alunos.", "error");
      return;
    }
    if (
      Object.values(totals).some((v) => !Number.isFinite(v) || v < 0) ||
      ["visitantes", "biblias", "revistas"].some(
        (k) => !Number.isInteger(totals[k as keyof LessonTotals]),
      )
    ) {
      showToast("Informe totais válidos.", "error");
      return;
    }
    const payload: AttendanceRecord[] = roster.map((entry) => ({
      aula_id: aulaId,
      matricula_id: entry.id,
      status: records[entry.id]?.status || "falta",
      observacoes: records[entry.id]?.observacoes.trim() || null,
    }));
    setSaving(true);
    try {
      await saveAttendance(aulaId, payload, totals);
      showToast("Chamada salva com sucesso.", "success");
      navigate(`${ensinoBase}/turmas/${turmaId}`);
    } catch {
      showToast("Não foi possível salvar a chamada.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <div className="container-page py-10">
        <div className="h-40 animate-pulse rounded-2xl bg-surface-100" />
        <div className="mt-6 h-80 animate-pulse rounded-2xl bg-surface-100" />
      </div>
    );
  if (error || !lesson || !turmaId)
    return (
      <div className="container-page py-10">
        <Card className="p-8 text-center">
          <h1 className="text-xl font-bold">Aula não encontrada</h1>
          <Button
            className="mt-5"
            variant="outline"
            onClick={() => navigate(ensinoBase)}
          >
            Voltar à EBD
          </Button>
        </Card>
      </div>
    );

  return (
    <div className="container-page py-8 sm:py-10">
      <button
        type="button"
        onClick={() => navigate(`${ensinoBase}/turmas/${turmaId}`)}
        className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"
      >
        <ArrowLeft size={17} />
        Voltar à turma
      </button>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700">
            <ClipboardCheck size={27} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">
              Chamada
            </p>
            <h1 className="mt-1 text-3xl font-extrabold text-surface-950">
              {lesson.titulo}
            </h1>
            <p className="mt-1 text-sm text-surface-500">
              {dateFormatter.format(new Date(`${lesson.data_aula}T00:00:00Z`))}{" "}
              · {lesson.turma?.nome}
            </p>
          </div>
        </div>
        <Button
          onClick={() => void submit()}
          loading={saving}
          disabled={summary.pendente > 0}
        >
          <Save size={17} />
          Concluir e salvar aula
        </Button>
      </div>
      <div className="mt-7 grid gap-4 sm:grid-cols-4">
        <Summary
          label="Matriculados"
          value={roster.length}
          className="text-surface-900"
        />
        <Summary
          label="Presentes"
          value={summary.presente}
          className="text-success-700"
        />
        <Summary
          label="Faltas"
          value={summary.falta}
          className="text-error-700"
        />
        <Summary
          label="Justificadas"
          value={summary.justificada}
          className="text-primary-700"
        />
      </div>
      <Card className="mt-6 p-5">
        <h2 className="font-bold">Relatório da aula</h2>
        <p className="my-3 text-sm text-surface-500">
          Total de assistência: {summary.presente + totals.visitantes}.
          Pendentes na chamada: {summary.pendente}.
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ["visitantes", "Visitantes"],
              ["biblias", "Bíblias"],
              ["revistas", "Revistas"],
              ["ofertas", "Ofertas (R$)"],
            ] as const
          ).map(([key, label]) => (
            <Input
              key={key}
              label={label}
              type="number"
              min="0"
              step={key === "ofertas" ? "0.01" : "1"}
              value={totals[key]}
              onChange={(e) =>
                setTotals((v) => ({ ...v, [key]: Number(e.target.value) }))
              }
            />
          ))}
        </div>
        <p className="mt-3 text-xs text-surface-500">
          As ofertas deste relatório não geram lançamento financeiro
          automaticamente.
        </p>
      </Card>
      {roster.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Nenhum aluno ativo"
            description="Matricule alunos na turma antes de realizar a chamada."
            icon={UserRound}
          />
        </div>
      ) : (
        <Card className="mt-6 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-surface-50 text-xs uppercase tracking-wide text-surface-500">
                <tr>
                  <th className="px-5 py-3">Aluno</th>
                  <th className="px-5 py-3">Presença</th>
                  <th className="px-5 py-3">Observação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-100">
                {roster.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <PessoaAvatar nome={entry.pessoa?.nome_completo || "Pessoa"} fotoUrl={entry.pessoa?.foto_url ?? null} className="h-9 w-9" />
                        <span className="font-bold text-surface-950">
                          {entry.pessoa?.nome_completo || "Pessoa indisponível"}
                        </span>
                      </div>
                    </td>
                    <td className="w-56 px-5 py-4">
                      <Select
                        name={`presenca_${entry.id}`}
                        value={records[entry.id]?.status ?? ""}
                        onChange={(event) =>
                          setRecords((current) => ({
                            ...current,
                            [entry.id]: {
                              ...current[entry.id],
                              status: event.target.value as AttendanceStatus,
                            },
                          }))
                        }
                      >
                        <option value="">Selecionar presença</option>
                        {Object.entries(ATTENDANCE_STATUS_LABELS).map(
                          ([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ),
                        )}
                      </Select>
                    </td>
                    <td className="px-5 py-4">
                      <Input
                        name={`observacao_${entry.id}`}
                        value={records[entry.id]?.observacoes ?? ""}
                        onChange={(event) =>
                          setRecords((current) => ({
                            ...current,
                            [entry.id]: {
                              ...current[entry.id],
                              observacoes: event.target.value,
                            },
                          }))
                        }
                        placeholder="Opcional"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function Summary({
  label,
  value,
  className,
}: {
  label: string;
  value: number;
  className: string;
}) {
  return (
    <Card className="p-5">
      <p className="text-xs font-semibold text-surface-500">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold ${className}`}>{value}</p>
    </Card>
  );
}
