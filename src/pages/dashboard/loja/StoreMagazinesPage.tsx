import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { BookOpen, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { StoreTabs } from '@/components/loja/StoreTabs';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { useEbdCongregation } from '@/hooks/useEbdCongregation';
import { useToast } from '@/hooks/useToast';
import {
  deleteStoreMagazine, loadStoreMagazines, saveStoreMagazine,
  MAGAZINE_AGE_GROUPS, MAGAZINE_AGE_LABELS, MAGAZINE_KINDS,
  type MagazineAgeGroup, type StoreMagazine, type StoreMagazineCatalog,
} from '@/services/revistasLoja';
import { storeMoney } from '@/services/loja';
import { centsFromCurrencyInput, currencyInputFromCents, formatCurrencyInput } from '@/utils/money';
import { formatCongregationLabel } from '@/utils/format';

const errorText = (error: unknown, fallback: string) => (error as { message?: string } | null)?.message || fallback;
const emptyForm = { nome: '', faixa_etaria: 'adulto' as MagazineAgeGroup, tipo: 'Aluno', compra: '', venda: '', ativo: true, turmas: [] as string[] };

/** Catálogo de revistas da EBD na Loja: cadastrado uma vez, vale para todos os trimestres. */
export function StoreMagazinesPage() {
  const { congregacoes, congregacaoAtualId, setCongregacaoAtual } = useEbdCongregation();
  const { showToast } = useToast();
  const [catalog, setCatalog] = useState<StoreMagazineCatalog | null>(null);
  const [editing, setEditing] = useState<string | 'nova' | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<StoreMagazine | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState('');
  const [ageFilter, setAgeFilter] = useState<MagazineAgeGroup | ''>('');

  const load = useCallback(async () => {
    if (!congregacaoAtualId) { setCatalog({ pode_editar: false, revistas: [], turmas: [] }); return; }
    setCatalog(null);
    try { setCatalog(await loadStoreMagazines(congregacaoAtualId)); }
    catch { setCatalog({ pode_editar: false, revistas: [], turmas: [] }); showToast('Não foi possível carregar as revistas. Confira se a atualização do banco foi aplicada.', 'error'); }
  }, [congregacaoAtualId, showToast]);
  useEffect(() => { void load(); }, [load]);

  const list = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    return (catalog?.revistas ?? []).filter((item) => (!ageFilter || item.faixa_etaria === ageFilter)
      && (!term || `${item.nome} ${item.tipo} ${item.turmas.map((t) => t.nome).join(' ')}`.toLocaleLowerCase('pt-BR').includes(term)));
  }, [catalog, search, ageFilter]);

  const openForm = (item?: StoreMagazine) => {
    setEditing(item?.id ?? 'nova');
    setForm(item ? {
      nome: item.nome, faixa_etaria: item.faixa_etaria, tipo: item.tipo, ativo: item.ativo,
      compra: currencyInputFromCents(item.valor_compra_centavos), venda: currencyInputFromCents(item.valor_venda_centavos),
      turmas: item.turmas.map((t) => t.id),
    } : emptyForm);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const toggleClass = (id: string) => setForm((current) => ({ ...current, turmas: current.turmas.includes(id) ? current.turmas.filter((t) => t !== id) : [...current.turmas, id] }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!congregacaoAtualId || !editing) return;
    const venda = centsFromCurrencyInput(form.venda);
    if (!form.venda) { showToast('Informe o valor de venda.', 'error'); return; }
    // Material da secretaria (faixa Geral) não tem classe.
    if (!form.turmas.length && form.faixa_etaria !== 'geral') { showToast('Marque ao menos uma classe responsável.', 'error'); return; }
    setSaving(true);
    try {
      await saveStoreMagazine(congregacaoAtualId, editing === 'nova' ? null : editing, {
        nome: form.nome.trim(), faixa_etaria: form.faixa_etaria, tipo: form.tipo.trim(), ativo: form.ativo,
        valor_compra_centavos: centsFromCurrencyInput(form.compra), valor_venda_centavos: venda, turmas: form.turmas,
      });
      showToast(editing === 'nova' ? 'Revista cadastrada. Os trimestres abertos já a mostram.' : 'Revista atualizada nos trimestres abertos.', 'success');
      setEditing(null);
      await load();
    } catch (error) { showToast(errorText(error, 'Não foi possível salvar a revista.'), 'error'); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    if (!removing) return;
    setDeleting(true);
    try {
      const result = await deleteStoreMagazine(removing.id);
      showToast(result === 'desativada' ? 'Esta revista já teve pedidos: ela foi desativada para manter o histórico.' : 'Revista excluída.', 'success');
      setRemoving(null);
      await load();
    } catch (error) { showToast(errorText(error, 'Não foi possível excluir.'), 'error'); }
    finally { setDeleting(false); }
  };

  const canEdit = !!catalog?.pode_editar;
  return <div className="container-page py-8 sm:py-10">
    <StoreTabs />
    <SectionHeading eyebrow="Loja · Revistas da EBD" title="Catálogo de revistas" description="Cadastre cada revista uma vez. Todo trimestre aberto recebe as revistas, as classes e o valor de venda automaticamente."
      action={canEdit && editing === null ? <Button onClick={() => openForm()}><Plus size={17} />Nova revista</Button> : undefined} />

    <Card className="mt-6 grid gap-4 p-4 sm:p-5 md:grid-cols-3">
      <Select label="Congregação" name="revistas_loja_congregacao" value={congregacaoAtualId ?? ''} disabled={congregacoes.length < 2} onChange={(event) => { setEditing(null); setCongregacaoAtual(event.target.value); }}>
        {congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}
      </Select>
      <Select label="Faixa etária" name="revistas_loja_faixa" value={ageFilter} onChange={(event) => setAgeFilter(event.target.value as MagazineAgeGroup | '')}>
        <option value="">Todas</option>
        {MAGAZINE_AGE_GROUPS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </Select>
      <Input label="Buscar" name="revistas_loja_busca" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Revista, tipo ou classe" icon={<Search size={16} />} />
    </Card>

    {editing !== null && catalog && <Card className="mt-6 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-bold text-surface-950">{editing === 'nova' ? 'Nova revista' : 'Editar revista'}</h2><button type="button" aria-label="Fechar" onClick={() => setEditing(null)} className="rounded-lg p-1.5 text-surface-500 hover:bg-surface-100"><X size={18} /></button></div>
      <form className="mt-4 space-y-5" onSubmit={(event) => void submit(event)}>
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="Nome (revista) *" name="revista_nome" required maxLength={120} value={form.nome} onChange={(event) => setForm({ ...form, nome: event.target.value })} placeholder="Ex.: Lições Bíblicas Adultos" />
          <Select label="Faixa etária *" name="revista_faixa" value={form.faixa_etaria} onChange={(event) => setForm({ ...form, faixa_etaria: event.target.value as MagazineAgeGroup })}>
            {MAGAZINE_AGE_GROUPS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </Select>
          <div>
            <Input label="Tipo *" name="revista_tipo" required maxLength={40} list="revista-tipos" value={form.tipo} onChange={(event) => setForm({ ...form, tipo: event.target.value })} placeholder="Aluno, Professor, Aluno Ampliada..." />
            <datalist id="revista-tipos">{MAGAZINE_KINDS.map((kind) => <option key={kind} value={kind} />)}</datalist>
            <p className="mt-1 text-xs text-surface-500">Com "Professor" no tipo, o Portal indica o material a quem ensina a classe; os demais, a quem estuda. Na faixa Geral / Secretaria, o item não aparece no Portal: a secretaria registra o pedido.</p>
          </div>
          <Select label="Situação" name="revista_ativo" value={form.ativo ? 'sim' : 'nao'} onChange={(event) => setForm({ ...form, ativo: event.target.value === 'sim' })}>
            <option value="sim">Ativa (aparece nos trimestres abertos)</option>
            <option value="nao">Desativada</option>
          </Select>
          <Input label="Valor de compra (CPAD)" name="revista_compra" inputMode="numeric" placeholder="R$ 0,00" value={form.compra} onChange={(event) => setForm({ ...form, compra: formatCurrencyInput(event.target.value) })} />
          <Input label="Valor de venda *" name="revista_venda" inputMode="numeric" required placeholder="R$ 0,00" value={form.venda} onChange={(event) => setForm({ ...form, venda: formatCurrencyInput(event.target.value) })} />
        </div>
        <fieldset>
          <legend className="text-sm font-semibold text-surface-800">Classes responsáveis{form.faixa_etaria === 'geral' ? ' (opcional)' : ' *'}</legend>
          <p className="text-xs text-surface-500">Pode marcar mais de uma (ex.: Sara e Abraão usam a mesma revista de adultos).</p>
          {!catalog.turmas.length ? <p className="mt-2 text-sm text-surface-500">Nenhuma classe ativa na EBD desta congregação.</p>
            : <div className="mt-2 flex flex-wrap gap-2">{catalog.turmas.map((turma) => {
              const on = form.turmas.includes(turma.id);
              return <label key={turma.id} className={`flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition ${on ? 'border-primary-600 bg-primary-50 text-primary-800' : 'border-surface-200 bg-white text-surface-600 hover:border-surface-300'}`}>
                <input type="checkbox" className="h-4 w-4 accent-primary-600" checked={on} onChange={() => toggleClass(turma.id)} />{turma.nome}
              </label>;
            })}</div>}
        </fieldset>
        <div className="flex flex-wrap justify-end gap-2"><Button variant="ghost" type="button" onClick={() => setEditing(null)}>Cancelar</Button><Button type="submit" loading={saving}>{editing === 'nova' ? 'Cadastrar revista' : 'Salvar alterações'}</Button></div>
      </form>
    </Card>}

    {catalog === null ? <div className="mt-6 h-48 animate-pulse rounded-2xl bg-surface-100" />
      : !catalog.revistas.length ? <div className="mt-6"><EmptyState icon={BookOpen} title="Nenhuma revista cadastrada" description={canEdit ? 'Cadastre as revistas da CPAD com as classes responsáveis e os valores de compra e venda.' : 'O superintendente da EBD ou a Secretaria Geral cadastram as revistas aqui.'} /></div>
        : !list.length ? <Card className="mt-6 p-5 text-sm text-surface-600">Nenhuma revista com esse filtro.</Card>
          : <Card className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr>
                <th className="px-4 py-3">Revista</th><th className="px-4 py-3">Faixa etária</th><th className="px-4 py-3">Tipo</th><th className="px-4 py-3">Classes</th>
                <th className="px-4 py-3 text-right">Compra</th><th className="px-4 py-3 text-right">Venda</th>{canEdit && <th className="px-4 py-3"><span className="sr-only">Ações</span></th>}
              </tr></thead>
              <tbody className="divide-y divide-surface-100">{list.map((item) => <tr key={item.id} className={item.ativo ? '' : 'opacity-60'}>
                <td className="px-4 py-3 font-semibold text-surface-950">{item.nome}{!item.ativo && <span className="ml-2 rounded-full bg-surface-100 px-2 py-0.5 text-[11px] font-bold text-surface-600">Desativada</span>}</td>
                <td className="px-4 py-3 text-surface-700">{MAGAZINE_AGE_LABELS[item.faixa_etaria]}</td>
                <td className="px-4 py-3 text-surface-700">{item.tipo}</td>
                <td className="px-4 py-3 text-surface-700">{item.turmas.map((t) => t.nome).join(', ') || (item.faixa_etaria === 'geral' ? <span className="text-surface-500">Secretaria</span> : <span className="text-warning-700">Sem classe</span>)}</td>
                <td className="px-4 py-3 text-right text-surface-700">{storeMoney(item.valor_compra_centavos)}</td>
                <td className="px-4 py-3 text-right font-bold text-surface-950">{storeMoney(item.valor_venda_centavos)}</td>
                {canEdit && <td className="px-4 py-3"><div className="flex justify-end gap-1">
                  <Button size="sm" variant="ghost" aria-label={`Editar ${item.nome} ${item.tipo}`} onClick={() => openForm(item)}><Pencil size={15} /></Button>
                  <Button size="sm" variant="ghost" aria-label={`Excluir ${item.nome} ${item.tipo}`} onClick={() => setRemoving(item)}><Trash2 size={15} /></Button>
                </div></td>}
              </tr>)}</tbody>
            </table>
          </Card>}

    <ConfirmDialog open={Boolean(removing)} title="Excluir revista?" description={removing ? `${removing.nome} · ${removing.tipo}. Se já houve pedido dela, ela só é desativada para manter o histórico.` : ''} loading={deleting} onCancel={() => setRemoving(null)} onConfirm={() => void remove()} />
  </div>;
}
