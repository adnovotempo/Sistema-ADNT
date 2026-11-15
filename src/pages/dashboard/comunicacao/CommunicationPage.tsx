import { useCallback, useEffect, useMemo, useState } from 'react';
import { Archive, BellRing, CalendarClock, ExternalLink, Filter, Megaphone, Pencil, Pin, Plus, Search, UsersRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SiteContentSettings } from '@/components/public/SiteContentSettings';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { useCongregation } from '@/hooks/useCongregation';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { archiveCommunicationNotice, listCommunicationNotices } from '@/services/comunicacao';
import type { CommunicationAudience, CommunicationFilters, CommunicationNotice, CommunicationType } from '@/types/comunicacao';
import { COMMUNICATION_AUDIENCE_LABELS, COMMUNICATION_TYPE_LABELS } from '@/types/comunicacao';
import { formatCongregationLabel } from '@/utils/format';

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function noticeState(notice: CommunicationNotice) {
  const now = Date.now();
  if (!notice.ativo) return 'Arquivado';
  if (new Date(notice.publicado_em).getTime() > now) return 'Agendado';
  if (notice.expira_em && new Date(notice.expira_em).getTime() <= now) return 'Expirado';
  return 'Publicado';
}

function typeTone(type: CommunicationType) {
  if (type === 'urgente') return 'bg-error-50 text-error-800 border-error-200';
  if (type === 'celebracao') return 'bg-success-100 text-success-800 border-success-200';
  if (type === 'aviso') return 'bg-warning-100 text-warning-900 border-warning-200';
  return 'bg-primary-100 text-primary-800 border-primary-200';
}

