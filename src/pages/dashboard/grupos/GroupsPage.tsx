import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Group, Music2, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useCongregation } from '@/hooks/useCongregation';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { deleteGroup, listGroups } from '@/services/grupos';
import type { Group as ChurchGroup } from '@/types/organizacao';
import { formatCongregationLabel } from '@/utils/format';

export function GroupsPage() {
  const navigate = useNavigate();
  const { congregacaoAtualId } = useCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [items, setItems] = useState<ChurchGroup[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [selected, setSelected] = useState<ChurchGroup | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await listGroups(congregacaoAtualId ?? undefined)); }
    catch { showToast('Não foi possível carregar os grupos.', 'error'); }
    finally { setLoading(false); }
  }, [congregacaoAtualId, showToast]);
  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => { const value = search.trim().toLocaleLowerCase('pt-BR'); return value ? items.filter((item) => `${item.nome} ${item.descricao ?? ''}`.toLocaleLowerCase('pt-BR').includes(value)) : items; }, [items, search]);
  const remove = async () => { if (!selected) return; setDeleting(true); try { await deleteGroup(selected.id); setSelected(null); showToast('Grupo excluído com sucesso.', 'success'); await load(); } catch { showToast('Não foi possível excluir o grupo.', 'error'); } finally { setDeleting(false); } };

  return <div className="container-page py-8 sm:py-10"><SectionHeading eyebrow="Organização da igreja" title="Grupos" description="Crie equipes que podem reunir pessoas de diferentes departamentos, como louvor, recepção, mídia ou ação social." action={hasPermission('grupos.gerenciar') ? <Button onClick={() => navigate('/dashboard/grupos/novo')}><Plus size={17} />Novo grupo</Button> : undefined} /><Card className="mt-7 p-4 sm:p-5"><div className="max-w-xl"><Input label="Buscar grupo" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome ou descrição" icon={<Search size={16} />} /></div></Card>{loading ? <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="h-52 animate-pulse rounded-2xl bg-surface-100" />)}</div> : filtered.length === 0 ? <div className="mt-6"><EmptyState title="Nenhum grupo encontrado" description="Cadastre o primeiro grupo ou ajuste a busca." icon={Group} /></div> : <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map((item) => { const members = item.membros?.filter((member) => member.ativo).length ?? 0; return <Card key={item.id} className="p-5"><div className="flex items-start justify-between gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><Music2 size={21} /></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.ativo ? 'bg-success-100 text-success-800' : 'bg-surface-100 text-surface-600'}`}>{item.ativo ? 'Ativo' : 'Inativo'}</span></div><h2 className="mt-4 text-xl font-bold text-surface-950">{item.nome}</h2><p className="mt-1 text-xs font-semibold text-surface-500">{item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : '—'}</p><p className="mt-3 line-clamp-3 min-h-[60px] text-sm leading-5 text-surface-600">{item.descricao || 'Sem descrição.'}</p><div className="mt-5 flex items-center justify-between border-t border-surface-100 pt-4"><span className="inline-flex items-center gap-1.5 text-sm font-semibold text-surface-600"><Users size={16} />{members} participante(s)</span><div className="flex gap-1"><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-surface-100 hover:text-surface-900" aria-label={`Visualizar ${item.nome}`} onClick={() => navigate(`/dashboard/grupos/${item.id}`)}><Eye size={17} /></button>{hasPermission('grupos.gerenciar') && <><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-primary-50 hover:text-primary-700" aria-label={`Editar ${item.nome}`} onClick={() => navigate(`/dashboard/grupos/${item.id}/editar`)}><Pencil size={17} /></button><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700" aria-label={`Excluir ${item.nome}`} onClick={() => setSelected(item)}><Trash2 size={17} /></button></>}</div></div></Card>; })}</div>}<ConfirmDialog open={Boolean(selected)} title="Excluir grupo?" description={selected ? `O grupo ${selected.nome} e seus vínculos serão excluídos.` : ''} loading={deleting} onCancel={() => setSelected(null)} onConfirm={() => void remove()} /></div>;
}
