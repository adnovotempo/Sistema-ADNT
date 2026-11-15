import { IMPORTANT_FIELDS, missingFieldKeys, type ImportantField } from '@/utils/memberCompleteness';
import { RequestMissingInformation } from '@/components/pessoas/RequestMissingInformation';
import { ReportExport } from '@/components/ui/ReportExport';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, Download, Filter, Loader2, Pencil, UsersRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useCongregation } from '@/hooks/useCongregation';
import { useToast } from '@/hooks/useToast';
import { listDepartments } from '@/services/departamentos';
import { listGroups } from '@/services/grupos';
import { calculateAge, getMissingImportantFields, listMemberReport } from '@/services/relatorios';
import type { Department, Group } from '@/types/organizacao';
import { PESSOA_STATUS_LABELS } from '@/types/pessoa';
import type { PessoaStatus } from '@/types/pessoa';
import type { MemberReportFilters, MemberReportItem } from '@/types/relatorios';
import { formatCongregationLabel } from '@/utils/format';

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

function csvCell(value: unknown): string {
  let text = String(value ?? '');
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function activeDepartment(item: MemberReportItem): string {
  return (item.departamentos ?? []).filter((link) => link.ativo).map((link) => link.departamento?.nome).filter(Boolean).join(', ') || '—';
}

function activeGroups(item: MemberReportItem): string {
  return (item.grupos ?? []).filter((link) => link.ativo).map((link) => link.grupo?.nome).filter(Boolean).join(', ') || '—';
}

export function MemberReportsPage() {
  const navigate = useNavigate();
  const { congregacoes } = useCongregation();
  const { showToast } = useToast();
  const [filters, setFilters] = useState<MemberReportFilters>({});
  const [missingFields, setMissingFields] = useState<ImportantField[]>([]);
  const [missingMatch, setMissingMatch] = useState('all');
  const [sort, setSort] = useState('name-asc');
  const [items, setItems] = useState<MemberReportItem[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await listMemberReport(filters)); }
    catch { showToast('Não foi possível gerar o relatório de membros.', 'error'); }
    finally { setLoading(false); }
  }, [filters, showToast]);

  useEffect(() => { const timer = window.setTimeout(() => void load(), filters.busca ? 250 : 0); return () => window.clearTimeout(timer); }, [filters.busca, load]);
  useEffect(() => {
    let active = true;
    void Promise.allSettled([listDepartments(filters.congregacaoId), listGroups(filters.congregacaoId)]).then(([departmentResult, groupResult]) => {
      if (!active) return;
      setDepartments(departmentResult.status === 'fulfilled' ? departmentResult.value : []);
      setGroups(groupResult.status === 'fulfilled' ? groupResult.value : []);
    });
    return () => { active = false; };
  }, [filters.congregacaoId]);

  const visibleItems = useMemo(() => items.filter(item => {
    const missing = missingFieldKeys(item);
    if (filters.completude === 'incompletos' && !missing.length) return false;
    if (filters.completude === 'completos' && missing.length) return false;
    if (missingFields.length && !(missingMatch === 'all' ? missingFields.every(key => missing.includes(key)) : missingFields.some(key => missing.includes(key)))) return false;
    return true;
  }).sort((a,b) => {
    const byName = a.nome_completo.localeCompare(b.nome_completo, 'pt-BR', { sensitivity: 'base' });
    if (sort === 'name-desc') return -byName;
    if (sort === 'missing-asc' || sort === 'missing-desc') return (missingFieldKeys(a).length - missingFieldKeys(b).length) * (sort === 'missing-desc' ? -1 : 1) || byName;
    return byName;
  }), [filters.completude, items, missingFields, missingMatch, sort]);

  const summary = useMemo(() => ({
    total: visibleItems.length,
    ativos: visibleItems.filter((item) => item.status === 'ativo').length,
    mulheres: visibleItems.filter((item) => item.sexo === 'feminino').length,
    homens: visibleItems.filter((item) => item.sexo === 'masculino').length,
    incompletos: visibleItems.filter((item) => getMissingImportantFields(item).length > 0).length,
  }), [visibleItems]);

  const exportCsv = () => {
    const header = ['Nome', 'Dados importantes faltantes', 'Quantidade de pendências', 'Não possui / não se aplica', 'Data de nascimento', 'Idade', 'Sexo', 'Status', 'CPF', 'RG', 'Telefone', 'WhatsApp', 'E-mail', 'Congregação', 'Família', 'Departamento', 'Grupos', 'Cidade', 'Estado', 'Endereço', 'Data de cadastro', 'Data de batismo'];
    const rows = visibleItems.map((item) => [item.nome_completo, getMissingImportantFields(item).join(', '), getMissingImportantFields(item).length, IMPORTANT_FIELDS.filter(([key]) => item.dados_nao_aplicaveis?.includes(key)).map(([, label]) => label).join(', '), item.data_nascimento ? dateFormatter.format(new Date(`${item.data_nascimento}T00:00:00Z`)) : '', calculateAge(item.data_nascimento) ?? '', item.sexo === 'masculino' ? 'Masculino' : item.sexo === 'feminino' ? 'Feminino' : 'Não informado', PESSOA_STATUS_LABELS[item.status], item.cpf ?? '', item.rg ?? '', item.telefone ?? '', item.whatsapp ?? '', item.email ?? '', item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : '', item.familia?.nome ?? '', activeDepartment(item).replace('—', ''), activeGroups(item).replace('—', ''), item.cidade ?? '', item.estado ?? '', [item.endereco, item.numero, item.bairro, item.cep].filter(Boolean).join(', '), dateFormatter.format(new Date(`${item.data_cadastro}T00:00:00Z`)), item.data_batismo ? dateFormatter.format(new Date(`${item.data_batismo}T00:00:00Z`)) : '']);
    const csv = `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `relatorio-membros-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(url);
  };

  return <div id="members-report" className="container-page py-8 sm:py-10"><div className="print:hidden"><button type="button" onClick={() => navigate('/dashboard/relatorios')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar aos relatórios</button></div><div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Secretaria</p><h1 className="mt-2 text-3xl font-extrabold text-surface-950">Relatório de membros</h1><p className="mt-2 text-sm text-surface-600">Identifique rapidamente cadastros incompletos e veja exatamente o que precisa ser solicitado.</p></div><div className="flex flex-wrap gap-2 print:hidden"><Button variant="outline" onClick={exportCsv} disabled={visibleItems.length === 0}><Download size={16} />Exportar CSV</Button><ReportExport target="members-report" filename="relatorio-membros" landscape width={1600} disabled={loading || visibleItems.length === 0} /></div></div>

    <Card className="mt-7 p-5 sm:p-6 print:hidden"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><Filter size={18} className="text-primary-600" /><h2 className="font-bold text-surface-950">Filtros do relatório</h2></div><button type="button" onClick={() => { setFilters({}); setMissingFields([]); setMissingMatch('all'); setSort('name-asc'); }} className="text-xs font-bold text-primary-700 hover:text-primary-900">Limpar filtros</button></div><div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4"><Input label="Buscar pessoa" value={filters.busca ?? ''} onChange={(event) => setFilters((current) => ({ ...current, busca: event.target.value || undefined }))} placeholder="Nome, e-mail ou telefone" /><Select label="Dados importantes" name="membros_completude" value={filters.completude ?? ''} onChange={(event) => setFilters((current) => ({ ...current, completude: event.target.value === 'completos' || event.target.value === 'incompletos' ? event.target.value : undefined }))}><option value="">Todos os cadastros</option><option value="incompletos">Somente incompletos</option><option value="completos">Somente completos</option></Select><Select label="Congregação" name="membros_congregacao" value={filters.congregacaoId ?? ''} onChange={(event) => setFilters((current) => ({ ...current, congregacaoId: event.target.value || undefined, departamentoId: undefined, grupoId: undefined }))}><option value="">Todas permitidas</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select><Select label="Status" name="membros_status" value={filters.status ?? ''} onChange={(event) => setFilters((current) => ({ ...current, status: (event.target.value || undefined) as PessoaStatus | undefined }))}><option value="">Todos</option>{Object.entries(PESSOA_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select><Select label="Sexo" name="membros_sexo" value={filters.sexo ?? ''} onChange={(event) => setFilters((current) => ({ ...current, sexo: event.target.value === 'masculino' || event.target.value === 'feminino' ? event.target.value : undefined }))}><option value="">Todos</option><option value="masculino">Masculino</option><option value="feminino">Feminino</option></Select><Input label="Idade mínima" type="number" min="0" value={filters.idadeMinima ?? ''} onChange={(event) => setFilters((current) => ({ ...current, idadeMinima: event.target.value === '' ? undefined : Number(event.target.value) }))} /><Input label="Idade máxima" type="number" min="0" value={filters.idadeMaxima ?? ''} onChange={(event) => setFilters((current) => ({ ...current, idadeMaxima: event.target.value === '' ? undefined : Number(event.target.value) }))} /><Select label="Departamento" name="membros_departamento" value={filters.departamentoId ?? ''} onChange={(event) => setFilters((current) => ({ ...current, departamentoId: event.target.value || undefined }))}><option value="">Todos</option>{departments.filter((item) => item.ativo).map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</Select><Select label="Grupo" name="membros_grupo" value={filters.grupoId ?? ''} onChange={(event) => setFilters((current) => ({ ...current, grupoId: event.target.value || undefined }))}><option value="">Todos</option>{groups.filter((item) => item.ativo).map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}</Select><Select label="Família" name="membros_familia" value={filters.familia ?? ''} onChange={(event) => setFilters((current) => ({ ...current, familia: event.target.value === 'com_familia' || event.target.value === 'sem_familia' ? event.target.value : undefined }))}><option value="">Com e sem família</option><option value="com_familia">Somente com família</option><option value="sem_familia">Somente sem família</option></Select></div>
      <div className="mt-5 grid gap-4 md:grid-cols-2"><Select label="Ordenar lista" name="membros_ordem" value={sort} onChange={e => setSort(e.target.value)}><option value="name-asc">Nome: A → Z</option><option value="name-desc">Nome: Z → A</option><option value="missing-asc">Menos pendências → mais pendências</option><option value="missing-desc">Mais pendências → menos pendências</option></Select><Select label="Combinar dados faltantes" name="membros_faltantes_combinacao" value={missingMatch} onChange={e => setMissingMatch(e.target.value)}><option value="all">Faltam todos os campos selecionados</option><option value="any">Falta qualquer campo selecionado</option></Select></div>
      <fieldset className="mt-5"><legend className="mb-3 text-sm font-bold">Filtrar por dados faltantes</legend><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{IMPORTANT_FIELDS.map(([key,label]) => <label key={key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={missingFields.includes(key)} onChange={e => setMissingFields(current => e.target.checked ? [...current,key] : current.filter(item => item !== key))} />Sem {label.toLocaleLowerCase('pt-BR')}</label>)}</div><p className="mt-3 text-xs text-surface-500">Campos marcados como “Não possui / não se aplica” não são pendências. As exportações seguem os filtros e a ordem da lista.</p></fieldset>
    </Card>

    <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-5"><Summary label="Pessoas no relatório" value={summary.total} /><Summary label="Ativos" value={summary.ativos} /><Summary label="Mulheres" value={summary.mulheres} /><Summary label="Homens" value={summary.homens} /><Summary label="Cadastros incompletos" value={summary.incompletos} alert={summary.incompletos > 0} /></div>

    <Card className="mt-6 overflow-hidden"><div className="flex items-center gap-2 border-b border-surface-200 px-5 py-4"><UsersRound size={18} className="text-primary-600" /><h2 className="font-bold text-surface-950">Pessoas cadastradas</h2><span className="ml-auto text-xs font-semibold text-surface-500">{visibleItems.length} registro(s)</span></div>{loading ? <div className="flex items-center justify-center py-16 text-surface-500"><Loader2 size={24} className="animate-spin" /></div> : visibleItems.length === 0 ? <div className="py-16 text-center text-sm text-surface-500">Nenhuma pessoa encontrada para os filtros informados.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[1450px] text-left text-sm"><thead className="bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-5 py-3">Pessoa</th><th className="px-5 py-3">Informações faltantes</th><th className="px-5 py-3">Idade / sexo</th><th className="px-5 py-3">Contato</th><th className="px-5 py-3">Congregação / família</th><th className="px-5 py-3">Departamento</th><th className="px-5 py-3">Grupos</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right print:hidden">Ação</th></tr></thead><tbody className="divide-y divide-surface-100">{visibleItems.map((item) => { const missing = getMissingImportantFields(item); return <tr key={item.id}><td className="px-5 py-4"><p className="font-bold text-surface-950">{item.nome_completo}</p><p className="mt-1 text-xs text-surface-500">Cadastro: {dateFormatter.format(new Date(`${item.data_cadastro}T00:00:00Z`))}</p></td><td className="max-w-sm px-5 py-4"><p className="mb-2 text-xs font-semibold">{missing.length} pendência(s)</p>{!!item.dados_nao_aplicaveis?.length && <p className="mb-2 text-xs text-surface-500">Não possui / não se aplica: {IMPORTANT_FIELDS.filter(([key]) => item.dados_nao_aplicaveis?.includes(key)).map(([, label]) => label).join(', ')}</p>}{missing.length === 0 ? <span className="rounded-full bg-success-100 px-2.5 py-1 text-xs font-bold text-success-800">Cadastro completo</span> : <div className="flex flex-wrap gap-1.5">{missing.map((field) => <span key={field} className="inline-flex items-center gap-1 rounded-full bg-warning-100 px-2.5 py-1 text-xs font-bold text-warning-900"><AlertTriangle size={11} />{field}</span>)}</div>}</td><td className="px-5 py-4 text-surface-600">{calculateAge(item.data_nascimento) !== null ? `${calculateAge(item.data_nascimento)} anos` : 'Idade não informada'}<p className="mt-1 text-xs">{item.sexo === 'masculino' ? 'Masculino' : item.sexo === 'feminino' ? 'Feminino' : 'Sexo não informado'}</p></td><td className="px-5 py-4 text-surface-600"><p>{item.whatsapp || item.telefone || '—'}</p><p className="mt-1 text-xs">{item.email || 'E-mail não informado'}</p></td><td className="px-5 py-4 text-surface-600"><p>{item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : '—'}</p><p className="mt-1 text-xs">{item.familia?.nome || 'Sem família vinculada'}</p></td><td className="px-5 py-4 text-surface-600">{activeDepartment(item)}</td><td className="max-w-xs px-5 py-4 text-surface-600">{activeGroups(item)}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.status === 'ativo' ? 'bg-success-100 text-success-800' : 'bg-surface-100 text-surface-700'}`}>{PESSOA_STATUS_LABELS[item.status]}</span></td><td className="px-5 py-4 text-right print:hidden"><RequestMissingInformation pessoa={item} />{missing.length > 0 && <Button size="sm" variant="outline" onClick={() => navigate(`/dashboard/pessoas/${item.id}/editar`)}><Pencil size={14} />Completar</Button>}</td></tr>; })}</tbody></table></div>}</Card>
  </div>;
}

function Summary({ label, value, alert = false }: { label: string; value: number; alert?: boolean }) {
  return <Card className={`p-5 ${alert ? 'border-warning-300 bg-warning-50' : ''}`}><p className="text-xs font-semibold text-surface-500">{label}</p><p className={`mt-1 text-2xl font-extrabold ${alert ? 'text-warning-900' : 'text-surface-950'}`}>{value}</p></Card>;
}
