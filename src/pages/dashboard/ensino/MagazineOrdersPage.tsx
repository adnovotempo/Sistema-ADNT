import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, CalendarRange, Link2, Save } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { ReportExport } from '@/components/ui/ReportExport';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { useEbdCongregation } from '@/hooks/useEbdCongregation';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { listTeachingClasses } from '@/services/ensino';
import {
  configureMagazineWindow, linkMagazineClasses, listMagazineTypeLinks, listMagazineWindows, loadCpadReport,
  type CpadReport, type MagazineAudience, type MagazineTypeLinks, type MagazineWindowPeriod,
} from '@/services/ebdPortal';
import { storeMoney } from '@/services/loja';
import type { TeachingClass } from '@/types/ensino';
import { formatCongregationLabel } from '@/utils/format';

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const fmtDate = (iso: string | null) => iso ? dateFormatter.format(new Date(`${iso}T00:00:00Z`)) : '—';
const errorText = (error: unknown, fallback: string) => (error as { message?: string } | null)?.message || fallback;

/**
 * Pedidos de revistas pelo Portal: o superintendente define o período, liga
 * cada revista/livro de apoio às classes e recebe o relatório para a CPAD.
 * Trimestres, revistas e preços continuam na página "Revistas, alunos e gráficos".
 */
export function MagazineOrdersPage() {
  const { congregacoes, congregacaoAtualId, setCongregacaoAtual } = useEbdCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [params, setParams] = useSearchParams();
  const [periods, setPeriods] = useState<MagazineWindowPeriod[] | null>(null);
  const periodId = params.get('periodo') ?? periods?.[0]?.id ?? '';
  const period = periods?.find((item) => item.id === periodId) ?? null;
  const canManage = hasPermission('ensino.gerenciar');

  const loadPeriods = useCallback(async () => {
    if (!congregacaoAtualId) { setPeriods([]); return; }
    setPeriods(null);
    try { setPeriods(await listMagazineWindows(congregacaoAtualId)); }
    catch { setPeriods([]); showToast('Não foi possível carregar os trimestres. Confira se a atualização do banco foi aplicada.', 'error'); }
  }, [congregacaoAtualId, showToast]);
  useEffect(() => { void loadPeriods(); }, [loadPeriods]);

  return <div className="container-page py-8 sm:py-10">
    <Link to="/dashboard/ensino" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar à EBD</Link>
    <SectionHeading eyebrow="EBD" title="Pedidos de revistas pelo Portal" description="Defina o período de pedidos, ligue cada revista às classes e baixe o relatório para o pedido na CPAD." />
    <Card className="mt-6 p-4 sm:p-5"><div className="grid gap-4 md:grid-cols-2">
      <Select label="Congregação da EBD" name="revistas_congregacao" value={congregacaoAtualId ?? ''} disabled={congregacoes.length < 2} onChange={(event) => { setCongregacaoAtual(event.target.value); setParams({}, { replace: true }); }}>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select>
      <Select label="Trimestre" name="revistas_periodo" value={periodId} disabled={!periods?.length} onChange={(event) => setParams({ periodo: event.target.value }, { replace: true })}>{(periods ?? []).map((item) => <option key={item.id} value={item.id}>{item.trimestre}º trimestre de {item.ano}{item.encerrado ? ' (encerrado)' : ''}</option>)}</Select>
    </div></Card>
    {periods === null ? <div className="mt-6 h-48 animate-pulse rounded-2xl bg-surface-100" />
      : !period ? <div className="mt-6"><EmptyState icon={BookOpen} title="Nenhum trimestre aberto" description="Abra o trimestre e cadastre as revistas em “Revistas, alunos e gráficos”. Depois volte aqui para liberar os pedidos pelo Portal." /><div className="mt-4 flex justify-center"><Link to="/dashboard/ensino/revistas" className="text-sm font-semibold text-primary-700">Ir para Revistas, alunos e gráficos</Link></div></div>
        : <>
          <WindowCard key={period.id} period={period} canManage={canManage} onSaved={loadPeriods} />
          {congregacaoAtualId && <LinksCard key={`links-${period.id}`} periodId={period.id} congregacaoId={congregacaoAtualId} canManage={canManage && !period.encerrado} />}
          <ReportCard key={`report-${period.id}`} periodId={period.id} />
        </>}
  </div>;
}

