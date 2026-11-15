import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, Eye, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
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
import { deleteDepartment, listDepartments } from '@/services/departamentos';
import type { Department } from '@/types/organizacao';
import { DEPARTMENT_CIVIL_LABELS, DEPARTMENT_SEX_LABELS } from '@/types/organizacao';
import { formatCongregationLabel } from '@/utils/format';

function ageLabel(item: Department) {
  if (item.idade_minima !== null && item.idade_maxima !== null) return `${item.idade_minima} a ${item.idade_maxima} anos`;
  if (item.idade_minima !== null) return `A partir de ${item.idade_minima} anos`;
  if (item.idade_maxima !== null) return `Até ${item.idade_maxima} anos`;
  return 'Sem limite de idade';
}

export function DepartmentsPage() {
  const navigate = useNavigate();
  const { congregacaoAtualId } = useCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const [items, setItems] = useState<Department[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [selected, setSelected] = useState<Department | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setItems(await listDepartments(congregacaoAtualId ?? undefined)); }
    catch { showToast('Não foi possível carregar os departamentos.', 'error'); }
    finally { setLoading(false); }
  }, [congregacaoAtualId, showToast]);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const value = search.trim().toLocaleLowerCase('pt-BR');
    return value ? items.filter((item) => `${item.nome} ${item.descricao ?? ''}`.toLocaleLowerCase('pt-BR').includes(value)) : items;
  }, [items, search]);

  const remove = async () => {
    if (!selected) return;
    setDeleting(true);
    try { await deleteDepartment(selected.id); setSelected(null); showToast('Departamento excluído com sucesso.', 'success'); await load(); }
    catch { showToast('Não foi possível excluir o departamento. Verifique se ele está sendo usado por algum usuário.', 'error'); }
    finally { setDeleting(false); }
  };

  return <div className="container-page py-8 sm:py-10">
    <SectionHeading eyebrow="Organização da igreja" title="Departamentos" description="Organize os membros por faixa etária, sexo e situação civil. Cada pessoa pode ter no máximo um departamento ativo." action={hasPermission('departamentos.gerenciar') ? <Button onClick={() => navigate('/dashboard/departamentos/novo')}><Plus size={17} />Novo departamento</Button> : undefined} />
    <Card className="mt-7 p-4 sm:p-5"><div className="max-w-xl"><Input label="Buscar departamento" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome ou descrição" icon={<Search size={16} />} /></div></Card>
    {loading ? <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-56 animate-pulse rounded-2xl bg-surface-100" />)}</div> : filtered.length === 0 ? <div className="mt-6"><EmptyState title="Nenhum departamento encontrado" description="Cadastre o primeiro departamento ou ajuste a busca." icon={Building2} /></div> : <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map((item) => {
      const members = item.membros?.filter((member) => member.ativo).length ?? 0;
      return <Card key={item.id} className="p-5"><div className="flex items-start justify-between gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-100 text-primary-700">{item.logo_url ? <img src={item.logo_url} alt={`Logo de ${item.nome}`} className="h-full w-full rounded-xl object-contain" /> : <Building2 size={21} />}</div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.ativo ? 'bg-success-100 text-success-800' : 'bg-surface-100 text-surface-600'}`}>{item.ativo ? 'Ativo' : 'Inativo'}</span></div><h2 className="mt-4 text-xl font-bold text-surface-950">{item.nome}</h2><p className="mt-1 text-xs font-semibold text-surface-500">{item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : '—'}</p><p className="mt-3 line-clamp-2 min-h-10 text-sm leading-5 text-surface-600">{item.descricao || 'Sem descrição.'}</p><div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-surface-700"><span className="rounded-lg bg-surface-100 px-2.5 py-1.5">{ageLabel(item)}</span><span className="rounded-lg bg-surface-100 px-2.5 py-1.5">{DEPARTMENT_SEX_LABELS[item.criterio_sexo]}</span><span className="rounded-lg bg-surface-100 px-2.5 py-1.5">{DEPARTMENT_CIVIL_LABELS[item.criterio_estado_civil]}</span></div><div className="mt-5 flex items-center justify-between border-t border-surface-100 pt-4"><span className="inline-flex items-center gap-1.5 text-sm font-semibold text-surface-600"><Users size={16} />{members} membro(s)</span><div className="flex gap-1"><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-surface-100 hover:text-surface-900" aria-label={`Visualizar ${item.nome}`} onClick={() => navigate(`/dashboard/departamentos/${item.id}`)}><Eye size={17} /></button>{hasPermission('departamentos.gerenciar') && <><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-primary-50 hover:text-primary-700" aria-label={`Editar ${item.nome}`} onClick={() => navigate(`/dashboard/departamentos/${item.id}/editar`)}><Pencil size={17} /></button><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700" aria-label={`Excluir ${item.nome}`} onClick={() => setSelected(item)}><Trash2 size={17} /></button></>}</div></div></Card>;
    })}</div>}
    <ConfirmDialog open={Boolean(selected)} title="Excluir departamento?" description={selected ? `O departamento ${selected.nome} será excluído e seus vínculos ativos serão removidos. Esta ação deve ser usada somente quando o cadastro não for mais necessário.` : ''} loading={deleting} onCancel={() => setSelected(null)} onConfirm={() => void remove()} />
  </div>;
}
