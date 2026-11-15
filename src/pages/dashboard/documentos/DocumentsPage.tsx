import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, CalendarClock, Download, FileCheck2, FileBadge2, Files, Filter, FolderArchive, Pencil, Plus, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { useCongregation } from '@/hooks/useCongregation';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { archiveChurchDocument, getChurchDocumentDownloadUrl, listChurchDocuments, listDocumentCategories } from '@/services/documentos';
import type { ChurchDocument, DocumentFilters, DocumentStatus } from '@/types/documento';
import { DOCUMENT_STATUS_LABELS } from '@/types/documento';
import { formatCongregationLabel } from '@/utils/format';

const date = new Intl.DateTimeFormat('pt-BR');
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${number.format(bytes / 1024)} KB`;
  return `${number.format(bytes / (1024 * 1024))} MB`;
}

function validity(document: ChurchDocument) {
  if (!document.validade_em) return { label: 'Sem validade', className: 'bg-surface-100 text-surface-700' };
  const expiry = new Date(`${document.validade_em}T23:59:59`);
  const days = Math.ceil((expiry.getTime() - Date.now()) / 86_400_000);
  if (days < 0) return { label: 'Vencido', className: 'bg-error-50 text-error-700' };
  if (days <= 30) return { label: `Vence em ${days} dia(s)`, className: 'bg-warning-100 text-warning-900' };
  return { label: `Válido até ${date.format(expiry)}`, className: 'bg-success-100 text-success-800' };
}

export function DocumentsPage() {
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [items, setItems] = useState<ChurchDocument[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [filters, setFilters] = useState<DocumentFilters>({ congregacaoId: congregacaoAtualId ?? undefined, status: 'ativo' });
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [selected, setSelected] = useState<ChurchDocument | null>(null);
  const [archiving, setArchiving] = useState(false);
  const canManage = hasPermission('documentos.gerenciar');

  useEffect(() => setFilters((current) => ({ ...current, congregacaoId: congregacaoAtualId ?? undefined })), [congregacaoAtualId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [documents, loadedCategories] = await Promise.all([listChurchDocuments(filters), listDocumentCategories()]);
      setItems(documents);
      setCategories(loadedCategories);
    } catch { showToast('Não foi possível carregar os documentos.', 'error'); }
    finally { setLoading(false); }
  }, [filters, showToast]);

  useEffect(() => { void load(); }, [load]);

  const totals = useMemo(() => ({
    active: items.filter((item) => item.status === 'ativo').length,
    expiring: items.filter((item) => { if (!item.validade_em || item.status !== 'ativo') return false; const days = (new Date(`${item.validade_em}T23:59:59`).getTime() - Date.now()) / 86_400_000; return days >= 0 && days <= 30; }).length,
    expired: items.filter((item) => item.validade_em && new Date(`${item.validade_em}T23:59:59`).getTime() < Date.now()).length,
  }), [items]);

  const download = async (item: ChurchDocument) => {
    setDownloadingId(item.id);
    try { const url = await getChurchDocumentDownloadUrl(item); window.open(url, '_blank', 'noopener,noreferrer'); }
    catch { showToast('Não foi possível gerar o download seguro.', 'error'); }
    finally { setDownloadingId(null); }
  };

  const archive = async () => {
    if (!selected) return;
    setArchiving(true);
    try { await archiveChurchDocument(selected.id); setSelected(null); showToast('Documento arquivado.', 'success'); await load(); }
    catch { showToast('Não foi possível arquivar o documento.', 'error'); }
    finally { setArchiving(false); }
  };

  return <div className="container-page py-8 sm:py-10">
    <SectionHeading eyebrow="Arquivo institucional" title="Documentos" description="Centralize atas, contratos, certificados, licenças e demais arquivos da igreja em um repositório privado e organizado." action={canManage ? <div className="flex flex-wrap gap-3"><Button variant="outline" onClick={() => navigate('/dashboard/documentos/gerar')}><FileBadge2 size={17} />Gerar documento</Button><Button onClick={() => navigate('/dashboard/documentos/novo')}><Plus size={17} />Novo documento</Button></div> : undefined} />

    {canManage && <Card className="mt-6 border-primary-200 bg-primary-50 p-5 sm:p-6"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-lg font-bold text-surface-950">Documentos que começam com uma pessoa</h2><p className="mt-1 text-sm text-surface-600">Ficha de membro, certificado de batismo e apresentação infantil. Escolha o modelo e confira a prévia.</p></div><Button className="shrink-0" onClick={() => navigate('/dashboard/documentos/gerar')}>Escolher modelo</Button></div></Card>}

    <div className="mt-7 grid gap-4 sm:grid-cols-3"><Summary icon={FileCheck2} label="Documentos ativos" value={totals.active} /><Summary icon={CalendarClock} label="Vencem em 30 dias" value={totals.expiring} tone="warning" /><Summary icon={FolderArchive} label="Documentos vencidos" value={totals.expired} tone="error" /></div>

    <Card className="mt-7 p-5 sm:p-6"><div className="flex items-center gap-2"><Filter size={18} className="text-primary-600" /><h2 className="font-bold text-surface-950">Filtros</h2></div><div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-6">
      <Input label="Buscar" value={filters.busca ?? ''} onChange={(event) => setFilters((current) => ({ ...current, busca: event.target.value || undefined }))} placeholder="Título, número ou arquivo" icon={<Search size={16} />} containerClassName="xl:col-span-2" />
      <Select label="Congregação" name="congregacao" value={filters.congregacaoId ?? ''} onChange={(event) => setFilters((current) => ({ ...current, congregacaoId: event.target.value || undefined }))}><option value="">Todas permitidas</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select>
      <Select label="Categoria" name="categoria" value={filters.categoria ?? ''} onChange={(event) => setFilters((current) => ({ ...current, categoria: event.target.value || undefined }))}><option value="">Todas</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</Select>
      <Select label="Situação" name="status" value={filters.status ?? ''} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value as DocumentStatus || undefined }))}><option value="">Todas</option>{Object.entries(DOCUMENT_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
      <Select label="Validade" name="validade" value={filters.validade ?? ''} onChange={(event) => setFilters((current) => ({ ...current, validade: event.target.value as DocumentFilters['validade'] || undefined }))}><option value="">Todas</option><option value="validos">Válidos</option><option value="vence_30_dias">Vencem em 30 dias</option><option value="vencidos">Vencidos</option><option value="sem_validade">Sem validade</option></Select>
    </div></Card>

    {loading ? <div className="mt-6 h-96 animate-pulse rounded-2xl bg-surface-100" /> : items.length === 0 ? <div className="mt-6"><EmptyState title="Nenhum documento encontrado" description="Envie o primeiro arquivo ou altere os filtros da pesquisa." icon={Files} /></div> : <Card className="mt-6 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[1100px] text-left text-sm"><thead className="bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-5 py-3">Documento</th><th className="px-5 py-3">Categoria / número</th><th className="px-5 py-3">Congregação / vínculo</th><th className="px-5 py-3">Data</th><th className="px-5 py-3">Validade</th><th className="px-5 py-3">Arquivo</th><th className="px-5 py-3 text-right">Ações</th></tr></thead><tbody className="divide-y divide-surface-100">{items.map((item) => { const validityInfo = validity(item); const link = item.departamento?.nome || item.grupo?.nome || 'Institucional'; return <tr key={item.id} className={item.status === 'arquivado' ? 'bg-surface-50 opacity-70' : ''}><td className="px-5 py-4"><p className="font-extrabold text-surface-950">{item.titulo}</p><p className="mt-1 max-w-xs truncate text-xs text-surface-500">{item.descricao || item.nome_arquivo}</p></td><td className="px-5 py-4"><p className="font-semibold text-surface-800">{item.categoria}</p><p className="mt-1 text-xs text-surface-500">{item.numero_documento || 'Sem número'}</p></td><td className="px-5 py-4"><p className="text-surface-700">{item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : '—'}</p><p className="mt-1 text-xs text-surface-400">{link}</p></td><td className="px-5 py-4 text-surface-600">{item.data_documento ? date.format(new Date(`${item.data_documento}T12:00:00`)) : 'Não informada'}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${validityInfo.className}`}>{validityInfo.label}</span></td><td className="px-5 py-4"><p className="max-w-[180px] truncate text-surface-700" title={item.nome_arquivo}>{item.nome_arquivo}</p><p className="mt-1 text-xs text-surface-400">{fileSize(item.tamanho_bytes)}</p></td><td className="px-5 py-4"><div className="flex justify-end gap-1"><button type="button" disabled={downloadingId === item.id} onClick={() => void download(item)} className="rounded-lg p-2 text-surface-500 hover:bg-success-50 hover:text-success-700 disabled:opacity-50" aria-label={`Baixar ${item.titulo}`}><Download size={17} /></button>{canManage && <><button type="button" onClick={() => navigate(`/dashboard/documentos/${item.id}/editar`)} className="rounded-lg p-2 text-surface-500 hover:bg-primary-50 hover:text-primary-700" aria-label={`Editar ${item.titulo}`}><Pencil size={17} /></button>{item.status === 'ativo' && <button type="button" onClick={() => setSelected(item)} className="rounded-lg p-2 text-surface-500 hover:bg-surface-100 hover:text-surface-900" aria-label={`Arquivar ${item.titulo}`}><Archive size={17} /></button>}</>}</div></td></tr>; })}</tbody></table></div></Card>}

    <ConfirmDialog open={Boolean(selected)} title="Arquivar documento?" description={selected ? `O documento “${selected.titulo}” será retirado da lista padrão, mas o arquivo e seu histórico continuarão preservados.` : ''} confirmLabel="Arquivar" loading={archiving} onCancel={() => setSelected(null)} onConfirm={() => void archive()} />
  </div>;
}

function Summary({ icon: Icon, label, value, tone = 'primary' }: { icon: typeof FileCheck2; label: string; value: number; tone?: 'primary' | 'warning' | 'error' }) {
  const style = tone === 'warning' ? 'bg-warning-100 text-warning-900' : tone === 'error' ? 'bg-error-50 text-error-700' : 'bg-primary-100 text-primary-700';
  return <Card className="flex items-center gap-4 p-5"><div className={`flex h-11 w-11 items-center justify-center rounded-xl ${style}`}><Icon size={21} /></div><div><p className="text-xs font-semibold text-surface-500">{label}</p><p className="mt-1 text-2xl font-extrabold text-surface-950">{value}</p></div></Card>;
}