function WindowCard({ period, canManage, onSaved }: { period: MagazineWindowPeriod; canManage: boolean; onSaved: () => Promise<void> }) {
  const { showToast } = useToast();
  const [start, setStart] = useState(period.pedidos_inicio ?? '');
  const [end, setEnd] = useState(period.pedidos_fim ?? '');
  const [saving, setSaving] = useState(false);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const open = !period.encerrado && !!period.pedidos_inicio && !!period.pedidos_fim && period.pedidos_inicio <= today && period.pedidos_fim >= today;

  const save = async (clear = false) => {
    if (!clear && (!start || !end || start > end)) { showToast('Informe o início e o fim; o fim não pode ser antes do início.', 'error'); return; }
    setSaving(true);
    try { await configureMagazineWindow(period.id, clear ? null : start, clear ? null : end); showToast(clear ? 'Pedidos pelo Portal fechados.' : 'Período salvo. Os membros são avisados quando os pedidos estiverem abertos.', 'success'); if (clear) { setStart(''); setEnd(''); } await onSaved(); }
    catch (error) { showToast(errorText(error, 'Não foi possível salvar o período.'), 'error'); }
    finally { setSaving(false); }
  };

  return <Card className="mt-6 p-4 sm:p-5">
    <div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><CalendarRange size={20} /></span>
      <div><h2 className="font-bold text-surface-950">Período de pedidos</h2><p className="mt-0.5 text-sm text-surface-600">{open ? `Aberto agora, até ${fmtDate(period.pedidos_fim)}.` : period.pedidos_inicio ? `De ${fmtDate(period.pedidos_inicio)} a ${fmtDate(period.pedidos_fim)}${period.pedidos_fim && period.pedidos_fim < today ? ' (encerrado)' : ''}.` : 'Ainda não definido: os membros não conseguem pedir pelo Portal.'} No dia seguinte ao fim você recebe o aviso com o relatório.</p></div></div>
    {canManage && !period.encerrado && <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
      <Input label="Início" name="pedidos_inicio" type="date" value={start} onChange={(event) => setStart(event.target.value)} />
      <Input label="Fim" name="pedidos_fim" type="date" value={end} onChange={(event) => setEnd(event.target.value)} />
      <Button loading={saving} onClick={() => void save()}><Save size={16} />Salvar período</Button>
      {period.pedidos_inicio && <Button variant="ghost" disabled={saving} onClick={() => void save(true)}>Fechar pedidos</Button>}
    </div>}
  </Card>;
}

