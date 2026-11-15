import { useCallback, useEffect, useState } from 'react';
import { Archive, ArrowLeft, Building2, CalendarDays, CircleDollarSign, History, MapPin, Pencil, Tag, Trash2, UserRound, Wrench } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { deletePatrimonyItem, getPatrimonyItemById, listPatrimonyMovements } from '@/services/patrimonio';
import type { PatrimonyItem, PatrimonyMovement, PatrimonyStatus } from '@/types/patrimonio';
import { PATRIMONY_ACQUISITION_LABELS, PATRIMONY_CONDITION_LABELS, PATRIMONY_MOVEMENT_LABELS, PATRIMONY_STATUS_LABELS } from '@/types/patrimonio';
import { formatCongregationLabel } from '@/utils/format';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function statusClass(status: PatrimonyStatus) {
  if (status === 'ativo') return 'bg-success-100 text-success-800';
  if (status === 'manutencao') return 'bg-warning-100 text-warning-800';
  if (status === 'baixado') return 'bg-error-50 text-error-700';
  return 'bg-primary-100 text-primary-800';
}

export function PatrimonyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [item, setItem] = useState<PatrimonyItem | null>(null);
  const [movements, setMovements] = useState<PatrimonyMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setLoadError(false);
    try {
      const [loadedItem, loadedMovements] = await Promise.all([getPatrimonyItemById(id), listPatrimonyMovements(id)]);
      if (!loadedItem) throw new Error();
      setItem(loadedItem);
      setMovements(loadedMovements);
    } catch { setLoadError(true); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const remove = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      await deletePatrimonyItem(id);
      showToast('Patrimônio excluído definitivamente.', 'success');
      navigate('/dashboard/patrimonio', { replace: true });
    } catch { showToast('Não foi possível excluir o patrimônio.', 'error'); }
    finally { setDeleting(false); }
  };

  if (loading) return <div className="container-page py-10"><div className="h-52 animate-pulse rounded-2xl bg-surface-100" /><div className="mt-6 h-96 animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (loadError || !item) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold">Patrimônio não encontrado</h1><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/patrimonio')}>Voltar</Button></Card></div>;

  return <div className="container-page py-8 sm:py-10"><button type="button" onClick={() => navigate('/dashboard/patrimonio')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar ao patrimônio</button>
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between"><div className="flex items-start gap-4"><div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><Archive size={27} /></div><div><div className="flex flex-wrap items-center gap-3"><h1 className="text-3xl font-extrabold text-surface-950">{item.nome}</h1><span className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass(item.status)}`}>{PATRIMONY_STATUS_LABELS[item.status]}</span></div><p className="mt-2 font-mono text-sm font-bold text-primary-700">{item.codigo}</p><p className="mt-1 text-sm text-surface-500">{item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : '—'}</p></div></div><div className="flex flex-wrap gap-2">{hasPermission('patrimonio.editar') && <Button variant="outline" onClick={() => navigate(`/dashboard/patrimonio/${item.id}/editar`)}><Pencil size={16} />Editar</Button>}{hasPermission('patrimonio.excluir') && <Button variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 size={16} />Excluir</Button>}</div></div>

    <div className="mt-8 grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]"><Card className="p-5 sm:p-7"><h2 className="text-lg font-bold text-surface-950">Informações do bem</h2><div className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3"><Info icon={Tag} label="Categoria" value={item.categoria} /><Info icon={Wrench} label="Conservação" value={PATRIMONY_CONDITION_LABELS[item.estado_conservacao]} /><Info icon={MapPin} label="Localização" value={item.localizacao || 'Não informada'} /><Info icon={UserRound} label="Responsável" value={item.responsavel?.nome_completo || 'Não definido'} /><Info icon={Building2} label="Marca / modelo" value={[item.marca, item.modelo].filter(Boolean).join(' · ') || 'Não informado'} /><Info icon={Archive} label="Número de série" value={item.numero_serie || 'Não informado'} /><Info icon={CalendarDays} label="Aquisição" value={item.data_aquisicao ? date.format(new Date(`${item.data_aquisicao}T00:00:00Z`)) : 'Não informada'} /><Info icon={CircleDollarSign} label="Valor de aquisição" value={item.valor_aquisicao === null ? 'Não informado' : currency.format(item.valor_aquisicao)} /><Info icon={Tag} label="Forma de aquisição" value={PATRIMONY_ACQUISITION_LABELS[item.forma_aquisicao]} /><Info icon={Building2} label="Fornecedor / doador" value={item.fornecedor || 'Não informado'} /><Info icon={Archive} label="Nota fiscal / documento" value={item.nota_fiscal || 'Não informado'} /></div>{item.descricao && <div className="mt-6 border-t border-surface-100 pt-5"><p className="text-xs font-bold uppercase tracking-wide text-surface-400">Descrição</p><p className="mt-2 text-sm leading-6 text-surface-700">{item.descricao}</p></div>}{item.observacoes && <div className="mt-5"><p className="text-xs font-bold uppercase tracking-wide text-surface-400">Observações</p><p className="mt-2 text-sm leading-6 text-surface-700">{item.observacoes}</p></div>}</Card>
      <Card className="p-5 sm:p-6"><h2 className="font-bold text-surface-950">Situação atual</h2><div className="mt-5 space-y-4"><SideInfo label="Situação" value={PATRIMONY_STATUS_LABELS[item.status]} /><SideInfo label="Conservação" value={PATRIMONY_CONDITION_LABELS[item.estado_conservacao]} /><SideInfo label="Última atualização" value={dateTime.format(new Date(item.updated_at))} />{item.status === 'baixado' && <><SideInfo label="Data da baixa" value={item.data_baixa ? date.format(new Date(`${item.data_baixa}T00:00:00Z`)) : '—'} /><SideInfo label="Motivo" value={item.motivo_baixa || '—'} /></>}</div>{item.status !== 'baixado' && hasPermission('patrimonio.editar') && <Button className="mt-6" fullWidth variant="outline" onClick={() => navigate(`/dashboard/patrimonio/${item.id}/editar`)}>Atualizar situação</Button>}</Card></div>

    <div className="mt-10"><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Rastreabilidade</p><h2 className="mt-2 text-2xl font-bold text-surface-950">Histórico de movimentações</h2><p className="mt-1 text-sm text-surface-600">Mudanças de situação, conservação, local ou responsável aparecem automaticamente aqui.</p></div>
    {movements.length === 0 ? <div className="mt-5"><EmptyState title="Nenhuma movimentação registrada" description="As alterações futuras aparecerão neste histórico." icon={History} /></div> : <Card className="mt-5 divide-y divide-surface-100">{movements.map((movement) => <div key={movement.id} className="flex gap-4 p-5 sm:p-6"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><History size={18} /></div><div className="min-w-0 flex-1"><div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"><p className="font-bold text-surface-950">{PATRIMONY_MOVEMENT_LABELS[movement.tipo]}</p><time className="text-xs text-surface-400">{dateTime.format(new Date(movement.data_movimentacao))}</time></div><p className="mt-2 text-sm leading-6 text-surface-600">{movementDescription(movement)}</p>{movement.observacoes && <p className="mt-2 rounded-lg bg-surface-50 px-3 py-2 text-xs text-surface-600">{movement.observacoes}</p>}</div></div>)}</Card>}

    <ConfirmDialog open={confirmDelete} title="Excluir patrimônio definitivamente?" description={`O patrimônio “${item.nome}” e todo o histórico serão removidos. Para preservar o inventário, prefira editar o item e alterar a situação para Baixado.`} confirmLabel="Excluir definitivamente" loading={deleting} onCancel={() => setConfirmDelete(false)} onConfirm={() => void remove()} />
  </div>;
}

function Info({ icon: Icon, label, value }: { icon: typeof Archive; label: string; value: string }) {
  return <div className="flex gap-3"><Icon size={17} className="mt-0.5 shrink-0 text-primary-600" /><div><p className="text-xs font-bold uppercase tracking-wide text-surface-400">{label}</p><p className="mt-1 text-sm font-semibold text-surface-800">{value}</p></div></div>;
}

function SideInfo({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs font-bold uppercase tracking-wide text-surface-400">{label}</p><p className="mt-1 text-sm font-semibold text-surface-800">{value}</p></div>;
}

function movementDescription(movement: PatrimonyMovement) {
  const details: string[] = [];
  if (movement.status_anterior !== movement.status_novo && movement.status_novo) details.push(`Situação: ${movement.status_anterior ? PATRIMONY_STATUS_LABELS[movement.status_anterior] : '—'} → ${PATRIMONY_STATUS_LABELS[movement.status_novo]}`);
  if (movement.estado_anterior !== movement.estado_novo && movement.estado_novo) details.push(`Conservação: ${movement.estado_anterior ? PATRIMONY_CONDITION_LABELS[movement.estado_anterior] : '—'} → ${PATRIMONY_CONDITION_LABELS[movement.estado_novo]}`);
  if (movement.localizacao_anterior !== movement.localizacao_nova) details.push(`Local: ${movement.localizacao_anterior || 'Não informado'} → ${movement.localizacao_nova || 'Não informado'}`);
  if (movement.responsavel_anterior_id !== movement.responsavel_novo_id) details.push(`Responsável: ${movement.responsavel_anterior?.nome_completo || 'Não definido'} → ${movement.responsavel_novo?.nome_completo || 'Não definido'}`);
  return details.join(' · ') || 'Registro criado no inventário.';
}