export function CommunicationPage() {
  const navigate = useNavigate();
  const { congregacoes, congregacaoAtualId } = useCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [items, setItems] = useState<CommunicationNotice[]>([]);
  const [filters, setFilters] = useState<CommunicationFilters>({ congregacaoId: congregacaoAtualId ?? undefined });
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<CommunicationNotice | null>(null);
  const [archiving, setArchiving] = useState(false);
  const canManage = hasPermission('comunicacao.gerenciar');

  useEffect(() => setFilters((current) => ({ ...current, congregacaoId: congregacaoAtualId ?? undefined })), [congregacaoAtualId]);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await listCommunicationNotices(filters)); }
    catch { showToast('Não foi possível carregar os comunicados.', 'error'); }
    finally { setLoading(false); }
  }, [filters, showToast]);

  useEffect(() => { void load(); }, [load]);

  const totals = useMemo(() => ({
    active: items.filter((item) => noticeState(item) === 'Publicado').length,
    scheduled: items.filter((item) => noticeState(item) === 'Agendado').length,
    fixed: items.filter((item) => item.fixado && item.ativo).length,
  }), [items]);

  const archive = async () => {
    if (!selected) return;
    setArchiving(true);
    try { await archiveCommunicationNotice(selected.id); setSelected(null); showToast('Comunicado arquivado.', 'success'); await load(); }
    catch { showToast('Não foi possível arquivar o comunicado.', 'error'); }
    finally { setArchiving(false); }
  };

  return <div className="container-page py-8 sm:py-10">
    {canManage && <details className="mb-6 rounded-2xl border border-surface-200 bg-white p-5"><summary className="cursor-pointer font-bold text-primary-700">Publicar no site e em Missões</summary><p className="mt-3 text-sm text-surface-600">Conteúdo público para todos os visitantes: cultos, vídeos, fotos e registros de Moçambique.</p><SiteContentSettings /></details>}
    <SectionHeading eyebrow="Informação e cuidado" title="Comunicação" description="Publique avisos para toda a congregação ou direcione a departamentos e grupos. Os membros recebem apenas os comunicados destinados a eles." action={canManage ? <Button onClick={() => navigate('/dashboard/comunicacao/novo')}><Plus size={17} />Novo comunicado</Button> : undefined} />

    <div className="mt-7 grid gap-4 sm:grid-cols-3"><Summary icon={BellRing} label="Publicados agora" value={totals.active} /><Summary icon={CalendarClock} label="Agendados" value={totals.scheduled} /><Summary icon={Pin} label="Fixados" value={totals.fixed} /></div>

    <Card className="mt-7 p-5 sm:p-6"><div className="flex items-center gap-2"><Filter size={18} className="text-primary-600" /><h2 className="font-bold text-surface-950">Filtros</h2></div><div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-6">
      <Input label="Buscar" value={filters.busca ?? ''} onChange={(event) => setFilters((current) => ({ ...current, busca: event.target.value || undefined }))} placeholder="Título ou mensagem" icon={<Search size={16} />} containerClassName="xl:col-span-2" />
      <Select label="Congregação" name="congregacao" value={filters.congregacaoId ?? ''} onChange={(event) => setFilters((current) => ({ ...current, congregacaoId: event.target.value || undefined }))}><option value="">Todas permitidas</option>{congregacoes.map((item) => <option key={item.id} value={item.id}>{formatCongregationLabel(item.nome_curto, item.nome)}</option>)}</Select>
      <Select label="Tipo" name="tipo" value={filters.tipo ?? ''} onChange={(event) => setFilters((current) => ({ ...current, tipo: event.target.value as CommunicationType || undefined }))}><option value="">Todos</option>{Object.entries(COMMUNICATION_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
      <Select label="Público" name="publico" value={filters.publicoAlvo ?? ''} onChange={(event) => setFilters((current) => ({ ...current, publicoAlvo: event.target.value as CommunicationAudience || undefined }))}><option value="">Todos</option>{Object.entries(COMMUNICATION_AUDIENCE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
      <Select label="Situação" name="situacao" value={filters.situacao ?? ''} onChange={(event) => setFilters((current) => ({ ...current, situacao: event.target.value as CommunicationFilters['situacao'] || undefined }))}><option value="">Todas</option><option value="ativos">Publicados</option><option value="agendados">Agendados</option><option value="expirados">Expirados</option><option value="arquivados">Arquivados</option></Select>
    </div></Card>

    {loading ? <div className="mt-6 h-96 animate-pulse rounded-2xl bg-surface-100" /> : items.length === 0 ? <div className="mt-6"><EmptyState title="Nenhum comunicado encontrado" description="Cadastre o primeiro aviso ou altere os filtros da pesquisa." icon={Megaphone} /></div> : <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{items.map((item) => {
      const state = noticeState(item);
      const target = item.publico_alvo === 'departamento' ? item.departamento?.nome : item.publico_alvo === 'grupo' ? item.grupo?.nome : 'Toda a congregação';
      return <Card key={item.id} className={`flex flex-col p-5 ${state === 'Arquivado' || state === 'Expirado' ? 'opacity-65' : ''}`}><div className="flex items-start justify-between gap-3"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${typeTone(item.tipo)}`}>{COMMUNICATION_TYPE_LABELS[item.tipo]}</span><span className="rounded-full bg-surface-100 px-2.5 py-1 text-xs font-bold text-surface-600">{state}</span></div>{item.fixado && <Pin size={17} className="shrink-0 fill-primary-500 text-primary-600" />}</div><h2 className="mt-4 text-lg font-extrabold text-surface-950">{item.titulo}</h2><p className="mt-2 line-clamp-4 whitespace-pre-line text-sm leading-6 text-surface-600">{item.mensagem}</p><div className="mt-4 space-y-1.5 text-xs text-surface-500"><p className="flex items-center gap-2"><UsersRound size={14} />{target || 'Público não identificado'}</p><p>Publicação: {dateTime.format(new Date(item.publicado_em))}</p>{item.expira_em && <p>Expira: {dateTime.format(new Date(item.expira_em))}</p>}<p>{item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : '—'}</p></div>{item.link_url && <a href={item.link_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary-700 hover:text-primary-800">{item.link_rotulo || 'Abrir link'}<ExternalLink size={14} /></a>}<div className="mt-auto flex justify-end gap-1 border-t border-surface-100 pt-4">{canManage && <><button type="button" onClick={() => navigate(`/dashboard/comunicacao/${item.id}/editar`)} className="rounded-lg p-2 text-surface-500 hover:bg-primary-50 hover:text-primary-700" aria-label={`Editar ${item.titulo}`}><Pencil size={17} /></button>{item.ativo && <button type="button" onClick={() => setSelected(item)} className="rounded-lg p-2 text-surface-500 hover:bg-surface-100 hover:text-surface-900" aria-label={`Arquivar ${item.titulo}`}><Archive size={17} /></button>}</>}</div></Card>;
    })}</div>}

    <ConfirmDialog open={Boolean(selected)} title="Arquivar comunicado?" description={selected ? `O comunicado “${selected.titulo}” deixará de aparecer para os membros, mas continuará preservado no histórico.` : ''} confirmLabel="Arquivar" loading={archiving} onCancel={() => setSelected(null)} onConfirm={() => void archive()} />
  </div>;
}

function Summary({ icon: Icon, label, value }: { icon: typeof BellRing; label: string; value: number }) {
  return <Card className="flex items-center gap-4 p-5"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><Icon size={21} /></div><div><p className="text-xs font-semibold text-surface-500">{label}</p><p className="mt-1 text-2xl font-extrabold text-surface-950">{value}</p></div></Card>;
}