function LinksCard({ periodId, congregacaoId, canManage }: { periodId: string; congregacaoId: string; canManage: boolean }) {
  const { showToast } = useToast();
  const [types, setTypes] = useState<MagazineTypeLinks[] | null>(null);
  const [classes, setClasses] = useState<TeachingClass[]>([]);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([listMagazineTypeLinks(periodId), listTeachingClasses(congregacaoId, 'ativa')])
      .then(([typeItems, classItems]) => { if (active) { setTypes(typeItems); setClasses(classItems.filter((item) => item.tipo === 'ebd')); } })
      .catch(() => { if (active) setTypes([]); });
    return () => { active = false; };
  }, [periodId, congregacaoId]);

  const toggle = (typeId: string, turmaId: string, publico: MagazineAudience) => setTypes((current) => (current ?? []).map((type) => {
    if (type.id !== typeId) return type;
    const has = type.turmas.some((link) => link.turma_id === turmaId && link.publico === publico);
    return { ...type, turmas: has ? type.turmas.filter((link) => !(link.turma_id === turmaId && link.publico === publico)) : [...type.turmas, { turma_id: turmaId, publico }] };
  }));
  const save = async (type: MagazineTypeLinks) => {
    setSaving(type.id);
    try { await linkMagazineClasses(periodId, type.id, type.categoria, type.turmas); showToast(`${type.nome}: classes salvas.`, 'success'); }
    catch (error) { showToast(errorText(error, 'Não foi possível salvar.'), 'error'); }
    finally { setSaving(null); }
  };

  return <section className="mt-6">
    <h2 className="flex items-center gap-2 text-lg font-bold text-surface-950"><Link2 size={18} />Revistas e classes</h2>
    <p className="mt-1 text-sm text-surface-600">Marque para quais classes cada revista ou livro de apoio é indicado. O Portal recomenda a revista do aluno a quem estuda na classe e a do professor a quem ensina.</p>
    {types === null ? <div className="mt-4 h-32 animate-pulse rounded-2xl bg-surface-100" />
      : !types.length ? <Card className="mt-4 p-5 text-sm text-surface-600">Nenhuma revista neste trimestre. Cadastre em <Link to="/dashboard/ensino/revistas" className="font-semibold text-primary-700">Revistas, alunos e gráficos</Link>.</Card>
        : <ul className="mt-4 grid gap-3 lg:grid-cols-2">{types.map((type) => <li key={type.id}><Card className="p-4">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold text-surface-950">{type.nome}</p><p className="text-xs text-surface-500">{storeMoney(type.preco_centavos)}</p></div>
            <div className="w-40"><Select uiSize="sm" label="Tipo" name={`categoria-${type.id}`} value={type.categoria} disabled={!canManage} onChange={(event) => setTypes((current) => (current ?? []).map((entry) => entry.id === type.id ? { ...entry, categoria: event.target.value as MagazineTypeLinks['categoria'] } : entry))}><option value="revista">Revista</option><option value="livro_apoio">Livro de apoio</option></Select></div></div>
          {!classes.length ? <p className="mt-3 text-sm text-surface-500">Nenhuma classe ativa.</p> : <table className="mt-3 w-full text-sm"><thead><tr className="text-left text-xs uppercase text-surface-400"><th className="py-1 font-bold">Classe</th><th className="w-16 py-1 text-center font-bold">Aluno</th><th className="w-20 py-1 text-center font-bold">Professor</th></tr></thead>
            <tbody className="divide-y divide-surface-100">{classes.map((entry) => <tr key={entry.id}><td className="py-1.5 text-surface-800">{entry.nome}</td>{(['aluno', 'professor'] as const).map((publico) => <td key={publico} className="py-1.5 text-center"><input type="checkbox" aria-label={`${type.nome} para ${publico} da classe ${entry.nome}`} className="h-4 w-4 accent-primary-600" disabled={!canManage} checked={type.turmas.some((link) => link.turma_id === entry.id && link.publico === publico)} onChange={() => toggle(type.id, entry.id, publico)} /></td>)}</tr>)}</tbody></table>}
          {canManage && <div className="mt-3 flex justify-end"><Button size="sm" loading={saving === type.id} onClick={() => void save(type)}><Save size={15} />Salvar</Button></div>}
        </Card></li>)}</ul>}
  </section>;
}

