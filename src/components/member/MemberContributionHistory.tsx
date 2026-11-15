import { History, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  CONTRIBUTION_KIND_LABELS,
  PIX_STATUS_LABELS,
  type MemberContributionRecord,
} from "@/types/member";
import { isoDateToBrazilian } from "@/utils/date";
const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});
const date = (item: MemberContributionRecord) =>
  item.data_lancamento
    ? isoDateToBrazilian(item.data_lancamento)
    : dateTime.format(new Date(item.data));
const kind = (item: MemberContributionRecord) =>
  item.categoria || CONTRIBUTION_KIND_LABELS[item.tipo];
const source = (item: MemberContributionRecord) =>
  item.origem === "pix"
    ? "Pix pelo portal"
    : "Lançamento vinculado ao seu cadastro";
function status(item: MemberContributionRecord) {
  return item.status === "aguardando_pagamento" &&
    item.expira_em &&
    new Date(item.expira_em).getTime() < Date.now()
    ? "expirado"
    : item.status;
}
function Status({ item }: { item: MemberContributionRecord }) {
  const value = status(item);
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${value === "pago" ? "bg-success-100 text-success-800" : value === "aguardando_pagamento" || value === "criando" ? "bg-warning-100 text-warning-800" : "bg-surface-100 text-surface-700"}`}
    >
      {PIX_STATUS_LABELS[value]}
    </span>
  );
}
export function MemberContributionHistory({
  history,
  loading,
  error,
  onRetry,
  syncingId,
  onSync,
}: {
  history: MemberContributionRecord[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  syncingId: string | null;
  onSync: (id: string) => Promise<void>;
}) {
  const action = (item: MemberContributionRecord) =>
    item.pix_id && status(item) === "aguardando_pagamento" ? (
      <Button
        size="sm"
        variant="outline"
        loading={syncingId === item.pix_id}
        onClick={() => void onSync(item.pix_id!)}
      >
        Abrir/atualizar
      </Button>
    ) : null;
  return (
    <Card className="mt-7 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-200 p-5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <History size={20} className="shrink-0 text-primary-600" />
          <div>
            <h2 className="font-bold text-surface-950">Meu histórico</h2>
            <p className="text-xs text-surface-500">
              Pix do portal e contribuições vinculadas ao seu cadastro no
              Financeiro. Cancelamentos não entram no total.
            </p>
          </div>
        </div>
        <Button size="sm" variant="ghost" disabled={loading} onClick={onRetry}>
          <RefreshCw size={15} />
          Atualizar histórico
        </Button>
      </div>
      {loading ? (
        <div
          className="flex justify-center py-14"
          role="status"
          aria-label="Carregando histórico"
        >
          <Loader2 size={22} className="animate-spin text-surface-500" />
        </div>
      ) : error ? (
        <div className="space-y-4 p-6 text-center">
          <p role="alert" className="text-sm text-surface-600">
            Não foi possível carregar o histórico. Verifique sua conexão e tente
            novamente.
          </p>
          <Button variant="outline" onClick={onRetry}>
            Tentar novamente
          </Button>
        </div>
      ) : !history.length ? (
        <p className="py-14 text-center text-sm text-surface-500">
          Você ainda não possui contribuições registradas.
        </p>
      ) : (
        <>
          <div className="divide-y divide-surface-100 sm:hidden">
            {history.map((item) => (
              <div key={item.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-bold">{kind(item)}</p>
                    <p className="mt-1 text-xs text-surface-500">
                      {date(item)}
                    </p>
                    <p className="mt-1 text-xs text-surface-500">
                      {source(item)}
                    </p>
                  </div>
                  <p className="shrink-0 font-extrabold">
                    {currency.format(item.valor)}
                  </p>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <Status item={item} />
                  {action(item)}
                </div>
              </div>
            ))}
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-surface-50 text-xs uppercase tracking-wide text-surface-500">
                <tr>
                  {["Data", "Tipo / origem", "Valor", "Situação", "Ação"].map(
                    (h) => (
                      <th key={h} className="px-5 py-3">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-100">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-4 text-surface-600">{date(item)}</td>
                    <td className="px-5 py-4">
                      <p className="font-semibold">{kind(item)}</p>
                      <p className="mt-1 text-xs text-surface-500">
                        {source(item)}
                      </p>
                    </td>
                    <td className="px-5 py-4 font-bold">
                      {currency.format(item.valor)}
                    </td>
                    <td className="px-5 py-4">
                      <Status item={item} />
                    </td>
                    <td className="px-5 py-4 text-right">{action(item)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}
