import { DigitalMemberCard } from '@/components/member/DigitalMemberCard';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CreditCard, Download, Loader2, Printer, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useCongregation } from '@/hooks/useCongregation';
import { useToast } from '@/hooks/useToast';
import { cardErrorText, listBaptizedPeople } from '@/services/memberCardRequests';
import { listMemberCards, issueMemberCard, processCardAlerts } from '@/services/membership';
import { criarUrlFotoPessoa } from '@/services/pessoaFotos';
import type { MemberCard } from '@/types/membership';
import { cardCode, downloadCardFace, downloadCardPdf, downloadCardsA4 } from '@/utils/memberCardPdf';

const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });
const effectiveStatus = (card: MemberCard) => card.status === 'emitido' && card.valido_ate < new Date().toISOString().slice(0, 10) ? 'vencido' : card.status;
const formatDate = (value: string | null | undefined) => value ? date.format(new Date(`${value}T00:00:00Z`)) : '—';

/** Impressão: emite ou renova cartões e gera os arquivos (um a um ou em folhas A4). */
export function CardPrintPanel({ canManage }: { canManage: boolean }) {
  const { congregacaoAtualId } = useCongregation();
  const { showToast } = useToast();
  const [cards, setCards] = useState<MemberCard[]>([]);
  const [people, setPeople] = useState<{ id: string; nome_completo: string }[]>([]);
  const [personId, setPersonId] = useState('');
  const [selected, setSelected] = useState<MemberCard | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  const [checked, setChecked] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      await processCardAlerts();
      const [cardItems, personItems] = await Promise.all([
        listMemberCards(congregacaoAtualId ?? undefined),
        listBaptizedPeople(congregacaoAtualId ?? undefined),
      ]);
      setCards(cardItems);
      setChecked([]);
      setPeople(personItems);
      setSelected((current) => current ? cardItems.find((item) => item.id === current.id) ?? cardItems[0] ?? null : cardItems[0] ?? null);
    } catch {
      showToast('Não foi possível carregar os cartões de membro.', 'error');
    } finally {
      setLoading(false);
    }
  }, [congregacaoAtualId, showToast]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    let active = true;
    setPhotoUrl(null);
    if (!selected?.pessoa?.foto_url) return;
    void criarUrlFotoPessoa(selected.pessoa.foto_url)
      .then((url) => { if (active) setPhotoUrl(url); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [selected]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('pt-BR');
    return normalized
      ? cards.filter((item) => item.pessoa?.nome_completo.toLocaleLowerCase('pt-BR').includes(normalized) || cardCode(item.numero).toLowerCase().includes(normalized))
      : cards;
  }, [cards, query]);

  const issue = async () => {
    if (!personId || !canManage) return;
    setSaving(true);
    try {
      const created = await issueMemberCard(personId);
      const refreshed = await listMemberCards(congregacaoAtualId ?? undefined);
      setCards(refreshed);
      setSelected(refreshed.find((item) => item.id === created.id) ?? created);
      setPersonId('');
      showToast('Cartão emitido com validade de dois anos.', 'success');
    } catch (error) {
      showToast(cardErrorText(error, 'Não foi possível emitir o cartão. Confira o membro e sua permissão.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const exportCards = async (kind: 'a4' | 'pdf' | 'front' | 'back') => {
    const targets = kind === 'a4' ? cards.filter(card => checked.includes(card.id)) : selected ? [selected] : [];
    if (!targets.length || exporting) return;
    setExporting(true);
    try {
      if (kind === 'a4') await downloadCardsA4(targets);
      else if (kind === 'pdf') await downloadCardPdf(targets[0]);
      else await downloadCardFace(targets[0], kind);
    } catch {
      showToast('Não foi possível gerar o arquivo. Confira o acesso às fotos e tente novamente.', 'error');
    } finally { setExporting(false); }
  };

  return (
    <section className="mt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl text-sm leading-6 text-surface-600">Emita ou renove cartões e gere os arquivos para impressão: um cartão por vez ou vários em folhas A4, frente e verso.</p>
        <Button variant="outline" onClick={() => void load()}><RefreshCw size={16} />Atualizar alertas</Button>
      </div>

      {canManage && (
        <Card className="mt-5 border-primary-200 bg-primary-50/50 p-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <Select label="Membro batizado" name="cartao_membro" value={personId} onChange={(event) => setPersonId(event.target.value)}>
              <option value="">Selecione uma pessoa</option>
              {people.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}
            </Select>
            <Button onClick={() => void issue()} loading={saving} disabled={!personId}><CreditCard size={17} />Emitir ou renovar por 2 anos</Button>
          </div>
          <p className="mt-3 flex gap-2 text-xs leading-5 text-surface-600"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-success-600" />Somente membros batizados recebem cartão. Ao renovar, o cartão anterior é cancelado e um novo número é emitido.</p>
        </Card>
      )}

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary-600" /></div>
      ) : (
        <div className="mt-7 grid gap-6 xl:grid-cols-[0.72fr_1.28fr]">
          <div>
            <div className="mb-4 space-y-3 rounded-xl border border-surface-200 bg-white p-4"><p className="font-bold">Impressão em lote · {checked.length} selecionado(s)</p><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={exporting || !filtered.length} onClick={() => setChecked(filtered.map(card => card.id))}>Selecionar resultados</Button><Button variant="ghost" onClick={() => setChecked([])}>Limpar</Button><Button loading={exporting} disabled={!checked.length} onClick={() => void exportCards('a4')}><Printer size={16} />PDF em folhas A4</Button></div><p className="text-xs leading-5 text-surface-600">Até 10 cartões por folha. Imprima em tamanho real (100%), frente e verso pelo lado longo. Faça um teste de alinhamento na impressora antes do lote.</p></div>
            <Input icon={Search} placeholder="Buscar por membro ou cartão" value={query} onChange={(event) => setQuery(event.target.value)} />
            {filtered.length === 0 ? (
              <div className="mt-4"><EmptyState icon={CreditCard} title="Nenhum cartão encontrado" description="Emita o primeiro cartão para um membro batizado." /></div>
            ) : (
              <div className="mt-4 max-h-[760px] space-y-3 overflow-y-auto pr-1">
                {filtered.map((card) => {
                  const status = effectiveStatus(card);
                  return (
                    <div key={card.id} className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5 shrink-0 accent-orange-600" aria-label={`Selecionar cartão de ${card.pessoa?.nome_completo ?? cardCode(card.numero)}`} checked={checked.includes(card.id)} onChange={event => setChecked(current => event.target.checked ? [...current, card.id] : current.filter(id => id !== card.id))} /><button type="button" onClick={() => setSelected(card)} className={`w-full rounded-xl border p-4 text-left transition ${selected?.id === card.id ? 'border-primary-300 bg-primary-50 ring-2 ring-primary-100' : 'border-surface-200 bg-white hover:border-surface-300'}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-extrabold text-surface-950">{card.pessoa?.nome_completo ?? 'Membro'}</p>
                          <p className="mt-1 text-xs text-surface-500">{cardCode(card.numero)} · válido até {formatDate(card.valido_ate)}</p>
                        </div>
                        <Badge tone={status === 'emitido' ? 'success' : status === 'vencido' ? 'error' : 'neutral'}>{status}</Badge>
                      </div>
                      {status === 'vencido' && <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-error-700"><AlertTriangle size={14} />Renovação necessária</p>}
                    </button></div>
                  );
                })}
              </div>
            )}
          </div>

          <Card className="p-4 sm:p-6">
            {selected ? (
              <>
                <DigitalMemberCard card={selected} photoUrl={photoUrl} />
                <div className="mt-6 flex flex-wrap justify-center gap-2 print:hidden">
                  <Button variant="outline" disabled={exporting} onClick={() => void exportCards('pdf')}><Download size={17} />PDF do cartão</Button>
                  <Button disabled={exporting} onClick={() => void exportCards('front')}>Frente PNG</Button>
                  <Button disabled={exporting} onClick={() => void exportCards('back')}>Verso PNG</Button>
                </div>
                <p className="mt-4 text-center text-xs leading-5 text-surface-500 print:hidden">O PDF individual tem duas páginas de 85,60 × 53,98 mm. Os PNGs são arquivos separados. Para aproveitar a folha, selecione os cartões na lista e baixe o PDF A4.</p>
              </>
            ) : (
              <EmptyState icon={CreditCard} title="Selecione um cartão" description="A prévia completa aparecerá aqui." />
            )}
          </Card>
        </div>
      )}
    </section>
  );
}

