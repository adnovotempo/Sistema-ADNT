import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Group, Pencil } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { OrganizationMembersManager } from '@/components/organizacao/OrganizationMembersManager';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { usePermissions } from '@/hooks/usePermissions';
import { addManyMembers } from '@/services/departamentos';
import { addGroupMember, getGroupById, listGroupMembers, removeGroupMember } from '@/services/grupos';
import type { Group as ChurchGroup, OrganizationMember } from '@/types/organizacao';
import { formatCongregationLabel } from '@/utils/format';

export function GroupDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const [item, setItem] = useState<ChurchGroup | null>(null);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const load = useCallback(async () => { if (!id) return; setLoading(true); try { const [group, memberItems] = await Promise.all([getGroupById(id), listGroupMembers(id)]); if (!group) throw new Error(); setItem(group); setMembers(memberItems); } catch { setError(true); } finally { setLoading(false); } }, [id]);
  useEffect(() => { void load(); }, [load]);

  if (loading) return <div className="container-page py-10"><div className="h-44 animate-pulse rounded-2xl bg-surface-100" /><div className="mt-6 h-72 animate-pulse rounded-2xl bg-surface-100" /></div>;
  if (error || !item || !id) return <div className="container-page py-10"><Card className="p-8 text-center"><h1 className="text-xl font-bold">Grupo não encontrado</h1><Button className="mt-5" variant="outline" onClick={() => navigate('/dashboard/grupos')}>Voltar</Button></Card></div>;
  return <div className="container-page py-8 sm:py-10"><button type="button" onClick={() => navigate('/dashboard/grupos')} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 hover:text-primary-700"><ArrowLeft size={17} />Voltar aos grupos</button><div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-primary-700"><Group size={27} /></div><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Grupo</p><h1 className="mt-1 text-3xl font-extrabold text-surface-950">{item.nome}</h1><p className="mt-1 text-sm text-surface-500">{item.congregacao ? formatCongregationLabel(item.congregacao.nome_curto, item.congregacao.nome) : '—'}</p></div></div>{hasPermission('grupos.gerenciar') && <Button variant="outline" onClick={() => navigate(`/dashboard/grupos/${id}/editar`)}><Pencil size={16} />Editar</Button>}</div><Card className="mt-8 p-5 sm:p-6"><p className="text-sm leading-6 text-surface-700">{item.descricao || 'Sem descrição cadastrada.'}</p><p className="mt-4 rounded-xl bg-primary-50 px-4 py-3 text-sm text-primary-900">Este grupo é independente dos departamentos e pode reunir crianças, jovens, irmãos, irmãs ou qualquer outra pessoa da congregação.</p></Card><OrganizationMembersManager title={`Participantes de ${item.nome}`} description={`${members.length} pessoa(s) com vínculo ativo neste grupo.`} congregationId={item.congregacao_id} members={members} canManage={hasPermission('grupos.gerenciar')} addingHint="Uma pessoa pode participar de vários grupos ao mesmo tempo." onAddMany={async (personIds) => { const result = await addManyMembers(personIds, (personId) => addGroupMember(id, personId)); await load(); return result; }} onAdd={async (personId, role) => { await addGroupMember(id, personId, role); await load(); }} onRemove={async (membershipId) => { await removeGroupMember(membershipId); await load(); }} /></div>;
}
