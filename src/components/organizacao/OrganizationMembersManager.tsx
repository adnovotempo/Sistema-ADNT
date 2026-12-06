import { PessoaAvatar } from '@/components/pessoas/PessoaAvatar';
import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/hooks/useToast';
import { PeoplePicker } from '@/components/organizacao/PeoplePicker';
import type { DepartmentRecommendation } from '@/services/departamentos';
import { listarPessoasParaSelecao } from '@/services/pessoas';
import type { OrganizationMember } from '@/types/organizacao';
import type { PessoaSelectOption } from '@/types/pessoa';

interface OrganizationMembersManagerProps {
  title: string;
  description: string;
  congregationId: string;
  members: OrganizationMember[];
  canManage: boolean;
  addingHint?: string;
  roleOptions?: string[];
  onRoleChange?: (membershipId: string, role: string) => Promise<void>;
  onAdd: (personId: string, role?: string) => Promise<void>;
  onRemove: (membershipId: string) => Promise<void>;
  /** Membros: inclui várias pessoas de uma vez, sem função. */
  onAddMany?: (personIds: string[]) => Promise<{ added: number; failed: number }>;
  recommendations?: DepartmentRecommendation[];
  criteria?: string;
}

export function OrganizationMembersManager({ title, description, congregationId, members, canManage, addingHint, roleOptions, onRoleChange, onAdd, onRemove, onAddMany, recommendations, criteria }: OrganizationMembersManagerProps) {
  const showRole = !onAddMany;
  const { showToast } = useToast();
  const [people, setPeople] = useState<PessoaSelectOption[]>([]);
  const [personId, setPersonId] = useState('');
  const [role, setRole] = useState('');
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [selected, setSelected] = useState<OrganizationMember | null>(null);

  useEffect(() => {
    let active = true;
    void listarPessoasParaSelecao(congregationId)
      .then((items) => { if (active) setPeople(items); })
      .catch(() => { if (active) setPeople([]); });
    return () => { active = false; };
  }, [congregationId]);

  const available = useMemo(() => {
    const memberIds = new Set(members.map((item) => item.pessoa_id));
    return people.filter((person) => !memberIds.has(person.id));
  }, [members, people]);

  const add = async () => {
    if (saving) return;
    if (roleOptions && !role) { showToast('Selecione a função.', 'error'); return; }
    if (!personId) {
      showToast('Selecione uma pessoa para adicionar.', 'error');
      return;
    }
    setSaving(true);
    try {
      await onAdd(personId, role);
      setPersonId('');
      setRole('');
      showToast('Pessoa vinculada com sucesso.', 'success');
    } catch {
      showToast('Não foi possível vincular esta pessoa.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addMany = async (personIds: string[]) => {
    if (!onAddMany) return;
    const result = await onAddMany(personIds);
    if (result.failed) showToast(`${result.added} incluída(s). ${result.failed} não puderam ser incluídas.`, 'error');
    else showToast(`${result.added} pessoa(s) incluída(s) no grupo.`, 'success');
  };

  const remove = async () => {
    if (!selected) return;
    setRemoving(true);
    try {
      await onRemove(selected.id);
      setSelected(null);
      showToast('Vínculo encerrado e preservado no histórico.', 'success');
    } catch {
      showToast('Não foi possível encerrar o vínculo.', 'error');
    } finally {
      setRemoving(false);
    }
  };

  return (
    <>
      <div className="mt-8"><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-600">Participantes</p><h2 className="mt-2 text-2xl font-bold text-surface-950">{title}</h2><p className="mt-2 text-sm text-surface-600">{description}</p></div>

      {canManage && onAddMany && <PeoplePicker people={available} recommendations={recommendations} criteria={criteria} hint={addingHint} onAdd={addMany} />}
      {canManage && !onAddMany && <Card className="mt-6 p-5 sm:p-6"><h3 className="font-bold text-surface-950">Adicionar pessoa</h3>{addingHint && <p className="mt-1 text-xs leading-5 text-surface-500">{addingHint}</p>}<div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] md:items-end"><Select label="Pessoa" name="organizacao_pessoa" value={personId} onChange={(event) => setPersonId(event.target.value)}><option value="">Selecione</option>{available.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select>{roleOptions ? <Select label="Função" name="organizacao_funcao" value={role} onChange={(event) => setRole(event.target.value)}><option value="">Selecione a função</option>{roleOptions.map((option) => <option key={option}>{option}</option>)}</Select> : <Input label="Função (opcional)" name="organizacao_funcao" value={role} onChange={(event) => setRole(event.target.value)} placeholder="Ex.: líder, vocal" />}<Button onClick={() => void add()} loading={saving}><Plus size={16} />Adicionar</Button></div></Card>}

      {members.length === 0 ? <div className="mt-6"><EmptyState title="Nenhuma pessoa vinculada" description="As pessoas vinculadas aparecerão aqui." icon={Users} /></div> : <Card className="mt-6 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="border-b border-surface-200 bg-surface-50 text-xs uppercase tracking-wide text-surface-500"><tr><th className="px-5 py-4">Pessoa</th><th className="px-5 py-4">Contato</th>{showRole && <th className="px-5 py-4">Função</th>}<th className="px-5 py-4">Entrada</th>{canManage && <th className="px-5 py-4 text-right">Ação</th>}</tr></thead><tbody className="divide-y divide-surface-100">{members.map((member) => <tr key={member.id}><td className="px-5 py-4"><div className="flex items-center gap-3"><PessoaAvatar nome={member.pessoa?.nome_completo || "Pessoa"} fotoUrl={member.pessoa?.foto_url ?? null} className="h-9 w-9" /><span className="font-bold text-surface-950">{member.pessoa?.nome_completo ?? 'Pessoa indisponível'}</span></div></td><td className="px-5 py-4 text-surface-600">{member.pessoa?.whatsapp || member.pessoa?.telefone || member.pessoa?.email || '—'}</td>{showRole && <td className="px-5 py-4 text-surface-700">{canManage && onRoleChange && roleOptions ? <Select aria-label={`Função de ${member.pessoa?.nome_completo}`} value={member.funcao || ''} disabled={saving} onChange={(event) => { setSaving(true); void onRoleChange(member.id,event.target.value).then(() => showToast('Função atualizada.', 'success')).catch(() => showToast('Não foi possível alterar a função.', 'error')).finally(() => setSaving(false)); }}><option value="" disabled>Selecione</option>{[...new Set([...roleOptions,...(member.funcao ? [member.funcao] : [])])].map((option) => <option key={option}>{option}</option>)}</Select> : member.funcao || 'Membro'}</td>}<td className="px-5 py-4 text-surface-600">{member.data_entrada ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(`${member.data_entrada}T00:00:00Z`)) : '—'}</td>{canManage && <td className="px-5 py-4 text-right"><button type="button" className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700" aria-label={`Remover ${member.pessoa?.nome_completo ?? 'pessoa'}`} onClick={() => setSelected(member)}><Trash2 size={17} /></button></td>}</tr>)}</tbody></table></div></Card>}

      <ConfirmDialog open={Boolean(selected)} title="Encerrar vínculo?" description={selected ? `${selected.pessoa?.nome_completo ?? 'A pessoa'} deixará de aparecer como participante ativo(a). O histórico será preservado.` : ''} confirmLabel="Encerrar vínculo" loading={removing} onCancel={() => setSelected(null)} onConfirm={() => void remove()} />
    </>
  );
}
