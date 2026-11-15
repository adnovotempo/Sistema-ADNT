import { useEffect, useState } from "react";
import { Copy, Gift } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Card } from "@/components/ui/Card";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/hooks/useToast";

interface Config { congregacao_id: string; ativo: boolean; grupo_id: string; hora: number; mensagem: string; }
interface Person { id: string; nome_completo: string; nome_preferencial: string | null; data_nascimento: string; }
const defaultMessage = "Hoje celebramos a vida de {nome}! 🎉 A AD Novo Tempo deseja um feliz aniversário. Que Deus abençoe sua vida, sua família e seus caminhos!";
const brazilDate = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const birthdayDay = (date: string, today: string) => {
  const year = Number(today.slice(0, 4));
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return date.slice(5, 10) === "02-29" && !leap ? "02-28" : date.slice(5, 10);
};
export function BirthdaySettings({ congregacaoId, canEdit }: { congregacaoId: string; canEdit: boolean; }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  const [today, setToday] = useState(brazilDate);
  const [scope, setScope] = useState<"hoje" | "mes">("hoje");
  const [selected, setSelected] = useState<Person | null>(null);
  const [message, setMessage] = useState("");
  const { showToast } = useToast();
  useEffect(() => { const timer = window.setInterval(() => setToday(brazilDate()), 60000); return () => window.clearInterval(timer); }, []);
  useEffect(() => {
    let active = true;
    setConfig(null); setPeople([]); setSelected(null); setMessage(""); setError(false);
    const load = async () => {
      const { data, error: configError } = await supabase.from("aniversario_config").select("*").eq("congregacao_id", congregacaoId).maybeSingle();
      if (configError) throw configError;
      const all: Person[] = [];
      for (let start = 0; active; start += 500) {
        const result = await supabase.from("pessoas").select("id,nome_completo,nome_preferencial,data_nascimento").eq("congregacao_id", congregacaoId).eq("status", "ativo").not("data_nascimento", "is", null).order("id").range(start, start + 499);
        if (result.error) throw result.error;
        all.push(...(result.data ?? []));
        if (!result.data || result.data.length < 500) break;
      }
      if (!active) return;
      setConfig(data ?? { congregacao_id: congregacaoId, ativo: false, grupo_id: "", hora: 9, mensagem: defaultMessage });
      setPeople(all);
    };
    void load().catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [congregacaoId, retry]);
  const save = async () => {
    if (!config || !canEdit) return;
    if (!config.mensagem.trim()) { showToast("Escreva o modelo da mensagem.", "error"); return; }
    setSaving(true);
    try {
      const next = { ...config, ativo: false };
      const { error: e } = await supabase.from("aniversario_config").upsert(next);
      if (e) throw e;
      setConfig(current => current?.congregacao_id === next.congregacao_id ? { ...current, ativo: false } : current);
      showToast("Modelo salvo. O envio desta congregação é manual.", "success");
    } catch { showToast("Não foi possível salvar o modelo. Tente novamente.", "error"); }
    finally { setSaving(false); }
  };
  const choose = (person: Person) => {
    setSelected(person);
    setMessage((config?.mensagem || defaultMessage).replace(/\{nome\}/g, () => person.nome_preferencial?.trim() || person.nome_completo));
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(message); showToast("Mensagem copiada! Cole no grupo da igreja e envie pelo WhatsApp.", "success"); }
    catch { showToast("Não foi possível copiar automaticamente. Selecione o texto da prévia e copie manualmente.", "error"); }
  };
  const birthdays = people.filter(p => p.data_nascimento < today && (scope === "hoje" ? birthdayDay(p.data_nascimento, today) === today.slice(5) : p.data_nascimento.slice(5, 7) === today.slice(5, 7))).sort((a, b) => a.data_nascimento.slice(8).localeCompare(b.data_nascimento.slice(8)) || a.nome_completo.localeCompare(b.nome_completo, "pt-BR"));
  return <Card className="mt-7 p-5 sm:p-7">
    <p className="text-xs font-bold uppercase tracking-widest text-primary-700">Cuidado com os membros</p>
    <h2 className="mt-2 text-xl font-bold">Parabéns para os aniversariantes</h2>
    <p className="my-4 text-sm leading-6 text-surface-600">Escolha a pessoa, confira a mensagem e copie para postar no grupo da igreja. O envio é feito pelo secretário no WhatsApp, sem gateway.</p>
    {error ? <div role="alert"><p>Não foi possível carregar os aniversariantes.</p><Button className="mt-3" onClick={() => setRetry(v => v + 1)}>Tentar novamente</Button></div> : !config ? <p>Carregando…</p> : <>
      {config.ativo && <p role="status" className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Existe uma configuração automática antiga ativa. {canEdit ? "Clique em Salvar modelo e usar envio manual para desativá-la nesta congregação." : "Peça a um administrador para salvar o modelo e desativar o envio automático nesta congregação."}</p>}
      <Textarea id="birthday-template" label="Modelo da mensagem — use {nome}" maxLength={2000} rows={3} disabled={!canEdit || saving} value={config.mensagem} onChange={e => setConfig({ ...config, mensagem: e.target.value })} />
      {canEdit && <Button className="mt-3" loading={saving} onClick={() => void save()}>{config.ativo ? "Salvar modelo e usar envio manual" : "Salvar modelo"}</Button>}
      <div className="mt-7 flex flex-wrap gap-2" aria-label="Período dos aniversariantes">
        <Button aria-pressed={scope === "hoje"} variant={scope === "hoje" ? "primary" : "outline"} onClick={() => setScope("hoje")}>Hoje</Button>
        <Button aria-pressed={scope === "mes"} variant={scope === "mes" ? "primary" : "outline"} onClick={() => setScope("mes")}>Este mês</Button>
      </div>
      <p className="mt-3 text-sm text-surface-500">Datas no horário de Brasília. Selecione um nome para preparar a mensagem.</p>
      {birthdays.length ? <ul className="mt-4 grid gap-3 sm:grid-cols-2">{birthdays.map(person => <li key={person.id}><button type="button" aria-pressed={selected?.id === person.id} onClick={() => choose(person)} className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 ${selected?.id === person.id ? "border-primary-500 bg-primary-50" : "border-surface-200 hover:border-primary-400 hover:bg-primary-50"}`}><Gift size={20} className="shrink-0 text-primary-600" /><span className="min-w-0"><strong className="block break-words text-sm">{person.nome_completo}</strong><span className="text-xs text-surface-600">{person.data_nascimento.slice(8)}/{person.data_nascimento.slice(5, 7)}{birthdayDay(person.data_nascimento, today) === today.slice(5) ? " · Aniversário hoje" : ""}</span></span></button></li>)}</ul> : <p className="mt-4 rounded-xl bg-surface-50 p-4 text-sm text-surface-600">Nenhum aniversariante {scope === "hoje" ? "hoje" : "neste mês"} nos cadastros ativos desta congregação.</p>}
      {selected && <div className="mt-6 rounded-2xl border border-primary-200 bg-primary-50/50 p-4 sm:p-5"><h3 className="mb-3 font-bold">Mensagem para {selected.nome_preferencial || selected.nome_completo}</h3><Textarea id="birthday-preview" label="Prévia — você pode ajustar antes de copiar" rows={5} value={message} onChange={e => setMessage(e.target.value)} /><Button className="mt-3" disabled={!message.trim()} onClick={() => void copy()}><Copy size={16} />Copiar mensagem</Button><p className="mt-3 text-xs text-surface-600">Copiar não envia a mensagem nem registra confirmação de envio. Após copiar, abra o grupo no WhatsApp, cole e envie.</p></div>}
    </>}
  </Card>;
}
