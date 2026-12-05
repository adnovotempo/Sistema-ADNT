import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, MessageCircle, Pencil, UserPlus, Users } from 'lucide-react';
import { PessoaAvatar } from '@/components/pessoas/PessoaAvatar';
import { MemberPersonalData } from '@/components/member/MemberPersonalData';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/hooks/useToast';
import { addDepartmentMember, listDepartmentMembers, updateDepartmentMember, type GroupMemberData } from '@/services/leadership';
import { listarPessoasParaSelecao } from '@/services/pessoas';
import type { PessoaSelectOption } from '@/types/pessoa';
import { getMissingImportantFields, missingInformationWhatsApp } from '@/utils/memberCompleteness';

/**
 * Secretário(a) do departamento: vê quem do grupo está com dados faltando,
 * edita só esses membros e inclui no grupo pessoas que já estão no cadastro.
 */
export function DepartmentMembers({ departmentId, congregationId, name }: { departmentId: string; congregationId: string; name: string }) {
  const { showToast } = useToast();
  const [members, setMembers] = useState<GroupMemberData[] | null>(null);
  const [people, setPeople] = useState<PessoaSelectOption[]>([]);
  const [filter, setFilter] = useState('faltando');
  const [editing, setEditing] = useState<GroupMemberData | null>(null);
  const [adding, setAdding] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setMembers(await listDepartmentMembers(departmentId)); }
    catch { setMembers([]); showToast('Não foi possível carregar os membros do grupo.', 'error'); }
  }, [departmentId, showToast]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void listarPessoasParaSelecao(congregationId).then(setPeople).catch(() => setPeople([])); }, [congregationId]);

  const rows = useMemo(() => (members ?? []).map((member) => ({ member, missing: getMissingImportantFields(member) })), [members]);
  const incomplete = rows.filter((row) => row.missing.length > 0);
  const visible = filter === 'faltando' ? incomplete : rows;
  const available = useMemo(() => people.filter((person) => !(members ?? []).some((member) => member.id === person.id)), [people, members]);

  const add = async () => {
    if (!adding || busy) return;
    setBusy(true);
    try { await addDepartmentMember(departmentId, adding); setAdding(''); showToast('Pessoa incluída no grupo.', 'success'); await load(); }
    catch (error) { showToast((error as { message?: string }).message?.startsWith('Selecione') ? (error as { message: string }).message : 'Não foi possível incluir a pessoa.', 'error'); }
    finally { setBusy(false); }
  };

  return <div className="container-page space-y-6 py-6">
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-600">Secretaria do grupo</p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.025em] text-surface-950">{name}</h1>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-surface-600">Confira quem está com o cadastro incompleto e atualize os dados. Você vê e edita somente os membros deste grupo.</p>
    </div>

    <div className="grid grid-cols-2 gap-3 sm:max-w-md">
      <Card className="p-4"><p className="text-xs font-semibold text-surface-500">Membros</p><p className="mt-1 font-display text-2xl font-bold">{members?.length ?? '—'}</p></Card>
      <Card className="p-4"><p className="text-xs font-semibold text-surface-500">Com dados faltando</p><p className="mt-1 font-display text-2xl font-bold text-primary-700">{members ? incomplete.length : '—'}</p></Card>
    </div>

    <Card className="grid gap-3 p-5 sm:grid-cols-[1fr_auto] sm:items-end">
      <Select label="Incluir pessoa já cadastrada na igreja" name="grupo-incluir" value={adding} disabled={busy} onChange={(event) => setAdding(event.target.value)}>
        <option value="">Selecione a pessoa</option>
        {available.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}
      </Select>
      <Button onClick={() => void add()} loading={busy} disabled={!adding}><UserPlus size={17} />Incluir no grupo</Button>
      <p className="text-xs text-surface-500 sm:col-span-2">Quem ainda não está no cadastro de membros precisa ser cadastrado primeiro pela secretaria da igreja.</p>
    </Card>

    <SegmentedTabs label="Filtro de membros" value={filter} onChange={setFilter} items={[{ id: 'faltando', label: `Dados faltando (${incomplete.length})` }, { id: 'todos', label: `Todos (${rows.length})` }]} />

    {members === null ? <p role="status" className="text-sm text-surface-500">Carregando membros...</p>
      : !visible.length ? <EmptyState icon={filter === 'faltando' ? CheckCircle2 : Users} title={filter === 'faltando' ? 'Cadastros completos' : 'Nenhum membro no grupo'} description={filter === 'faltando' ? 'Todos os membros deste grupo estão com os dados importantes preenchidos.' : 'Inclua pessoas já cadastradas na igreja usando o campo acima.'} />
        : <ul className="stagger grid gap-3 md:grid-cols-2">{visible.map(({ member, missing }) => <li key={member.id}><Card className="flex h-full flex-col gap-4 p-5">
          <div className="flex min-w-0 items-center gap-3">
            <PessoaAvatar nome={member.nome_completo} fotoUrl={member.foto_url} />
            <div className="min-w-0"><p className="truncate font-display font-bold text-surface-950">{member.nome_completo}</p><p className="text-xs text-surface-500">{member.funcao || 'Membro'}</p></div>
          </div>
          {missing.length ? <div><p className="text-[11px] font-bold uppercase tracking-[0.12em] text-surface-500">Faltando</p><div className="mt-2 flex flex-wrap gap-1.5">{missing.map((field) => <span key={field} className="rounded-full bg-primary-50 px-2.5 py-1 text-[11px] font-semibold text-primary-800 ring-1 ring-primary-100">{field}</span>)}</div></div>
            : <p className="flex items-center gap-2 text-sm font-semibold text-success-700"><CheckCircle2 size={16} />Cadastro completo</p>}
          <div className="mt-auto flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setEditing(member)}><Pencil size={15} />Editar dados</Button>
            {missing.length > 0 && <a href={missingInformationWhatsApp(member)} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-success-700 transition hover:bg-success-50"><MessageCircle size={15} />Pedir pelo WhatsApp</a>}
          </div>
        </Card></li>)}</ul>}

    <Drawer open={Boolean(editing)} title="Dados do membro" subtitle={editing?.nome_completo} onClose={() => setEditing(null)}>
      {editing && <MemberPersonalData key={editing.id} embedded defaultOpen person={editing} refresh={async () => { await load(); setEditing(null); }} save={(dados) => updateDepartmentMember(departmentId, editing.id, dados)} />}
    </Drawer>
  </div>;
}
