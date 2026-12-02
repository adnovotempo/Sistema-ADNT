import { PageTransition } from '@/components/common/PageTransition';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { MagazineBill } from "@/components/ebd/MagazineBill";
import { useEbdCongregation } from "@/hooks/useEbdCongregation";
import { usePermissions } from "@/hooks/usePermissions";
import { useToast } from "@/hooks/useToast";
import {
  loadMagazineBase,
  loadMagazinePeriod,
  magazineAction,
  magazineMoney,
  parseMagazineMoney,
  type MagazinePix,
} from "@/services/ebdMagazines";
import { magazinePixPayload } from "@/utils/magazinePix";
import { loadEbdReport, type EbdReportLesson } from "@/services/ebdReports";
import { aggregateEbd, quarterBounds } from "@/utils/ebd";
import { ReportExport } from "@/components/ui/ReportExport";

type Base = Awaited<ReturnType<typeof loadMagazineBase>>;
type Data = Awaited<ReturnType<typeof loadMagazinePeriod>>;
const emptyData: Data = {
  types: [],
  orders: [],
  payments: [],
  responsibles: [],
  students: [],
};
const emptyBase: Base = {
  periods: [],
  people: [],
  families: [],
  classes: [],
  pix: null,
};
const emptyPix: MagazinePix = {
  congregacao_id: "",
  chave: "",
  tipo: "cpf",
  beneficiario: "",
  banco: "",
  cidade: "",
};
export function EbdMagazinesPage() {
  const {
    congregacaoAtualId: cid,
    congregacoes,
    setCongregacaoAtual,
  } = useEbdCongregation();
  const { hasPermission } = usePermissions();
  const can = hasPermission("ensino.gerenciar");
  const { showToast } = useToast();
  const [base, setBase] = useState<Base>(emptyBase),
    [data, setData] = useState<Data>(emptyData),
    [pid, setPid] = useState("");
  const [tab, setTab] = useState("pedidos"),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [year, setYear] = useState(new Date().getFullYear()),
    [quarter, setQuarter] = useState(Math.floor(new Date().getMonth() / 3) + 1);
  const [editingType, setEditingType] = useState(""),
    [typeName, setTypeName] = useState(""),
    [price, setPrice] = useState(""),
    [personId, setPersonId] = useState(""),
    [classId, setClassId] = useState(""),
    [typeId, setTypeId] = useState(""),
    [quantity, setQuantity] = useState(1),
    [confirmed, setConfirmed] = useState(true);
  const [stockId, setStockId] = useState(""),
    [stockQty, setStockQty] = useState(1),
    [groupId, setGroupId] = useState(""),
    [payment, setPayment] = useState(""),
    [responsible, setResponsible] = useState("");
  const [pix, setPix] = useState<MagazinePix>(emptyPix),
    [search, setSearch] = useState(""),
    [source, setSource] = useState("");
  const [previous, setPrevious] = useState<Data | null>(null),
    [lessons, setLessons] = useState<EbdReportLesson[]>([]);
  const generation = useRef(0),
    context = useRef({ cid, pid });
  context.current = { cid, pid };
  const period = base.periods.find((p) => p.id === pid),
    editable = can && !period?.encerrado;
  const load = useCallback(async () => {
    const version = ++generation.current;
    setLoading(true);
    setError("");
    try {
      if (!cid) {
        setBase(emptyBase);
        setData(emptyData);
        return;
      }
      const b = await loadMagazineBase(cid);
      const selected = b.periods.some((p) => p.id === pid)
        ? pid
        : (b.periods[0]?.id ?? "");
      const d = selected ? await loadMagazinePeriod(selected) : emptyData;
      const p = b.periods.find((p) => p.id === selected);
      let prev: Data | null = null,
        report: EbdReportLesson[] = [];
      if (p) {
        const pq = p.trimestre === 1 ? 4 : p.trimestre - 1,
          py = p.trimestre === 1 ? p.ano - 1 : p.ano;
        const old = b.periods.find((x) => x.ano === py && x.trimestre === pq);
        if (old) prev = await loadMagazinePeriod(old.id);
        const bounds = quarterBounds(p.ano, p.trimestre);
        report = await loadEbdReport(bounds.start, bounds.end, cid);
      }
      if (version !== generation.current) return;
      setBase(b);
      setData(d);
      setPid(selected);
      setPix(b.pix ?? { ...emptyPix, congregacao_id: cid });
      setPrevious(prev);
      setLessons(report);
    } catch {
      if (version === generation.current) {
        setError(
          "Não foi possível carregar o controle de revistas. Confira se a atualização do banco foi aplicada e tente novamente.",
        );
        setData(emptyData);
      }
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }, [cid, pid]);
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  useEffect(() => {
    setBase(emptyBase);
    setData(emptyData);
    setPrevious(null);
    setLessons([]);
    setGroupId("");
    setSource("");
    setPersonId("");
    setClassId("");
    setTypeId("");
    setStockId("");
    setEditingType("");
    setTypeName("");
    setPrice("");
    setResponsible("");
    setPayment("");
    void load();
    return invalidate;
  }, [load, invalidate]);
  const action = async (
    name: string,
    values: Record<string, unknown>,
    after?: () => void,
  ) => {
    if (busy || !cid) return;
    const start = { cid, pid };
    setBusy(true);
    try {
      const id = await magazineAction(name, { periodo_id: pid, ...values });
      if (
        context.current.cid !== start.cid ||
        context.current.pid !== start.pid
      )
        return;
      showToast("Alteração salva.", "success");
      after?.();
      if (name === "abrir") setPid(id);
      else await load();
    } catch (e) {
      showToast(
        (e instanceof Error
          ? e.message
          : (e as { message?: string }).message) ||
          "Não foi possível salvar. Confira os dados e tente novamente.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  };
  const person = (id: string) => base.people.find((p) => p.id === id);
  const groups = useMemo(
    () =>
      Array.from(
        new Set(
          data.orders
            .filter((o) => o.confirmado)
            .map((o) => o.familia_id ?? o.pessoa_id),
        ),
      )
        .map((id) => {
          const orders = data.orders.filter(
            (o) => o.confirmado && (o.familia_id ?? o.pessoa_id) === id,
          );
          const family = base.families.find((f) => f.id === id),
            members = family
              ? base.people.filter((p) => p.familia_id === id)
              : base.people.filter((p) => p.id === id);
          const saved = data.responsibles.find(
            (r) => r.grupo_id === id,
          )?.pessoa_id;
          const resp =
            base.people.find((p) => p.id === saved) ??
            members.find((p) => p.papel_familia === "pai") ??
            members.find((p) => p.papel_familia === "mae") ??
            members[0];
          return {
            id,
            name: family
              ? `${String(family.codigo).padStart(3, "0")} · ${family.nome}`
              : (members[0]?.nome_completo ?? "Pessoa sem acesso"),
            orders,
            responsible: resp,
            total: orders.reduce(
              (s, o) => s + o.quantidade * o.preco_centavos,
              0,
            ),
            paid: data.payments
              .filter((p) => p.grupo_id === id)
              .reduce((s, p) => s + p.valor_centavos, 0),
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [base, data],
  );
  const group = groups.find((g) => g.id === groupId);
  useEffect(() => {
    setPayment("");
    setResponsible("");
  }, [groupId]);
  const counts = useMemo(
    () => ({
      confirmed: data.orders
        .filter((o) => o.confirmado)
        .reduce((s, o) => s + o.quantidade, 0),
      delivered: data.orders.reduce((s, o) => s + o.entregue, 0),
      received: data.types.reduce((s, t) => s + t.recebido, 0),
      total: groups.reduce((s, g) => s + g.total, 0),
      paid: groups.reduce((s, g) => s + g.paid, 0),
    }),
    [data, groups],
  );
  const students = useMemo(
    () => Array.from(new Set(data.students.map((s) => s.pessoa_id))),
    [data.students],
  );
  const oldStudents = previous
    ? new Set(previous.students.map((s) => s.pessoa_id)).size
    : null;
  const growth = oldStudents === null ? null : students.length - oldStudents;
  const aggregated = useMemo(() => aggregateEbd(lessons), [lessons]);
  const submit = (fn: () => void) => (e: FormEvent) => {
    e.preventDefault();
    try {
      fn();
    } catch (e) {
      showToast((e as Error).message, "error");
    }
  };
  const periodName = period
    ? `${period.trimestre}º trimestre de ${period.ano}`
    : "";
  const options = base.classes.map((c) => (
    <option key={c.id} value={c.id}>
      {c.nome}
    </option>
  ));
  const peopleOptions = base.people.map((p) => (
    <option key={p.id} value={p.id}>
      {p.nome_completo}
    </option>
  ));
  return (
    <div className="container-page space-y-6 py-8 sm:py-10">
      <Link
        to="/dashboard/ensino"
        className="inline-block text-sm font-semibold text-surface-600"
      >
        ← Voltar à EBD
      </Link>
      <SectionHeading
        eyebrow="Escola Bíblica Dominical"
        title="Revistas e alunos"
        description="Organize os pedidos, as entregas e as cobranças de cada trimestre."
      />
      <Card className="grid items-end gap-4 p-5 md:grid-cols-2">
        <Select
          name="mag-congregation"
          label="Congregação"
          value={cid ?? ""}
          disabled={busy || congregacoes.length < 2}
          onChange={(e) => {
            setPid("");
            setCongregacaoAtual(e.target.value);
          }}
        >
          {congregacoes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome_curto || c.nome}
            </option>
          ))}
        </Select>
        <Select
          name="mag-period"
          label="Trimestre"
          value={pid}
          disabled={busy}
          onChange={(e) => setPid(e.target.value)}
        >
          <option value="">Selecione</option>
          {base.periods.map((p) => (
            <option key={p.id} value={p.id}>
              {p.trimestre}º trimestre / {p.ano}
              {p.encerrado ? " · Encerrado" : ""}
            </option>
          ))}
        </Select>
      </Card>
      {can && (
        <details className="rounded-2xl border bg-white p-5">
          <summary className="cursor-pointer font-semibold">
            Abrir um trimestre
          </summary>
          <form
            onSubmit={submit(
              () =>
                void action("abrir", {
                  ano: year,
                  trimestre: quarter,
                  congregacao_id: cid,
                }),
            )}
            className="mt-4 grid items-end gap-4 sm:grid-cols-3"
          >
            <Input
              name="mag-year"
              label="Ano"
              type="number"
              min={2020}
              max={2200}
              required
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            />
            <Select
              name="mag-quarter"
              label="Trimestre"
              value={quarter}
              onChange={(e) => setQuarter(Number(e.target.value))}
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n}º trimestre
                </option>
              ))}
            </Select>
            <Button disabled={busy || !cid} type="submit">
              Abrir trimestre
            </Button>
          </form>
          <p className="mt-3 text-sm text-surface-500">
            Registra os alunos ativos neste momento. Novos alunos podem ser
            acrescentados ao histórico até o encerramento.
          </p>
        </details>
      )}
      {error ? (
        <Card className="p-6">
          <p role="alert">{error}</p>
          <Button className="mt-4" onClick={() => void load()}>
            Tentar novamente
          </Button>
        </Card>
      ) : loading ? (
        <p role="status">Carregando revistas e alunos...</p>
      ) : !period ? (
        <Card className="p-8 text-center">
          Nenhum trimestre aberto nesta congregação.
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["Pedidos confirmados", counts.confirmed],
              [
                "Entregues / recebidas",
                `${counts.delivered} / ${counts.received}`,
              ],
              ["Total a receber", magazineMoney(counts.total - counts.paid)],
              ["Alunos no trimestre", students.length],
            ].map(([label, value]) => (
              <Card key={label} className="p-4">
                <p className="text-xs font-semibold text-surface-500">
                  {label}
                </p>
                <p className="mt-2 text-2xl font-bold text-surface-950">
                  {value}
                </p>
              </Card>
            ))}
          </div>
          <SegmentedTabs
            label="Controle de revistas"
            value={tab}
            onChange={setTab}
            items={[
              { id: "pedidos", label: "Pedidos" },
              { id: "estoque", label: "Revistas e estoque" },
              { id: "cobrancas", label: "Cobranças" },
              { id: "alunos", label: "Alunos e gráficos" },
              { id: "pix", label: "Dados Pix" },
            ]}
          />
          {period.encerrado && (
            <p className="rounded-xl bg-surface-100 p-4 text-sm">
              Trimestre encerrado. Os registros permanecem disponíveis para
              consulta e exportação.
            </p>
          )}
          <PageTransition transitionKey={tab} className="space-y-6">
          {tab === "pedidos" && (
            <>
              {editable && (
                <Card className="p-5">
                  <h2 className="text-lg font-bold">Adicionar pedido</h2>
                  <form
                    className="mt-4 grid items-end gap-4 md:grid-cols-2 xl:grid-cols-3"
                    onSubmit={submit(
                      () =>
                        void action(
                          "pedido",
                          {
                            pessoa_id: personId,
                            turma_id: classId,
                            tipo_id: typeId,
                            quantidade: quantity,
                            confirmado: confirmed,
                          },
                          () => setPersonId(""),
                        ),
                    )}
                  >
                    <Select
                      name="mag-person"
                      label="Pessoa"
                      required
                      value={personId}
                      onChange={(e) => setPersonId(e.target.value)}
                    >
                      <option value="">Selecione a pessoa</option>
                      {peopleOptions}
                    </Select>
                    <Select
                      name="mag-class"
                      label="Classe"
                      required
                      value={classId}
                      onChange={(e) => setClassId(e.target.value)}
                    >
                      <option value="">Selecione a classe</option>
                      {options}
                    </Select>
                    <Select
                      name="mag-type"
                      label="Revista"
                      required
                      value={typeId}
                      onChange={(e) => setTypeId(e.target.value)}
                    >
                      <option value="">Selecione a revista</option>
                      {data.types.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nome} · {magazineMoney(t.preco_centavos)}
                        </option>
                      ))}
                    </Select>
                    <Input
                      name="mag-qty"
                      label="Quantidade"
                      type="number"
                      min={1}
                      max={100}
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                    />
                    <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-orange-600"
                        checked={confirmed}
                        onChange={(e) => setConfirmed(e.target.checked)}
                      />
                      Pedido confirmado pela pessoa
                    </label>
                    <Button
                      type="submit"
                      disabled={busy || !personId || !classId || !typeId}
                    >
                      Adicionar pedido
                    </Button>
                  </form>
                  <details className="mt-5 border-t pt-4">
                    <summary className="cursor-pointer text-sm font-semibold">
                      Reaproveitar pedidos de outro trimestre
                    </summary>
                    <div className="mt-4 flex flex-wrap items-end gap-3">
                      <Select
                        name="mag-source"
                        label="Trimestre de origem"
                        value={source}
                        onChange={(e) => setSource(e.target.value)}
                      >
                        <option value="">Selecione</option>
                        {base.periods
                          .filter((p) => p.id !== pid)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.trimestre}º / {p.ano}
                            </option>
                          ))}
                      </Select>
                      <Button
                        variant="outline"
                        disabled={busy || !source}
                        onClick={() =>
                          void action("copiar", { origem_id: source })
                        }
                      >
                        Copiar como não confirmados
                      </Button>
                    </div>
                    <p className="mt-2 text-sm text-surface-500">
                      Mantém tipos e preços da origem se ainda não cadastrados.
                      Confirme os pedidos antes da compra.
                    </p>
                  </details>
                </Card>
              )}
              <Card className="p-5">
                <Input
                  name="mag-search"
                  label="Buscar pedido"
                  placeholder="Nome da pessoa"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <div className="mt-4 space-y-3">
                  {data.orders
                    .filter((o) =>
                      (person(o.pessoa_id)?.nome_completo ?? "")
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    )
                    .map((o) => (
                      <div
                        key={o.id}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4"
                      >
                        <div className="min-w-0">
                          <p className="break-words font-bold">
                            {person(o.pessoa_id)?.nome_completo ??
                              "Pessoa indisponível"}
                          </p>
                          <p className="text-sm text-surface-600">
                            {
                              base.classes.find((c) => c.id === o.turma_id)
                                ?.nome
                            }{" "}
                            · {data.types.find((t) => t.id === o.tipo_id)?.nome}
                          </p>
                          <p className="mt-1 text-sm">
                            {o.quantidade} un. ·{" "}
                            {magazineMoney(o.quantidade * o.preco_centavos)} ·
                            Entregues: {o.entregue}/{o.quantidade}
                          </p>
                          <span
                            className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${o.confirmado ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-900"}`}
                          >
                            {o.confirmado
                              ? "Confirmado"
                              : "Aguardando confirmação"}
                          </span>
                        </div>
                        {editable && (
                          <div className="flex flex-wrap gap-2">
                            {!o.confirmado && (
                              <Button
                                size="sm"
                                disabled={busy}
                                onClick={() =>
                                  void action("confirmar", { id: o.id })
                                }
                              >
                                Confirmar
                              </Button>
                            )}
                            {o.confirmado && o.entregue < o.quantidade && (
                              <Button
                                size="sm"
                                disabled={busy}
                                onClick={() =>
                                  void action("entregar", {
                                    id: o.id,
                                    quantidade: 1,
                                  })
                                }
                              >
                                Entregar 1 unidade
                              </Button>
                            )}
                            {o.entregue === 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => {
                                  if (window.confirm("Excluir este pedido?"))
                                    void action("excluir", { id: o.id });
                                }}
                              >
                                Excluir
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  {!data.orders.length && (
                    <p className="py-6 text-center text-surface-500">
                      Ainda não há pedidos. Cadastre os tipos de revista em
                      Revistas e estoque.
                    </p>
                  )}
                </div>
              </Card>
            </>
          )}
          {tab === "estoque" && (
            <>
              {editable && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <Card className="p-5">
                    <h2 className="font-bold">Cadastrar tipo e preço</h2>
                    <form
                      className="mt-4 space-y-4"
                      onSubmit={submit(
                        () =>
                          void action(
                            editingType ? "preco" : "tipo",
                            {
                              tipo_id: editingType,
                              nome: typeName,
                              preco_centavos: parseMagazineMoney(price),
                            },
                            () => {
                              setEditingType("");
                              setTypeName("");
                              setPrice("");
                            },
                          ),
                      )}
                    >
                      <Input
                        disabled={!!editingType}
                        name="mag-name"
                        label="Tipo de revista"
                        placeholder="Ex.: Aluno · Adultos"
                        required
                        maxLength={120}
                        value={typeName}
                        onChange={(e) => setTypeName(e.target.value)}
                      />
                      <Input
                        name="mag-price"
                        label="Preço unitário (R$)"
                        inputMode="decimal"
                        placeholder="12,00"
                        required
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                      />
                      <Button type="submit" disabled={busy}>
                        {editingType
                          ? "Salvar novo preço"
                          : "Cadastrar revista"}
                      </Button>
                      {editingType && (
                        <Button
                          variant="outline"
                          onClick={() => {
                            setEditingType("");
                            setTypeName("");
                            setPrice("");
                          }}
                        >
                          Cancelar edição
                        </Button>
                      )}
                    </form>
                  </Card>
                  <Card className="p-5">
                    <h2 className="font-bold">Registrar recebimento</h2>
                    <form
                      className="mt-4 space-y-4"
                      onSubmit={submit(
                        () =>
                          void action("estoque", {
                            tipo_id: stockId,
                            quantidade: stockQty,
                          }),
                      )}
                    >
                      <Select
                        name="mag-stock-type"
                        label="Revista recebida"
                        required
                        value={stockId}
                        onChange={(e) => setStockId(e.target.value)}
                      >
                        <option value="">Selecione</option>
                        {data.types.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.nome}
                          </option>
                        ))}
                      </Select>
                      <Input
                        name="mag-stock-qty"
                        label="Quantidade recebida agora"
                        required
                        type="number"
                        min={1}
                        max={100000}
                        value={stockQty}
                        onChange={(e) => setStockQty(Number(e.target.value))}
                      />
                      <Button type="submit" disabled={busy || !stockId}>
                        Registrar recebimento
                      </Button>
                    </form>
                  </Card>
                </div>
              )}
              <Card className="overflow-x-auto p-5">
                <h2 className="mb-4 text-lg font-bold">
                  Resumo da compra e entrega
                </h2>
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead>
                    <tr>
                      {[
                        "Revista",
                        "Preço",
                        "Pedidos confirmados",
                        "Recebidas",
                        "Entregues",
                        "Disponíveis",
                        "Falta comprar",
                      ].map((h) => (
                        <th key={h} className="border-b p-3">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.types.map((t) => {
                      const ord = data.orders.filter((o) => o.tipo_id === t.id),
                        q = ord
                          .filter((o) => o.confirmado)
                          .reduce((s, o) => s + o.quantidade, 0),
                        d = ord.reduce((s, o) => s + o.entregue, 0);
                      return (
                        <tr key={t.id}>
                          <td className="p-3">{t.nome}</td>
                          <td>
                            {magazineMoney(t.preco_centavos)}
                            {editable &&
                              !data.orders.some(
                                (o) => o.tipo_id === t.id && o.confirmado,
                              ) && (
                                <button
                                  type="button"
                                  className="ml-2 text-xs font-bold text-primary-700 underline"
                                  disabled={busy}
                                  onClick={() => {
                                    setEditingType(t.id);
                                    setTypeName(t.nome);
                                    setPrice(
                                      (t.preco_centavos / 100)
                                        .toFixed(2)
                                        .replace(".", ","),
                                    );
                                    document
                                      .getElementById("mag-price")
                                      ?.focus();
                                  }}
                                >
                                  Editar
                                </button>
                              )}
                          </td>
                          <td>{q}</td>
                          <td>{t.recebido}</td>
                          <td>{d}</td>
                          <td>{t.recebido - d}</td>
                          <td>{Math.max(q - t.recebido, 0)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            </>
          )}
          {tab === "cobrancas" && (
            <>
              <Card className="p-5">
                <Select
                  name="mag-family"
                  label="Família / pessoa responsável"
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value)}
                >
                  <option value="">Selecione a cobrança</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} · Saldo {magazineMoney(g.total - g.paid)}
                    </option>
                  ))}
                </Select>
                <p className="mt-3 text-sm text-surface-500">
                  Somente pedidos confirmados são cobrados. Entregas e
                  pagamentos são controlados separadamente.
                </p>
              </Card>
              {group && (
                <>
                  <Card className="space-y-4 p-5">
                    <p className="text-sm">
                      Responsável sugerido:{" "}
                      <strong>
                        {group.responsible?.nome_completo ??
                          "Selecione um responsável"}
                      </strong>
                    </p>
                    {group.responsible && (
                      <p className="text-sm text-surface-600">
                        Contato:{" "}
                        {group.responsible.whatsapp ||
                          group.responsible.telefone ||
                          "Sem telefone cadastrado. Atualize o cadastro da pessoa antes do envio."}
                      </p>
                    )}
                    {editable && (
                      <div className="grid items-end gap-4 md:grid-cols-2">
                        <Select
                          name="mag-responsible"
                          label="Alterar responsável pela família"
                          value={responsible || group.responsible?.id || ""}
                          onChange={(e) => setResponsible(e.target.value)}
                        >
                          <option value="">Selecione</option>
                          {peopleOptions}
                        </Select>
                        <Button
                          variant="outline"
                          disabled={
                            busy || !(responsible || group.responsible?.id)
                          }
                          onClick={() =>
                            void action("responsavel", {
                              grupo_id: group.id,
                              pessoa_id: responsible || group.responsible?.id,
                            })
                          }
                        >
                          Salvar responsável
                        </Button>
                      </div>
                    )}
                    {editable && group.paid < group.total && (
                      <form
                        className="grid items-end gap-4 md:grid-cols-2"
                        onSubmit={submit(
                          () =>
                            void action(
                              "pagar",
                              {
                                grupo_id: group.id,
                                valor_centavos: parseMagazineMoney(payment),
                              },
                              () => setPayment(""),
                            ),
                        )}
                      >
                        <Input
                          name="mag-payment"
                          label="Pagamento recebido agora (R$)"
                          inputMode="decimal"
                          placeholder="0,00"
                          required
                          value={payment}
                          onChange={(e) => setPayment(e.target.value)}
                        />
                        <Button type="submit" disabled={busy}>
                          Registrar pagamento
                        </Button>
                      </form>
                    )}
                    <div className="text-sm text-surface-600">
                      {data.payments
                        .filter((p) => p.grupo_id === group.id)
                        .map((p) => (
                          <p key={p.id}>
                            Recebido em{" "}
                            {new Date(p.created_at).toLocaleDateString("pt-BR")}
                            : {magazineMoney(p.valor_centavos)}
                          </p>
                        ))}
                    </div>
                  </Card>
                  <MagazineBill
                    family={group.name}
                    congregation={
                      congregacoes.find((c) => c.id === cid)?.nome ?? ""
                    }
                    period={periodName}
                    paid={group.paid}
                    pix={base.pix}
                    rows={group.orders.map((o) => ({
                      id: o.id,
                      name:
                        person(o.pessoa_id)?.nome_completo ??
                        "Pessoa indisponível",
                      className:
                        base.classes.find((c) => c.id === o.turma_id)?.nome ??
                        "—",
                      type:
                        data.types.find((t) => t.id === o.tipo_id)?.nome ?? "—",
                      quantity: o.quantidade,
                      cents: o.preco_centavos,
                    }))}
                    onError={(message) => showToast(message, "error")}
                  />
                </>
              )}
            </>
          )}
          {tab === "alunos" && (
            <>
              <div className="flex flex-wrap gap-3">
                {editable && (
                  <Button
                    disabled={busy}
                    onClick={() => void action("alunos", {})}
                  >
                    Acrescentar novos alunos ao trimestre
                  </Button>
                )}
                <ReportExport
                  target="ebd-students-report"
                  filename="ebd-alunos-trimestre"
                />
              </div>
              <Card id="ebd-students-report" className="space-y-6 p-5">
                <h2 className="text-xl font-bold">EBD · {periodName}</h2>
                <p>{congregacoes.find((c) => c.id === cid)?.nome}</p>
                <p className="text-lg">
                  <strong>{students.length} pessoas matriculadas</strong>
                  {growth === null
                    ? " · Sem histórico do trimestre anterior para comparar."
                    : ` · ${growth >= 0 ? "+" : ""}${growth} em relação ao trimestre anterior (${oldStudents} alunos)${oldStudents ? ` · ${((growth / oldStudents) * 100).toFixed(1)}%` : ""}`}
                </p>
                <p className="text-sm text-surface-500">
                  Contagem por pessoa, sem duplicar quem frequenta mais de uma
                  classe. O histórico registra os alunos ativos na abertura e os
                  acrescentados depois.
                </p>
                <div className="grid gap-6 lg:grid-cols-2">
                  <div>
                    <h3 className="mb-4 font-bold">Alunos por classe</h3>
                    {base.classes.map((c) => {
                      const n = new Set(
                        data.students
                          .filter((s) => s.turma_id === c.id)
                          .map((s) => s.pessoa_id),
                      ).size;
                      return (
                        <div key={c.id} className="mb-4">
                          <p className="flex justify-between gap-3 text-sm">
                            <span>{c.nome}</span>
                            <strong>{n}</strong>
                          </p>
                          <div className="mt-2 h-3 rounded-full bg-surface-100">
                            <div
                              className="h-3 rounded-full bg-primary-600"
                              style={{
                                width: `${students.length ? (100 * n) / students.length : 0}%`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div>
                    <h3 className="mb-4 font-bold">
                      Recebimentos das revistas
                    </h3>
                    {[
                      ["Recebido", counts.paid],
                      ["Pendente", counts.total - counts.paid],
                    ].map(([label, value]) => (
                      <div key={label} className="mb-4">
                        <p className="flex justify-between gap-3 text-sm">
                          <span>{label}</span>
                          <strong>{magazineMoney(Number(value))}</strong>
                        </p>
                        <div className="mt-2 h-3 rounded-full bg-surface-100">
                          <div
                            className="h-3 rounded-full bg-primary-600"
                            style={{
                              width: `${counts.total ? (100 * Number(value)) / counts.total : 0}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="mb-4 font-bold">
                    Frequência das classes no trimestre
                  </h3>
                  {aggregated.classes.map((c) => (
                    <div key={c.id} className="mb-4">
                      <p className="flex justify-between text-sm">
                        <span>{c.nome}</span>
                        <strong>
                          {c.matriculados
                            ? Math.round((100 * c.presentes) / c.matriculados)
                            : 0}
                          %
                        </strong>
                      </p>
                      <div className="mt-2 h-3 rounded-full bg-surface-100">
                        <div
                          className="h-3 rounded-full bg-primary-600"
                          style={{
                            width: `${c.matriculados ? Math.min(100, (100 * c.presentes) / c.matriculados) : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                  {!aggregated.classes.length && (
                    <p className="text-sm text-surface-500">
                      Nenhuma aula registrada neste trimestre.
                    </p>
                  )}
                </div>
                <h3 className="font-bold">Pessoas matriculadas</h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[500px] text-left text-sm">
                    <thead>
                      <tr>
                        <th className="border-b p-3">Pessoa</th>
                        <th className="border-b p-3">Classe(s)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((id) => (
                        <tr key={id}>
                          <td className="border-b p-3">
                            {person(id)?.nome_completo ?? "Pessoa indisponível"}
                          </td>
                          <td className="border-b p-3">
                            {data.students
                              .filter((s) => s.pessoa_id === id)
                              .map(
                                (s) =>
                                  base.classes.find((c) => c.id === s.turma_id)
                                    ?.nome ?? "—",
                              )
                              .join(", ")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
          {tab === "pix" && (
            <Card className="p-5">
              <h2 className="text-lg font-bold">Pix do superintendente</h2>
              <p className="mt-2 text-sm text-surface-500">
                Usado somente nas cobranças de revistas desta congregação. Não
                altera o Pix de dízimos e ofertas.
              </p>
              <form
                className="mt-5 grid gap-4 md:grid-cols-2"
                onSubmit={submit(() => {
                  magazinePixPayload(pix, 100);
                  void action("pix", { ...pix, congregacao_id: cid });
                })}
              >
                <Select
                  label="Tipo da chave"
                  name="mag-pix-type"
                  value={pix.tipo}
                  disabled={!can}
                  onChange={(e) => setPix({ ...pix, tipo: e.target.value })}
                >
                  {[
                    ["cpf", "CPF"],
                    ["cnpj", "CNPJ"],
                    ["telefone", "Telefone"],
                    ["email", "E-mail"],
                    ["aleatoria", "Aleatória"],
                  ].map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </Select>
                <Input
                  name="mag-pix-key"
                  label="Chave Pix"
                  required
                  disabled={!can}
                  value={pix.chave}
                  onChange={(e) => setPix({ ...pix, chave: e.target.value })}
                />
                <Input
                  name="mag-pix-name"
                  label="Nome do favorecido (até 25 caracteres)"
                  maxLength={25}
                  required
                  disabled={!can}
                  value={pix.beneficiario}
                  onChange={(e) =>
                    setPix({ ...pix, beneficiario: e.target.value })
                  }
                />
                <Input
                  name="mag-pix-bank"
                  label="Banco"
                  required
                  maxLength={80}
                  disabled={!can}
                  value={pix.banco}
                  onChange={(e) => setPix({ ...pix, banco: e.target.value })}
                />
                <Input
                  name="mag-pix-city"
                  label="Cidade do favorecido"
                  required
                  maxLength={15}
                  disabled={!can}
                  value={pix.cidade}
                  onChange={(e) => setPix({ ...pix, cidade: e.target.value })}
                />
                {can && (
                  <Button type="submit" disabled={busy}>
                    Salvar dados Pix
                  </Button>
                )}
              </form>
              <p className="mt-4 text-sm text-surface-500">
                O QR Code será gerado localmente com o saldo da família. Confira
                os dados no aplicativo bancário antes de divulgar a primeira
                cobrança.
              </p>
            </Card>
          )}
          </PageTransition>
          {can && (
            <div className="flex justify-end">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      period.encerrado
                        ? "Reabrir este trimestre?"
                        : "Encerrar o trimestre? As alterações ficarão bloqueadas até a reabertura.",
                    )
                  )
                    void action("encerrar", {});
                }}
              >
                {period.encerrado ? "Reabrir trimestre" : "Encerrar trimestre"}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
