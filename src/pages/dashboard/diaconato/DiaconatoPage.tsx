import { LOGO_URL } from '@/lib/appPaths';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ClipboardList,
  Copy,
  Plus,
  Save,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ReportExport } from "@/components/ui/ReportExport";
import { PessoaAvatar } from "@/components/pessoas/PessoaAvatar";
import { useCongregation } from "@/hooks/useCongregation";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { usePermissions } from "@/hooks/usePermissions";
import { useToast } from "@/hooks/useToast";
import {
  loadDiaconato,
  saveDiaconatoMember,
  saveDiaconatoSchedule,
  diaconatoError,
  saveDiaconatoRole,
} from "@/services/diaconato";
import type {
  DiaconatoData,
  DiaconatoDuty,
  DiaconatoMember,
  DiaconatoEvent,
} from "@/types/diaconato";
import { isoDateToBrazilian } from "@/utils/date";

import { RoleCatalog } from "@/components/diaconato/RoleCatalog";
import { DutyEditor } from "@/components/diaconato/DutyEditor";
import { ScheduleOverview } from "@/components/diaconato/ScheduleOverview";

const EMPTY: DiaconatoData = {
  funcoes: [],
  integrantes: [],
  pessoas: [],
  eventos: [],
  escalas: [],
};
const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
function eventDate(event: DiaconatoEvent) {
  return new Date(event.data_inicio).toLocaleString(
    "pt-BR",
    event.dia_inteiro
      ? { dateStyle: "full", timeZone: "America/Sao_Paulo" }
      : {
          dateStyle: "full",
          timeStyle: "short",
          timeZone: "America/Sao_Paulo",
        },
  );
}
export function DiaconatoPage() {
  const congregation = useCongregation(),
    { usuario } = useCurrentUser(),
    { hasPermission } = usePermissions(),
    { showToast } = useToast();
  const allowed = congregation.congregacoes.filter(
    (c) => usuario?.scope === "global" || c.id === usuario?.congregacao_id,
  );
  const cid = allowed.some((c) => c.id === congregation.congregacaoAtualId)
    ? congregation.congregacaoAtualId
    : (allowed[0]?.id ?? null);
  const can = hasPermission("diaconato.gerenciar");
  const [data, setData] = useState<DiaconatoData>(EMPTY),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("escalas"),
    [month, setMonth] = useState(new Date().getMonth() + 1),
    [year, setYear] = useState(new Date().getFullYear());
  const [search, setSearch] = useState(""),
    [activeFilter, setActiveFilter] = useState("ativos"),
    [profile, setProfile] = useState("");
  const [memberForm, setMemberForm] = useState(false),
    [editing, setEditing] = useState(""),
    [personId, setPersonId] = useState(""),
    [classification, setClassification] = useState("Obreiro"),
    [memberNotes, setMemberNotes] = useState("");
  const [eventId, setEventId] = useState(""),
    [duties, setDuties] = useState<DiaconatoDuty[]>([]),
    [notes, setNotes] = useState(""),
    [status, setStatus] = useState<"rascunho" | "definida">("rascunho"),
    [version, setVersion] = useState(0),
    [dirty, setDirty] = useState(false);
  const request = useRef(0),
    context = useRef({ cid, month, year });
  context.current = { cid, month, year };
  const invalidate = useCallback(() => {
    request.current++;
  }, []);
  const load = useCallback(async () => {
    const token = ++request.current;
    setLoading(true);
    setError("");
    setData(EMPTY);
    try {
      const result = cid ? await loadDiaconato(cid, year, month) : EMPTY;
      if (token === request.current) setData(result);
    } catch (error) {
      if (token === request.current) setError(diaconatoError(error));
    } finally {
      if (token === request.current) setLoading(false);
    }
  }, [cid, year, month]);
  useEffect(() => {
    setEventId("");
    setProfile("");
    setMemberForm(false);
    setDirty(false);
    void load();
    return invalidate;
  }, [load, invalidate]);
  useEffect(() => {
    const saved = data.escalas.find((s) => s.evento_id === eventId);
    setDuties(saved?.funcoes ?? data.funcoes.filter(r => r.ativo).map((r, i) => ({ id: crypto.randomUUID(), funcao: r.nome, observacoes: r.descricao, integrante_id: null, ordem: i })));
    setNotes(saved?.observacoes ?? "");
    setStatus(saved?.status ?? "rascunho");
    setVersion(saved?.versao ?? 0);
    setDirty(false);
  }, [eventId, data.escalas, data.funcoes]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const discard = () =>
    !dirty ||
    window.confirm("Há alterações não salvas na escala. Deseja descartá-las?");
  const person = (id: string) => data.pessoas.find((p) => p.id === id);
  const memberName = (id: string | null) => {
    const m = data.integrantes.find((i) => i.id === id);
    return m
      ? (person(m.pessoa_id)?.nome_completo ?? "Cadastro indisponível")
      : "A definir";
  };
  const sorted = useMemo(
    () =>
      [...data.integrantes].sort((a, b) =>
        (
          data.pessoas.find((p) => p.id === a.pessoa_id)?.nome_completo ?? ""
        ).localeCompare(
          data.pessoas.find((p) => p.id === b.pessoa_id)?.nome_completo ?? "",
          "pt-BR",
        ),
      ),
    [data],
  );
  const visible = sorted.filter(
    (i) =>
      (activeFilter === "todos" || i.ativo === (activeFilter === "ativos")) &&
      `${person(i.pessoa_id)?.nome_completo ?? ""} ${i.classificacao}`
        .toLocaleLowerCase("pt-BR")
        .includes(search.toLocaleLowerCase("pt-BR")),
  );
  const event = (data.eventos_semanais ?? data.eventos).find((e) => e.id === eventId),
    saved = data.escalas.find((s) => s.evento_id === eventId),
    writable = can && event?.status !== "cancelado";
  const selectedMember = data.integrantes.find((i) => i.id === profile),
    selectedPerson = selectedMember ? person(selectedMember.pessoa_id) : null;
  const run = async (
    fn: () => Promise<void>,
    message: string,
    after?: () => void,
  ) => {
    if (busy) return;
    const start = context.current;
    setBusy(true);
    try {
      await fn();
      if (
        context.current.cid !== start.cid ||
        context.current.month !== start.month ||
        context.current.year !== start.year
      )
        return;
      showToast(message, "success");
      after?.();
      await load();
    } catch (e) {
      showToast(diaconatoError(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const openMember = (member?: DiaconatoMember) => {
    setEditing(member?.id ?? "");
    setPersonId(member?.pessoa_id ?? "");
    setClassification(member?.classificacao ?? "Obreiro");
    setMemberNotes(member?.observacoes ?? "");
    setMemberForm(true);
  };
  const submitMember = (e: FormEvent) => {
    e.preventDefault();
    if (!cid || !personId || !classification.trim()) return;
    const current = data.integrantes.find((i) => i.id === editing);
    void run(
      () =>
        saveDiaconatoMember(
          cid,
          personId,
          classification.trim(),
          memberNotes,
          current?.ativo ?? true,
        ),
      "Integrante salvo.",
      () => setMemberForm(false),
    );
  };
  const submitSchedule = (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;
    void run(
      () => saveDiaconatoSchedule(event.id, version, status, notes, duties),
      "Escala salva.",
      () => setDirty(false),
    );
  };
  const copy = async () => {
    if (!event) return;
    const text = [
      `ESCALA DO DIACONATO — ${event.titulo}`,
      congregation.congregacoes.find((c) => c.id === cid)?.nome ?? "",
      eventDate(event),
      status === "rascunho" ? "RASCUNHO" : "ESCALA DEFINIDA",
      "",
      ...duties.map(
        (d, i) =>
          `${i + 1}. ${d.funcao}: ${memberName(d.integrante_id)}${d.observacoes ? ` — ${d.observacoes}` : ""}`,
      ),
      notes ? `\nOrientações: ${notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      showToast("Escala copiada. Você pode colar no WhatsApp.", "success");
    } catch {
      showToast("Não foi possível copiar. Tente exportar a escala.", "error");
    }
  };
  return (
    <div className="container-page space-y-6 py-8 sm:py-10">
      <SectionHeading
        eyebrow="Serviço e organização"
        title="Diaconato"
        description="Obreiros, diáconos e funções de cada evento em um só lugar."
      />
      <Card className="grid items-end gap-4 p-5 md:grid-cols-3">
        <Select
          name="diaconato-congregacao"
          label="Congregação"
          value={cid ?? ""}
          disabled={busy || allowed.length < 2}
          onChange={(e) => {
            if (discard()) congregation.setCongregacaoAtual(e.target.value);
          }}
        >
          {allowed.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome_curto || c.nome}
            </option>
          ))}
        </Select>
        <Select
          name="diaconato-mes"
          label="Mês dos eventos"
          value={month}
          disabled={busy}
          onChange={(e) => {
            if (discard()) setMonth(Number(e.target.value));
          }}
        >
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </Select>
        <Select
          name="diaconato-ano"
          label="Ano"
          value={year}
          disabled={busy}
          onChange={(e) => {
            if (discard()) setYear(Number(e.target.value));
          }}
        >
          {Array.from(
            { length: 16 },
            (_, i) => new Date().getFullYear() - 10 + i,
          ).map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>
      </Card>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Equipe ativa", data.integrantes.filter((m) => m.ativo).length],
          ["Eventos no mês", data.eventos.length],
          [
            "Escalas definidas",
            data.escalas.filter(
              (s) =>
                s.status === "definida" &&
                data.eventos.some(
                  (e) => e.id === s.evento_id && e.status !== "cancelado",
                ),
            ).length,
          ],
          [
            "Eventos sem escala",
            data.eventos.filter(
              (e) =>
                e.status !== "cancelado" &&
                !data.escalas.some((s) => s.evento_id === e.id),
            ).length,
          ],
        ].map(([label, count]) => (
          <Card key={label} className="p-4">
            <p className="text-xs font-semibold text-surface-500">{label}</p>
            <p className="mt-2 text-2xl font-bold">{count}</p>
          </Card>
        ))}
      </div>
      <nav className="flex flex-wrap gap-2" aria-label="Áreas do diaconato">
        <Button
          variant={tab === "equipe" ? "primary" : "outline"}
          aria-pressed={tab === "equipe"}
          disabled={busy}
          onClick={() => {
            if (discard()) {
              setTab("equipe");
              setEventId("");
            }
          }}
        >
          <Users size={17} />
          Obreiros e diáconos
        </Button>
        <Button
          variant={tab === "escalas" ? "primary" : "outline"}
          aria-pressed={tab === "escalas"}
          disabled={busy}
          onClick={() => setTab("escalas")}
        >
          <ClipboardList size={17} />
          Escala mensal e eventos
        </Button>
        <Button variant={tab === "funcoes" ? "primary" : "outline"} disabled={busy} onClick={() => { if (discard()) { setTab("funcoes"); setEventId(""); } }}>Cadastro de funções</Button>
      </nav>
      {loading ? (
        <p role="status">Carregando diaconato...</p>
      ) : error ? (
        <Card className="p-6">
          <p role="alert">
            {error}
          </p>
          <Button className="mt-4" onClick={() => void load()}>
            Tentar novamente
          </Button>
        </Card>
      ) : !cid ? (
        <p>Nenhuma congregação disponível para esta conta.</p>
      ) : tab === "funcoes" ? (
        <RoleCatalog roles={data.funcoes} canEdit={can} busy={busy} onSave={(id, name, description, active, order, done) => { if (cid) void run(() => saveDiaconatoRole(cid, id, name, description, active, order), "Função salva.", done); }} />
      ) : tab === "equipe" ? (
        <>
          <Card className="grid items-end gap-4 p-5 md:grid-cols-3">
            <Input
              name="diaconato-busca"
              label="Buscar integrante"
              placeholder="Nome ou classificação"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              name="diaconato-ativos"
              label="Situação na equipe"
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value)}
            >
              <option value="ativos">Ativos</option>
              <option value="inativos">Inativos</option>
              <option value="todos">Todos</option>
            </Select>
            {can && (
              <Button disabled={busy} onClick={() => openMember()}>
                <Plus size={17} />
                Adicionar do cadastro
              </Button>
            )}
          </Card>
          {memberForm && can && (
            <Card className="p-5">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-bold">
                  {editing ? "Editar integrante" : "Adicionar integrante"}
                </h2>
                <Button
                  variant="ghost"
                  aria-label="Fechar formulário"
                  disabled={busy}
                  onClick={() => setMemberForm(false)}
                >
                  <X size={18} />
                </Button>
              </div>
              <form onSubmit={submitMember} className="mt-5 space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <Select
                    name="diaconato-pessoa"
                    label="Pessoa cadastrada"
                    required
                    value={personId}
                    disabled={!!editing || busy}
                    onChange={(e) => setPersonId(e.target.value)}
                  >
                    <option value="">Selecione a pessoa</option>
                    {data.pessoas
                      .filter(
                        (p) =>
                          p.id === personId ||
                          !data.integrantes.some(
                            (i) => i.pessoa_id === p.id && i.ativo,
                          ),
                      )
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome_completo}
                        </option>
                      ))}
                  </Select>
                  <Input
                    name="diaconato-classificacao"
                    label="Classificação no diaconato"
                    placeholder="Ex.: Obreiro, Diácono, Diaconisa"
                    required
                    maxLength={80}
                    value={classification}
                    disabled={busy}
                    onChange={(e) => setClassification(e.target.value)}
                  />
                </div>
                <Textarea
                  name="diaconato-notas"
                  label="Informações da equipe"
                  placeholder="Disponibilidade, orientações e outras informações gerais"
                  maxLength={2000}
                  value={memberNotes}
                  disabled={busy}
                  onChange={(e) => setMemberNotes(e.target.value)}
                />
                <p className="text-xs text-surface-500">
                  Nome, foto e contatos vêm do cadastro da pessoa. A
                  classificação aqui não altera o cargo eclesiástico.
                </p>
                <Button type="submit" disabled={busy || !personId}>
                  <Save size={17} />
                  Salvar integrante
                </Button>
              </form>
            </Card>
          )}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((m) => {
              const p = person(m.pessoa_id);
              return (
                <Card key={m.id} className="min-w-0 p-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <PessoaAvatar
                      nome={p?.nome_completo ?? "Cadastro indisponível"}
                      fotoUrl={p?.foto_url ?? null}
                    />
                    <div className="min-w-0">
                      <h2 className="break-words font-bold">
                        {p?.nome_completo ??
                          "Cadastro indisponível nesta congregação"}
                      </h2>
                      <p className="break-words text-sm text-primary-700">
                        {m.classificacao}
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 break-words text-sm text-surface-600">
                    {p?.whatsapp || p?.telefone || "Telefone não informado"}
                  </p>
                  <p className="mt-1 break-words text-sm text-surface-500">
                    {p?.cargos_eclesiasticos?.join(" · ") ||
                      "Cargo eclesiástico não informado"}
                  </p>
                  <span
                    className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-semibold ${m.ativo ? "bg-green-50 text-green-800" : "bg-surface-100 text-surface-600"}`}
                  >
                    {m.ativo ? "Ativo" : "Inativo"}
                  </span>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setProfile(profile === m.id ? "" : m.id)}
                    >
                      Informações
                    </Button>
                    {can && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy || !p}
                          onClick={() => openMember(m)}
                        >
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => {
                            if (
                              window.confirm(
                                m.ativo
                                  ? "Desativar integrante? As escalas anteriores serão preservadas."
                                  : "Reativar integrante?",
                              )
                            )
                              void run(
                                () =>
                                  saveDiaconatoMember(
                                    cid,
                                    m.pessoa_id,
                                    m.classificacao,
                                    m.observacoes,
                                    !m.ativo,
                                  ),
                                "Situação atualizada.",
                              );
                          }}
                        >
                          {m.ativo ? "Desativar" : "Reativar"}
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
          {!visible.length && (
            <Card className="p-8 text-center text-surface-500">
              Nenhum integrante encontrado. Adicione obreiros e diáconos a
              partir do cadastro de pessoas.
            </Card>
          )}
          {selectedMember && (
            <Card className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-bold">
                  {selectedPerson?.nome_completo ?? "Cadastro indisponível"}
                </h2>
                <Button
                  variant="ghost"
                  aria-label="Fechar informações"
                  onClick={() => setProfile("")}
                >
                  <X size={17} />
                </Button>
              </div>
              <dl className="grid gap-4 text-sm md:grid-cols-2">
                {[
                  ["Telefone", selectedPerson?.telefone],
                  ["WhatsApp", selectedPerson?.whatsapp],
                  ["E-mail", selectedPerson?.email],
                  [
                    "Nascimento",
                    isoDateToBrazilian(selectedPerson?.data_nascimento),
                  ],
                  ["Batismo", isoDateToBrazilian(selectedPerson?.data_batismo)],
                  ["Situação no cadastro", selectedPerson?.status],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="font-semibold text-surface-500">{label}</dt>
                    <dd className="mt-1 break-words">
                      {value || "Não informado"}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="whitespace-pre-wrap break-words text-sm">
                <strong>Informações da equipe: </strong>
                {selectedMember.observacoes || "Nenhuma informação adicional."}
              </p>
            </Card>
          )}
        </>
      ) : (
        <>
          <ScheduleOverview data={data} year={year} month={month} congregation={allowed.find(c => c.id === cid)?.nome ?? ""} disabled={busy || dirty} onEdit={setEventId} />
          <Card className="p-5">
            <Select
              name="diaconato-evento"
              label="Evento da Agenda"
              value={eventId}
              disabled={busy}
              onChange={(e) => {
                if (discard()) setEventId(e.target.value);
              }}
            >
              <option value="">Selecione um evento do mês</option>
              {(event && !data.eventos.some(e => e.id === event.id) ? [...data.eventos, event] : data.eventos).map((e) => (
                <option key={e.id} value={e.id}>
                  {new Date(e.data_inicio).toLocaleDateString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}{" "}
                  · {e.titulo} ·{" "}
                  {e.status === "cancelado"
                    ? "Cancelado"
                    : data.escalas.find((s) => s.evento_id === e.id)?.status ===
                        "definida"
                      ? "Escala definida"
                      : data.escalas.some((s) => s.evento_id === e.id)
                        ? "Rascunho"
                        : "Sem escala"}
                </option>
              ))}
            </Select>
            {!data.eventos.length && (
              <p className="mt-3 text-sm text-surface-500">
                Nenhum evento neste mês. Os eventos são cadastrados na Agenda da
                igreja.
              </p>
            )}
          </Card>
          {event && (
            <>
              <Card className="space-y-2 p-5">
                <h2 className="text-xl font-bold">{event.titulo}</h2>
                <p className="text-sm text-surface-600">
                  {eventDate(event)}
                  {event.local ? ` · ${event.local}` : ""}
                </p>
                {event.status === "cancelado" && (
                  <p role="status" className="font-semibold text-error-700">
                    Evento cancelado. Escala disponível somente para consulta.
                  </p>
                )}
                {saved && (
                  <p className="text-xs text-surface-500">
                    Última atualização:{" "}
                    {new Date(saved.updated_at).toLocaleString("pt-BR", {
                      timeZone: "America/Sao_Paulo",
                    })}
                  </p>
                )}
              </Card>
              <form onSubmit={submitSchedule} className="space-y-5">
                <Card className="space-y-5 p-5">
                  <div className="grid items-end gap-4 md:grid-cols-2">
                    <Select
                      name="diaconato-status"
                      label="Situação da escala"
                      value={status}
                      disabled={!writable || busy}
                      onChange={(e) => {
                        setStatus(e.target.value as "rascunho" | "definida");
                        setDirty(true);
                      }}
                    >
                      <option value="rascunho">Rascunho</option>
                      <option value="definida">Definida</option>
                    </Select>
                    {writable && (
                      <Button
                        disabled={busy || duties.length >= 200}
                        onClick={() => {
                          setDuties((rows) => [
                            ...rows,
                            {
                              id: crypto.randomUUID(),
                              funcao: "",
                              integrante_id: null,
                              observacoes: "",
                              ordem: rows.length,
                            },
                          ]);
                          setDirty(true);
                        }}
                      >
                        <Plus size={17} />
                        Função personalizada
                      </Button>
                    )}
                  </div>
                  <p className="text-sm text-surface-500">Selecione uma função cadastrada ou adicione uma função personalizada. Marque um ou mais obreiros para cada função.</p>
                  <DutyEditor duties={duties} roles={data.funcoes} members={sorted.map(m => ({ id: m.id, name: memberName(m.id), active: m.ativo }))} disabled={!writable || busy} onChange={rows => { setDuties(rows); setDirty(true); }} />
                  <Textarea
                    name="diaconato-orientacoes"
                    label="Orientações gerais (opcional)"
                    maxLength={2000}
                    value={notes}
                    disabled={!writable || busy}
                    onChange={(e) => {
                      setNotes(e.target.value);
                      setDirty(true);
                    }}
                  />
                  {writable && (
                    <div className="flex flex-wrap items-center gap-3">
                      <Button type="submit" disabled={busy}>
                        <Save size={17} />
                        Salvar escala
                      </Button>
                      {dirty && (
                        <p className="text-sm font-semibold text-amber-800">
                          Alterações ainda não salvas
                        </p>
                      )}
                    </div>
                  )}
                </Card>
              </form>
              <div className="flex flex-wrap gap-2">
                <ReportExport
                  target="diaconato-report"
                  filename={`escala-diaconato-${event.id}`}
                  width={1000}
                  disabled={!duties.length || dirty || busy}
                />
                <Button
                  variant="outline"
                  disabled={!duties.length || dirty || busy}
                  onClick={() => void copy()}
                >
                  <Copy size={16} />
                  Copiar escala
                </Button>
              </div>
              {dirty && (
                <p className="text-sm text-surface-500">
                  Salve a escala antes de copiar ou exportar.
                </p>
              )}
              <Card
                id="diaconato-report"
                className="space-y-5 overflow-hidden p-5"
              >
                <header className="flex items-center gap-4 border-b border-primary-200 pb-5">
                  <img
                    src={LOGO_URL}
                    alt="AD Novo Tempo"
                    style={{ height: 64, width: "auto" }}
                  />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-primary-700">
                      AD Novo Tempo · Diaconato
                    </p>
                    <h2 className="mt-1 text-xl font-bold">{event.titulo}</h2>
                    <p className="mt-1 text-sm">
                      {allowed.find((c) => c.id === cid)?.nome}
                    </p>
                  </div>
                </header>
                <p className="text-sm">
                  {eventDate(event)}
                  {event.local ? ` · ${event.local}` : ""}
                </p>
                <p className="text-xs font-bold uppercase">
                  {event.status === "cancelado" ? "EVENTO CANCELADO · " : ""}
                  {status === "rascunho" ? "Rascunho" : "Escala definida"}
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead className="bg-primary-50">
                      <tr>
                        <th className="p-3">Nº</th>
                        <th className="p-3">Função</th>
                        <th className="p-3">Responsável</th>
                        <th className="p-3">Orientação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {duties.map((d, i) => (
                        <tr key={d.id} className="border-b border-surface-100">
                          <td className="p-3">{i + 1}</td>
                          <td className="break-words p-3">{d.funcao}</td>
                          <td className="break-words p-3">
                            {memberName(d.integrante_id)}
                          </td>
                          <td className="break-words p-3">
                            {d.observacoes || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {notes && (
                  <p className="whitespace-pre-wrap break-words text-sm">
                    <strong>Orientações gerais: </strong>
                    {notes}
                  </p>
                )}
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
