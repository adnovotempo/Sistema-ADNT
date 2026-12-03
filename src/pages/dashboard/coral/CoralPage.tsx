import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Loader2, RefreshCw, Trash2, UserPlus, Users } from 'lucide-react';
import { MinistryTabs } from '@/components/ministry/MinistryTabs';
import { CoralHymnsSection } from '@/components/coral/CoralHymnsSection';
import { CoralHymnMaterials } from '@/components/coral/CoralHymnMaterials';
import { PessoaAvatar } from '@/components/pessoas/PessoaAvatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import { defineChoirmaster, getCoralConfiguration, listCoralHymns, listCoralMembers, removeCoralMember, saveCoralMember } from '@/services/coral';
import { listarPessoasParaSelecao } from '@/services/pessoas';
import { MUSICAL_INSTRUMENTS } from '@/types/membership';
import type { CoralConfiguration, CoralHymn, CoralMember } from '@/types/coral';
import type { PessoaSelectOption } from '@/types/pessoa';
import { isDatabaseStructurePending } from '@/utils/databaseErrors';

type CoralLoadError = 'database-update' | 'generic' | null;
type MemberForm = { pessoaId: string; funcao: string; naipe: string; instrumento: string; observacoes: string };

const MEMBER_ROLES = ['Coralista', 'Solista', 'Músico', 'Apoio'] as const;
const VOICE_PARTS = ['Soprano', 'Contralto', 'Tenor', 'Baixo', 'Instrumental', 'Outro'] as const;
const emptyMember: MemberForm = { pessoaId: '', funcao: 'Coralista', naipe: '', instrumento: '', observacoes: '' };
export function CoralPage() {
  const { congregacaoAtualId } = useCongregation();
  const { usuario } = useCurrentUser();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const canManage = hasPermission('coral.gerenciar');
  const canDefineChoirmaster = usuario?.role === 'secretaria_geral' && usuario.scope === 'global';
  const [configuration, setConfiguration] = useState<CoralConfiguration | null>(null);
  const [people, setPeople] = useState<PessoaSelectOption[]>([]);
  const [members, setMembers] = useState<CoralMember[]>([]);
  const [hymns, setHymns] = useState<CoralHymn[]>([]);
  const [maestroId, setMaestroId] = useState('');
  const [memberForm, setMemberForm] = useState<MemberForm>(emptyMember);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<CoralLoadError>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!congregacaoAtualId) {
      setLoading(false);
      return;
    }
    setLoadError(null);
    try {
      const [config, personItems, memberItems, hymnItems] = await Promise.all([
        getCoralConfiguration(congregacaoAtualId),
        listarPessoasParaSelecao(congregacaoAtualId),
        listCoralMembers(congregacaoAtualId),
        listCoralHymns(congregacaoAtualId),
      ]);
      setConfiguration(config);
      setMaestroId(config?.maestro_id ?? '');
      setPeople(personItems);
      setMembers(memberItems);
      setHymns(hymnItems);
    } catch (error) {
      const nextError = isDatabaseStructurePending(error) ? 'database-update' : 'generic';
      setLoadError(nextError);
      if (nextError === 'generic') showToast('Não foi possível carregar o módulo Coral.', 'error');
    } finally {
      setLoading(false);
    }
  }, [congregacaoAtualId, showToast]);

  useEffect(() => { setLoading(true); void load(); }, [load]);

  const availablePeople = useMemo(() => {
    const memberIds = new Set(members.map((member) => member.pessoa_id));
    return people.filter((person) => !memberIds.has(person.id));
  }, [members, people]);
  const ministryTeam = useMemo(() => members.map((member) => ({ pessoa_id: member.pessoa_id, nome: member.pessoa?.nome_completo ?? 'Pessoa indisponível', foto_url: member.pessoa?.foto_url ?? null, funcao: member.funcao === 'Coralista' && member.naipe ? member.naipe : member.funcao, instrumento: member.instrumento })), [members]);
  const ministrySongs = useMemo(() => hymns.map((hymn) => ({ id: hymn.id, titulo: hymn.titulo, autor: hymn.autor, tom: hymn.tom })), [hymns]);

  const handleDefineChoirmaster = async () => {
    if (!congregacaoAtualId || !maestroId) return;
    setSaving(true);
    try {
      const result = await defineChoirmaster(congregacaoAtualId, maestroId);
      await load();
      showToast(
        result.conta_configurada
          ? 'Maestro definido e acesso ao Coral configurado.'
          : 'Maestro definido. Ative o Portal do Membro dessa pessoa para liberar o acesso administrativo.',
        result.conta_configurada ? 'success' : 'info',
      );
    } catch {
      showToast('Não foi possível definir o maestro.', 'error');
    } finally { setSaving(false); }
  };

  const handleAddMember = async (event: FormEvent) => {
    event.preventDefault();
    if (!congregacaoAtualId || !memberForm.pessoaId) return;
    setSaving(true);
    try {
      await saveCoralMember({
        congregacao_id: congregacaoAtualId,
        pessoa_id: memberForm.pessoaId,
        funcao: memberForm.funcao,
        naipe: memberForm.naipe || null,
        instrumento: memberForm.funcao === 'Músico' ? memberForm.instrumento || null : null,
        observacoes: memberForm.observacoes.trim() || null,
      });
      setMemberForm(emptyMember);
      await load();
      showToast('Integrante incluído no Coral.', 'success');
    } catch { showToast('Não foi possível incluir o integrante.', 'error'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="container-page px-4 py-8 sm:px-6 sm:py-10 lg:px-8"><div className="flex min-h-80 items-center justify-center gap-3 text-sm font-semibold text-surface-600"><Loader2 className="animate-spin text-primary-600" />Carregando Coral...</div></div>;

  return (
    <div className="container-page px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <SectionHeading
        eyebrow="Ministério de música"
        title="Coral"
        description="Escalas, hinos, partituras e equipe, em uma área independente do Louvor."
      />

      {loadError ? (
        <Card className="mt-7 p-8 text-center sm:p-10">
          <p className="text-lg font-extrabold text-surface-950">
            {loadError === 'database-update' ? 'Atualização do banco pendente' : 'Não foi possível carregar o Coral'}
          </p>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-surface-600">
            {loadError === 'database-update'
              ? 'A página já foi publicada, mas as tabelas do Coral ainda precisam ser criadas no Supabase. Aplique a migration desta etapa e tente novamente.'
              : 'Ocorreu uma falha ao consultar os dados. Verifique sua conexão e tente novamente.'}
          </p>
          <Button className="mt-6" variant="outline" onClick={() => void load()}><RefreshCw size={16} />Tentar novamente</Button>
        </Card>
      ) : (
        <>

      <Card className="mt-6 border-primary-200 bg-gradient-to-r from-primary-50 to-white p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <PessoaAvatar nome={configuration?.maestro?.nome_completo || 'Maestro'} fotoUrl={configuration?.maestro?.foto_url ?? null} className="h-16 w-16" />
            <div className="min-w-0"><p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary-600">Maestro responsável</p><h2 className="mt-1 truncate text-xl font-extrabold text-surface-950">{configuration?.maestro?.nome_completo || 'Ainda não definido'}</h2><p className="mt-1 text-sm text-surface-600">Definido somente pela Secretaria Geral. O maestro gerencia apenas o Coral.</p></div>
          </div>
          {canDefineChoirmaster && <div className="grid gap-3 sm:grid-cols-[minmax(260px,1fr)_auto] sm:items-end"><Select label="Selecionar pessoa cadastrada" value={maestroId} onChange={(event) => setMaestroId(event.target.value)}><option value="">Selecione o maestro</option>{people.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select><Button onClick={() => void handleDefineChoirmaster()} loading={saving} disabled={!maestroId}>Definir maestro</Button></div>}
        </div>
      </Card>

      {congregacaoAtualId && <MinistryTabs
        key={congregacaoAtualId} module="coral" congregation={congregacaoAtualId} team={ministryTeam} songs={ministrySongs} canManage={canManage}
        renderMaterials={(id) => { const hymn = hymns.find((item) => item.id === id); return hymn ? <CoralHymnMaterials hymn={hymn} manager /> : null; }}
        repertoire={<CoralHymnsSection key={congregacaoAtualId} hymns={hymns} congregation={congregacaoAtualId} canManage={canManage} onSaved={load} />}
        teamContent={<TeamSection members={members} availablePeople={availablePeople} form={memberForm} setForm={setMemberForm} canManage={canManage} saving={saving} onSubmit={handleAddMember} onRemove={async (id) => { await removeCoralMember(id); await load(); showToast('Integrante removido do Coral.', 'success'); }} />}
      />}
        </>
      )}
    </div>
  );
}

function TeamSection({ members, availablePeople, form, setForm, canManage, saving, onSubmit, onRemove }: { members: CoralMember[]; availablePeople: PessoaSelectOption[]; form: MemberForm; setForm: React.Dispatch<React.SetStateAction<MemberForm>>; canManage: boolean; saving: boolean; onSubmit: (event: FormEvent) => Promise<void>; onRemove: (id: string) => Promise<void> }) {
  const [selectedRole, setSelectedRole] = useState<string>('Coralista');
  const roles = [...new Set([...MEMBER_ROLES, ...members.map((member) => member.funcao)])];
  const selectedMembers = members.filter((member) => member.funcao === selectedRole);
  const parts = [...new Set([...VOICE_PARTS, ...selectedMembers.map((member) => member.naipe || 'Não informado')])];
  return <section><div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label="Funções do Coral">{roles.map((role) => <button key={role} type="button" aria-pressed={selectedRole === role} onClick={() => setSelectedRole(role)} className={`rounded-2xl border p-5 text-left transition ${selectedRole === role ? 'border-primary-600 bg-primary-50 text-primary-800 ring-1 ring-primary-600' : 'border-surface-200 bg-white text-surface-700 hover:bg-surface-50'}`}><span className="block text-lg font-bold">{({Coralista:'Coralistas',Solista:'Solistas','Músico':'Músicos',Apoio:'Apoio'} as Record<string,string>)[role] || role}</span><span className="mt-1 block text-sm">{members.filter((member) => member.funcao === role).length} integrante(s)</span></button>)}</div>{canManage && <Card className="p-5 sm:p-6"><h2 className="text-lg font-extrabold text-surface-950">Adicionar pessoa cadastrada</h2><p className="mt-1 text-sm text-surface-600">O vínculo vale somente para o Coral e não altera a equipe do Louvor.</p><form onSubmit={(event) => void onSubmit(event)} className="mt-5 grid gap-4 lg:grid-cols-2"><Select label="Pessoa" value={form.pessoaId} onChange={(event) => setForm((current) => ({ ...current, pessoaId: event.target.value }))}><option value="">Selecione uma pessoa</option>{availablePeople.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select><Select label="Função" value={form.funcao} onChange={(event) => setForm((current) => ({ ...current, funcao: event.target.value, instrumento: event.target.value === 'Músico' ? current.instrumento : '' }))}>{MEMBER_ROLES.map((role) => <option key={role}>{role}</option>)}</Select><Select label="Naipe" value={form.naipe} onChange={(event) => setForm((current) => ({ ...current, naipe: event.target.value }))}><option value="">Não informado</option>{VOICE_PARTS.map((part) => <option key={part}>{part}</option>)}</Select>{form.funcao === 'Músico' ? <Select label="Instrumento" value={form.instrumento} onChange={(event) => setForm((current) => ({ ...current, instrumento: event.target.value }))}><option value="">Selecione</option>{MUSICAL_INSTRUMENTS.map((instrument) => <option key={instrument}>{instrument}</option>)}</Select> : <Input label="Observações" value={form.observacoes} onChange={(event) => setForm((current) => ({ ...current, observacoes: event.target.value }))} />}<div className="lg:col-span-2 flex justify-end"><Button type="submit" loading={saving} disabled={!form.pessoaId}><UserPlus size={16} />Adicionar ao Coral</Button></div></form></Card>}{selectedMembers.length === 0 ? <div className="mt-6"><EmptyState icon={Users} title="Nenhum integrante nesta função" description="Adicione pessoas já cadastradas para formar a equipe do Coral." /></div> : <div className="mt-6 space-y-6">{parts.filter((part) => selectedMembers.some((member) => (member.naipe || 'Não informado') === part)).map((part) => <section key={part}><h3 className="mb-3 text-lg font-bold text-surface-900">{part}</h3><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{selectedMembers.filter((member) => (member.naipe || 'Não informado') === part).map((member) => <Card key={member.id} className="p-5"><div className="flex items-start gap-3"><PessoaAvatar nome={member.pessoa?.nome_completo || 'Pessoa'} fotoUrl={member.pessoa?.foto_url ?? null} className="h-12 w-12" /><div className="min-w-0 flex-1"><p className="truncate font-extrabold text-surface-950">{member.pessoa?.nome_completo || 'Pessoa indisponível'}</p><p className="mt-1 text-sm font-semibold text-primary-700">{member.funcao}{member.naipe ? ` · ${member.naipe}` : ''}</p><p className="mt-1 text-xs text-surface-500">{member.instrumento || member.observacoes || 'Sem observações'}</p></div>{canManage && <button type="button" onClick={() => void onRemove(member.id)} className="rounded-lg p-2 text-surface-400 hover:bg-error-50 hover:text-error-700" aria-label="Remover integrante"><Trash2 size={16} /></button>}</div></Card>)}</div></section>)}</div>}</section>;
}