function ReportCard({ periodId }: { periodId: string }) {
  const [report, setReport] = useState<CpadReport | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setReport(null); setFailed(false);
    void loadCpadReport(periodId).then((result) => { if (active) setReport(result); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [periodId]);

  if (failed) return <Card className="mt-6 p-5 text-sm text-error-700">Não foi possível carregar o relatório.</Card>;
  if (!report) return <div className="mt-6 h-48 animate-pulse rounded-2xl bg-surface-100" />;
  const total = report.tipos.reduce((sum, type) => sum + type.quantidade, 0);
  const name = `cpad-${report.periodo.ano}-${report.periodo.trimestre}t`;

  return <section className="mt-8">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-bold text-surface-950">Relatório para a CPAD</h2><p className="text-sm text-surface-600">Somente pedidos confirmados (Portal e secretaria).</p></div><ReportExport target="cpad-report" filename={name} disabled={!total} /></div>
    <Card id="cpad-report" className="mt-4 space-y-6 p-5">
      <div><p className="text-xs font-bold uppercase tracking-wide text-primary-600">EBD · {report.periodo.congregacao}</p><h3 className="text-xl font-bold text-surface-950">Pedido de revistas · {report.periodo.trimestre}º trimestre de {report.periodo.ano}</h3><p className="text-sm text-surface-600">Pedidos de {fmtDate(report.periodo.pedidos_inicio)} a {fmtDate(report.periodo.pedidos_fim)} · {total} exemplar(es)</p></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-3 py-2">Revista / livro</th><th className="px-3 py-2 text-right">Alunos</th><th className="px-3 py-2 text-right">Professores</th><th className="px-3 py-2 text-right">Total</th><th className="px-3 py-2 text-right">Pelo Portal</th></tr></thead>
        <tbody className="divide-y divide-surface-100">{report.tipos.map((type) => <tr key={type.tipo_id}><td className="px-3 py-2 font-semibold text-surface-900">{type.nome}{type.categoria === 'livro_apoio' && <span className="ml-2 rounded-full bg-surface-100 px-2 py-0.5 text-[11px] font-bold text-surface-600">Livro de apoio</span>}</td><td className="px-3 py-2 text-right">{type.aluno}</td><td className="px-3 py-2 text-right">{type.professor}</td><td className="px-3 py-2 text-right font-bold">{type.quantidade}</td><td className="px-3 py-2 text-right text-surface-500">{type.portal}</td></tr>)}</tbody>
        <tfoot><tr className="border-t-2 border-surface-200 font-bold"><td className="px-3 py-2">Total</td><td className="px-3 py-2 text-right">{report.tipos.reduce((sum, type) => sum + type.aluno, 0)}</td><td className="px-3 py-2 text-right">{report.tipos.reduce((sum, type) => sum + type.professor, 0)}</td><td className="px-3 py-2 text-right">{total}</td><td className="px-3 py-2 text-right">{report.tipos.reduce((sum, type) => sum + type.portal, 0)}</td></tr></tfoot></table></div>
      {report.por_classe.length > 0 && <div><h4 className="font-bold text-surface-950">Por classe</h4><div className="mt-2 overflow-x-auto"><table className="w-full min-w-[420px] text-left text-sm"><tbody className="divide-y divide-surface-100">{report.por_classe.map((row, index) => <tr key={index}><td className="px-3 py-1.5 text-surface-800">{row.turma}</td><td className="px-3 py-1.5 text-surface-600">{row.tipo}</td><td className="px-3 py-1.5 text-right font-semibold">{row.quantidade}</td></tr>)}</tbody></table></div></div>}
      {report.fila.length > 0 && <div><h4 className="font-bold text-surface-950">Ordem de entrega</h4><p className="text-xs text-surface-500">Quem pagou tudo primeiro recebe primeiro; depois quem informou o pagamento; depois pela data do pedido.</p>
        <div className="mt-2 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-3 py-1.5">#</th><th className="px-3 py-1.5">Família / pessoa</th><th className="px-3 py-1.5 text-right">Exemplares</th><th className="px-3 py-1.5 text-right">Total</th><th className="px-3 py-1.5">Pagamento</th></tr></thead>
          <tbody className="divide-y divide-surface-100">{report.fila.map((row, index) => <tr key={row.grupo_id}><td className="px-3 py-1.5 text-surface-500">{index + 1}</td><td className="px-3 py-1.5 font-semibold text-surface-900">{row.nome}</td><td className="px-3 py-1.5 text-right">{row.quantidade}</td><td className="px-3 py-1.5 text-right">{storeMoney(row.total_centavos)}</td><td className="px-3 py-1.5 text-surface-600">{row.pago_centavos >= row.total_centavos ? `Pago${row.quitado_em ? ` em ${dateTime.format(new Date(row.quitado_em))}` : ''}` : row.informado_em ? `Informado em ${dateTime.format(new Date(row.informado_em))}` : row.pago_centavos > 0 ? `Parcial: ${storeMoney(row.pago_centavos)}` : 'Pendente'}</td></tr>)}</tbody></table></div></div>}
    </Card>
  </section>;
}
