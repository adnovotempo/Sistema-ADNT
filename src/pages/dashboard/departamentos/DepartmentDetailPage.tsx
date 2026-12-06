import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Building2, Pencil } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { OrganizationMembersManager } from '@/components/organizacao/OrganizationMembersManager';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { usePermissions } from '@/hooks/usePermissions';
import { addDepartmentMember, addManyMembers, listDepartmentRecommendations, type DepartmentRecommendation, getDepartmentById, listDepartmentMembers, removeDepartmentMember, listDepartmentLeadership, addDepartmentLeader, removeDepartmentLeader, updateDepartmentRole } from '@/services/departamentos';
import type { Department, OrganizationMember } from '@/types/organizacao';
import { DEPARTMENT_CIVIL_LABELS, DEPARTMENT_SEX_LABELS, DEPARTMENT_LEADER_ROLES, departmentCriteriaSummary } from '@/types/organizacao';
import { formatCongregationLabel } from '@/utils/format';

export function DepartmentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const [item, setItem] = useState<Department | null>(null);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [leaders, setLeaders] = useState<OrganizationMember[]>([]);
  const [recommendations, setRecommendations] = useState<DepartmentRecommendation[]>([]);
  const [tab, setTab] = useState<'lideranca' | 'membros'>('lideranca');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(false);
    try { const [department, memberItems, leaderItems] = await Promise.all([getDepartmentById(id), listDepartmentMembers(id), listDepartmentLeadership(id)]); if (!department) throw new Error(); setItem(department); setMembers(memberItems); setLeaders(leaderItems);
      // Recomendações são um apoio: se falharem, a página continua.
      setRecommendations(hasPermission('departamentos.gerenciar') ? await listDepartmentRecommendations(id).catch(() => []) : []); }
    catch { setError(true); }
    finally { setLoading(false); }
  }, [hasPermission, id]);
  useEffect(() => { void load(); }, [load]);

  if (loading) return <div className="container-page py-10"><div className="h-44 animate-pulse rounded-2xl bg-surface-100" /><div className="mt-6 h-72 animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (error || !item || !id) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold">Departamento não encontrado</h1><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/departamentos')}>Voltar</Button></Card></div>;

  const age = item.idade_minima !== null && item.idade_maxima !== null ? `${item.idade_minima} a ${item.idade_maxima} anos` : item.idade_minima !== null ? `A partir de ${item.idade_minima} anos` : item.idade_maxima !== null ? `Até ${item.idade_maxima} anos` : 'Sem limite de idade';
  return <div className="container-page py-8 sm:py-10"><button type="button" onClick={() => navigate('/dashboard/departamentos')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar aos departamentos</button><div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700">{item.logo_url ? <img src={item.logo_url} alt={`Logo de ${item.nome}`} className="h-full w-full rounded-xl object-contain" /> : <Building2 size={27} />}</div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Departamento</p><h1 className="mt-1 text-3xl font-extrabold text-surface-950">{item.nome}</h1><p className="mt-1 text-sm text-surface-500">{item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : '—'}</p></div></div>{hasPermission('departamentos.gerenciar') && <Button variant="outline" onClick={() => navigate(`/dashboard/departamentos/${id}/editar`)}><Pencil size={16} />Editar</Button>}</div><Card className="mt-8 p-5 sm:p-6"><p className="text-sm leading-6 text-surface-700">{item.descricao || 'Sem descrição cadastrada.'}</p><div className="mt-5 flex flex-wrap gap-2"><span className="rounded-lg bg-surface-100 px-3 py-2 text-xs font-bold text-surface-700">{age}</span><span className="rounded-lg bg-surface-100 px-3 py-2 text-xs font-bold text-surface-700">{DEPARTMENT_SEX_LABELS[item.criterio_sexo]}</span><span className="rounded-lg bg-surface-100 px-3 py-2 text-xs font-bold text-surface-700">{DEPARTMENT_CIVIL_LABELS[item.criterio_estado_civil]}</span></div></Card><div className="mt-8 flex gap-3" role="group" aria-label="Equipe do departamento"><Button variant={tab === 'lideranca' ? 'primary' : 'outline'} onClick={() => setTab('lideranca')}>Liderança ({leaders.length})</Button><Button variant={tab === 'membros' ? 'primary' : 'outline'} onClick={() => setTab('membros')}>Membros ({members.length})</Button></div>{tab === 'lideranca' ? <OrganizationMembersManager key="lideranca" title="Liderança" description="Responsáveis pelo departamento, independentemente da faixa etária ou do departamento do qual participam." congregationId={item.congregacao_id} members={leaders} canManage={hasPermission('departamentos.gerenciar')} roleOptions={DEPARTMENT_LEADER_ROLES} addingHint="Selecione uma pessoa cadastrada da congregação. Este vínculo não altera o departamento dela nem concede acesso administrativo." onAdd={async (personId,role) => {await addDepartmentLeader(id,personId,role);await load();}} onRemove={async (membershipId) => {await removeDepartmentLeader(membershipId);await load();}} onRoleChange={async (membershipId,role) => {await updateDepartmentRole(membershipId,role,true);await load();}} /> : <OrganizationMembersManager key="membros" recommendations={recommendations} criteria={departmentCriteriaSummary(item)} onAddMany={async (personIds) => { const result = await addManyMembers(personIds, (personId) => addDepartmentMember(id, personId)); await load(); return result; }} title={`Membros de ${item.nome}`} description={`${members.length} pessoa(s) com vínculo ativo neste departamento.`} congregationId={item.congregacao_id} members={members} canManage={hasPermission('departamentos.gerenciar')} addingHint="Ao adicionar uma pessoa que já está em outro departamento, o vínculo anterior será encerrado automaticamente." onAdd={async (personId, role) => { await addDepartmentMember(id, personId, role); await load(); }} onRemove={async (membershipId) => { await removeDepartmentMember(membershipId); await load(); }} />}</div>;
}
