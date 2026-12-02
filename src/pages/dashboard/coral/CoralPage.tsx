import { PageTransition } from '@/components/common/PageTransition';
import { ActivePill } from '@/components/ui/ActivePill';
import { RehearsalAttendance } from '@/components/diaconato/RehearsalAttendance';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  BellRing,
  CalendarPlus,
  FileMusic,
  Loader2,
  Music2,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { CoralHymnsSection } from '@/components/coral/CoralHymnsSection';
import { CoralHymnMaterials } from '@/components/coral/CoralHymnMaterials';
import { PessoaAvatar } from '@/components/pessoas/PessoaAvatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import {
  addCoralRehearsalHymn,
  addCoralScaleEntry,
  defineChoirmaster,
  getCoralConfiguration,
  listCoralHymns,
  listCoralMembers,
  listCoralRehearsalHymns,
  listCoralRehearsals,
  listCoralScale,
  notifyCoralRehearsal,
  removeCoralMember,
  removeCoralRehearsalHymn,
  removeCoralScaleEntry,
  saveCoralMember,
  saveCoralRehearsal,
} from '@/services/coral';
import { listarPessoasParaSelecao } from '@/services/pessoas';
import { MUSICAL_INSTRUMENTS } from '@/types/membership';
import type {
  CoralConfiguration,
  CoralHymn,
  CoralMember,
  CoralRehearsal,
  CoralRehearsalHymn,
  CoralScaleEntry,
} from '@/types/coral';
import type { PessoaSelectOption } from '@/types/pessoa';
import { isDatabaseStructurePending } from '@/utils/databaseErrors';

type CoralTab = 'equipe' | 'hinos' | 'ensaios';
type CoralLoadError = 'database-update' | 'generic' | null;
type MemberForm = { pessoaId: string; funcao: string; naipe: string; instrumento: string; observacoes: string };
type RehearsalForm = { tipo: 'ensaio' | 'culto'; hinoIds: string[]; titulo: string; inicio: string; fim: string; local: string; observacoes: string };

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });
const MEMBER_ROLES = ['Coralista', 'Solista', 'Músico', 'Apoio'] as const;
const VOICE_PARTS = ['Soprano', 'Contralto', 'Tenor', 'Baixo', 'Instrumental', 'Outro'] as const;
const SCALE_ROLES = ['Coralista', 'Solista', 'Instrumentista', 'Regente', 'Apoio'] as const;
const emptyMember: MemberForm = { pessoaId: '', funcao: 'Coralista', naipe: '', instrumento: '', observacoes: '' };
const localDateTimeValue = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
};
const emptyRehearsal = (): RehearsalForm => ({ tipo: 'ensaio', hinoIds: [], titulo: 'Ensaio do Coral', inicio: localDateTimeValue(), fim: '', local: '', observacoes: '' });

export function CoralPage() {
  const { congregacaoAtualId } = useCongregation();
  const { usuario } = useCurrentUser();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const canManage = hasPermission('coral.gerenciar');
  const canDefineChoirmaster = usuario?.role === 'secretaria_geral' && usuario.scope === 'global';
  const [tab, setTab] = useState<CoralTab>('equipe');
  const [configuration, setConfiguration] = useState<CoralConfiguration | null>(null);
  const [people, setPeople] = useState<PessoaSelectOption[]>([]);
  const [members, setMembers] = useState<CoralMember[]>([]);
  const [hymns, setHymns] = useState<CoralHymn[]>([]);
  const [rehearsals, setRehearsals] = useState<CoralRehearsal[]>([]);
  const [selectedRehearsal, setSelectedRehearsal] = useState<CoralRehearsal | null>(null);
  const [rehearsalHymns, setRehearsalHymns] = useState<CoralRehearsalHymn[]>([]);
  const [scale, setScale] = useState<CoralScaleEntry[]>([]);
  const [maestroId, setMaestroId] = useState('');
  const [memberForm, setMemberForm] = useState<MemberForm>(emptyMember);
  const [rehearsalForm, setRehearsalForm] = useState<RehearsalForm>(emptyRehearsal);
  const [rehearsalFormOpen, setRehearsalFormOpen] = useState(false);
  const [selectedHymnId, setSelectedHymnId] = useState('');
  const [scalePersonId, setScalePersonId] = useState('');
  const [scaleRole, setScaleRole] = useState('Coralista');
  const [scaleInstrument, setScaleInstrument] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<CoralLoadError>(null);
  const [saving, setSaving] = useState(false);
  const planningRequest = useRef(0);
  useEffect(() => { planningRequest.current += 1; setSelectedRehearsal(null); setRehearsalFormOpen(false); setRehearsalForm(emptyRehearsal()); }, [congregacaoAtualId]);

  const load = useCallback(async () => {
    if (!congregacaoAtualId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const [config, personItems, memberItems, hymnItems, rehearsalItems] = await Promise.all([
        getCoralConfiguration(congregacaoAtualId),
        listarPessoasParaSelecao(congregacaoAtualId),
        listCoralMembers(congregacaoAtualId),
        listCoralHymns(congregacaoAtualId),
        listCoralRehearsals(congregacaoAtualId),
      ]);
      setConfiguration(config);
      setMaestroId(config?.maestro_id ?? '');
      setPeople(personItems);
      setMembers(memberItems);
      setHymns(hymnItems);
      setRehearsals(rehearsalItems);
    } catch (error) {
      const nextError = isDatabaseStructurePending(error) ? 'database-update' : 'generic';
      setLoadError(nextError);
      if (nextError === 'generic') showToast('Não foi possível carregar o módulo Coral.', 'error');
    } finally {
      setLoading(false);
    }
  }, [congregacaoAtualId, showToast]);

  useEffect(() => { void load(); }, [load]);

  const availablePeople = useMemo(() => {
    const memberIds = new Set(members.map((member) => member.pessoa_id));
    return people.filter((person) => !memberIds.has(person.id));
  }, [members, people]);
  const upcoming = useMemo(
    () => rehearsals.filter((item) => item.status === 'agendado' && new Date(item.inicio).getTime() >= Date.now() - 86400000),
    [rehearsals],
  );
  const availableHymns = useMemo(() => {
    const ids = new Set(rehearsalHymns.map((item) => item.hino_id));
    return hymns.filter((item) => !ids.has(item.id));
  }, [hymns, rehearsalHymns]);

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

  const handleAddRehearsal = async (event: FormEvent) => {
    event.preventDefault();
    if (!congregacaoAtualId || !rehearsalForm.inicio || !rehearsalForm.hinoIds.length) return;
    if (rehearsalForm.fim && new Date(rehearsalForm.fim) <= new Date(rehearsalForm.inicio)) { showToast('O fim deve ser depois do início.', 'error'); return; }
    setSaving(true);
    try {
      const created = await saveCoralRehearsal({
        tipo: rehearsalForm.tipo,
        congregacao_id: congregacaoAtualId,
        titulo: rehearsalForm.titulo.trim() || 'Ensaio do Coral',
        inicio: new Date(rehearsalForm.inicio).toISOString(),
        fim: rehearsalForm.fim ? new Date(rehearsalForm.fim).toISOString() : null,
        local: rehearsalForm.local.trim() || null,
        observacoes: rehearsalForm.observacoes.trim() || null,
        status: 'agendado',
      }, rehearsalForm.hinoIds);
      setRehearsalForm(emptyRehearsal());
      setRehearsalFormOpen(false);
      await load();
      await openRehearsal(created);
      showToast('Programação salva. Confira os hinos e envie o comunicado aos integrantes.', 'success');
    } catch { showToast('Não foi possível salvar a programação.', 'error'); }
    finally { setSaving(false); }
  };

  const openRehearsal = async (rehearsal: CoralRehearsal) => {
    const request = ++planningRequest.current;
    setSelectedRehearsal(rehearsal);
    setRehearsalHymns([]);
    setScale([]);
    try {
      const [hymnItems, scaleItems] = await Promise.all([
        listCoralRehearsalHymns(rehearsal.id),
        listCoralScale(rehearsal.id),
      ]);
      if (request !== planningRequest.current) return;
      setRehearsalHymns(hymnItems);
      setScale(scaleItems);
    } catch { showToast('Não foi possível abrir o planejamento do ensaio.', 'error'); }
  };

  const handleAddRehearsalHymn = async () => {
    if (!selectedRehearsal || !selectedHymnId) return;
    setSaving(true);
    try {
      await addCoralRehearsalHymn(selectedRehearsal.id, selectedHymnId, rehearsalHymns.length);
      setRehearsalHymns(await listCoralRehearsalHymns(selectedRehearsal.id));
      setSelectedHymnId('');
      showToast('Hino vinculado ao ensaio.', 'success');
    } catch { showToast('Não foi possível vincular o hino.', 'error'); }
    finally { setSaving(false); }
  };

  const handleAddScale = async () => {
    if (!selectedRehearsal || !scalePersonId || !scaleRole) return;
    setSaving(true);
    try {
      await addCoralScaleEntry({
        ensaio_id: selectedRehearsal.id,
        pessoa_id: scalePersonId,
        funcao: scaleRole,
        instrumento: scaleRole === 'Instrumentista' ? scaleInstrument || null : null,
      });
      setScale(await listCoralScale(selectedRehearsal.id));
      setScalePersonId('');
      setScaleInstrument('');
      showToast('Pessoa adicionada à escala.', 'success');
    } catch { showToast('Não foi possível adicionar à escala.', 'error'); }
    finally { setSaving(false); }
  };

  const handleNotify = async () => {
    if (!selectedRehearsal) return;
    if (!rehearsalHymns.length) { showToast('Selecione ao menos um hino antes de enviar.', 'error'); return; }
    setSaving(true);
    try {
      const count = await notifyCoralRehearsal(selectedRehearsal.id);
      setSelectedRehearsal({ ...selectedRehearsal, comunicado_enviado_em: new Date().toISOString() });
      showToast(
        count > 0 ? `Comunicado enviado para ${count} integrante${count === 1 ? '' : 's'} do Coral.` : 'Nenhum integrante com Portal do Membro ativo para receber o comunicado.',
        'success',
      );
    } catch { showToast('Não foi possível enviar o comunicado.', 'error'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="container-page px-4 py-8 sm:px-6 sm:py-10 lg:px-8"><div className="flex min-h-80 items-center justify-center gap-3 text-sm font-semibold text-surface-600"><Loader2 className="animate-spin text-primary-600" />Carregando Coral...</div></div>;

  return (
    <div className="container-page px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <SectionHeading
        eyebrow="Ministério de música"
        title="Coral"
        description="Equipe, hinos, partituras, ensaios, escalas e comunicados em uma área independente do Louvor."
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
            <div className="min-w-0"><p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary-600">Maestro responsável</p><h2 className="mt-1 truncate text-xl font-extrabold text-surface-950">{configuration?.maestro?.nome_completo || 'Ainda não definido'}</h2><p className="mt-1 text-sm text-surface-600">O maestro recebe acesso somente à área administrativa do Coral.</p></div>
          </div>
          {canDefineChoirmaster && <div className="grid gap-3 sm:grid-cols-[minmax(260px,1fr)_auto] sm:items-end"><Select label="Selecionar pessoa cadastrada" value={maestroId} onChange={(event) => setMaestroId(event.target.value)}><option value="">Selecione o maestro</option>{people.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select><Button onClick={() => void handleDefineChoirmaster()} loading={saving} disabled={!maestroId}>Definir maestro</Button></div>}
        </div>
      </Card>

      <div className="mt-6 grid grid-cols-3 gap-1 rounded-xl bg-surface-100 p-1">
        <Tab active={tab === 'equipe'} onClick={() => setTab('equipe')} icon={<Users size={17} />}>Equipe</Tab>
        <Tab active={tab === 'hinos'} onClick={() => setTab('hinos')} icon={<FileMusic size={17} />}>Hinos</Tab>
        <Tab active={tab === 'ensaios'} onClick={() => setTab('ensaios')} icon={<CalendarPlus size={17} />}>Ensaios e cultos</Tab>
      </div>

      <PageTransition transitionKey={tab}>
      {tab === 'equipe' && <TeamSection members={members} availablePeople={availablePeople} form={memberForm} setForm={setMemberForm} canManage={canManage} saving={saving} onSubmit={handleAddMember} onRemove={async (id) => { await removeCoralMember(id); await load(); showToast('Integrante removido do Coral.', 'success'); }} />}
      {tab === 'hinos' && congregacaoAtualId && <CoralHymnsSection key={congregacaoAtualId} hymns={hymns} congregation={congregacaoAtualId} canManage={canManage} onSaved={load} />}
      {tab === 'ensaios' && selectedRehearsal && <RehearsalAttendance module="coral" rehearsalId={selectedRehearsal.id} canEdit={canManage} revision={scale} />}
      {tab === 'ensaios' && <RehearsalsSection hymns={hymns} upcoming={upcoming} selected={selectedRehearsal} rehearsalHymns={rehearsalHymns} scale={scale} members={members} availableHymns={availableHymns} formOpen={rehearsalFormOpen} setFormOpen={setRehearsalFormOpen} form={rehearsalForm} setForm={setRehearsalForm} selectedHymnId={selectedHymnId} setSelectedHymnId={setSelectedHymnId} scalePersonId={scalePersonId} setScalePersonId={setScalePersonId} scaleRole={scaleRole} setScaleRole={setScaleRole} scaleInstrument={scaleInstrument} setScaleInstrument={setScaleInstrument} canManage={canManage} saving={saving} onSubmit={handleAddRehearsal} onOpen={openRehearsal} onAddHymn={handleAddRehearsalHymn} onAddScale={handleAddScale} onNotify={handleNotify} onRemoveHymn={async (id) => { if (!selectedRehearsal) return; await removeCoralRehearsalHymn(id); setRehearsalHymns(await listCoralRehearsalHymns(selectedRehearsal.id)); }} onRemoveScale={async (id) => { if (!selectedRehearsal) return; await removeCoralScaleEntry(id); setScale(await listCoralScale(selectedRehearsal.id)); }} />}
      </PageTransition>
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
  return <section className="mt-6"><div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label="Funções do Coral">{roles.map((role) => <button key={role} type="button" aria-pressed={selectedRole === role} onClick={() => setSelectedRole(role)} className={`rounded-2xl border p-5 text-left transition ${selectedRole === role ? 'border-primary-600 bg-primary-50 text-primary-800 ring-1 ring-primary-600' : 'border-surface-200 bg-white text-surface-700 hover:bg-surface-50'}`}><span className="block text-lg font-bold">{({Coralista:'Coralistas',Solista:'Solistas','Músico':'Músicos',Apoio:'Apoio'} as Record<string,string>)[role] || role}</span><span className="mt-1 block text-sm">{members.filter((member) => member.funcao === role).length} integrante(s)</span></button>)}</div>{canManage && <Card className="p-5 sm:p-6"><h2 className="text-lg font-extrabold text-surface-950">Adicionar pessoa cadastrada</h2><p className="mt-1 text-sm text-surface-600">O vínculo vale somente para o Coral e não altera a equipe do Louvor.</p><form onSubmit={(event) => void onSubmit(event)} className="mt-5 grid gap-4 lg:grid-cols-2"><Select label="Pessoa" value={form.pessoaId} onChange={(event) => setForm((current) => ({ ...current, pessoaId: event.target.value }))}><option value="">Selecione uma pessoa</option>{availablePeople.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select><Select label="Função" value={form.funcao} onChange={(event) => setForm((current) => ({ ...current, funcao: event.target.value, instrumento: event.target.value === 'Músico' ? current.instrumento : '' }))}>{MEMBER_ROLES.map((role) => <option key={role}>{role}</option>)}</Select><Select label="Naipe" value={form.naipe} onChange={(event) => setForm((current) => ({ ...current, naipe: event.target.value }))}><option value="">Não informado</option>{VOICE_PARTS.map((part) => <option key={part}>{part}</option>)}</Select>{form.funcao === 'Músico' ? <Select label="Instrumento" value={form.instrumento} onChange={(event) => setForm((current) => ({ ...current, instrumento: event.target.value }))}><option value="">Selecione</option>{MUSICAL_INSTRUMENTS.map((instrument) => <option key={instrument}>{instrument}</option>)}</Select> : <Input label="Observações" value={form.observacoes} onChange={(event) => setForm((current) => ({ ...current, observacoes: event.target.value }))} />}<div className="lg:col-span-2 flex justify-end"><Button type="submit" loading={saving} disabled={!form.pessoaId}><UserPlus size={16} />Adicionar ao Coral</Button></div></form></Card>}{selectedMembers.length === 0 ? <div className="mt-6"><EmptyState icon={Users} title="Nenhum integrante nesta função" description="Adicione pessoas já cadastradas para formar a equipe do Coral." /></div> : <div className="mt-6 space-y-6">{parts.filter((part) => selectedMembers.some((member) => (member.naipe || 'Não informado') === part)).map((part) => <section key={part}><h3 className="mb-3 text-lg font-bold text-surface-900">{part}</h3><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{selectedMembers.filter((member) => (member.naipe || 'Não informado') === part).map((member) => <Card key={member.id} className="p-5"><div className="flex items-start gap-3"><PessoaAvatar nome={member.pessoa?.nome_completo || 'Pessoa'} fotoUrl={member.pessoa?.foto_url ?? null} className="h-12 w-12" /><div className="min-w-0 flex-1"><p className="truncate font-extrabold text-surface-950">{member.pessoa?.nome_completo || 'Pessoa indisponível'}</p><p className="mt-1 text-sm font-semibold text-primary-700">{member.funcao}{member.naipe ? ` · ${member.naipe}` : ''}</p><p className="mt-1 text-xs text-surface-500">{member.instrumento || member.observacoes || 'Sem observações'}</p></div>{canManage && <button type="button" onClick={() => void onRemove(member.id)} className="rounded-lg p-2 text-surface-400 hover:bg-error-50 hover:text-error-700" aria-label="Remover integrante"><Trash2 size={16} /></button>}</div></Card>)}</div></section>)}</div>}</section>;
}

interface RehearsalsSectionProps {
  hymns: CoralHymn[];
  upcoming: CoralRehearsal[]; selected: CoralRehearsal | null; rehearsalHymns: CoralRehearsalHymn[]; scale: CoralScaleEntry[]; members: CoralMember[]; availableHymns: CoralHymn[];
  formOpen: boolean; setFormOpen: (open: boolean) => void; form: RehearsalForm; setForm: React.Dispatch<React.SetStateAction<RehearsalForm>>;
  selectedHymnId: string; setSelectedHymnId: (value: string) => void; scalePersonId: string; setScalePersonId: (value: string) => void; scaleRole: string; setScaleRole: (value: string) => void; scaleInstrument: string; setScaleInstrument: (value: string) => void;
  canManage: boolean; saving: boolean; onSubmit: (event: FormEvent) => Promise<void>; onOpen: (item: CoralRehearsal) => Promise<void>; onAddHymn: () => Promise<void>; onAddScale: () => Promise<void>; onNotify: () => Promise<void>; onRemoveHymn: (id: string) => Promise<void>; onRemoveScale: (id: string) => Promise<void>;
}

function RehearsalsSection(props: RehearsalsSectionProps) {
  const { hymns, upcoming, selected, rehearsalHymns, scale, members, availableHymns, formOpen, setFormOpen, form, setForm, selectedHymnId, setSelectedHymnId, scalePersonId, setScalePersonId, scaleRole, setScaleRole, scaleInstrument, setScaleInstrument, canManage, saving, onSubmit, onOpen, onAddHymn, onAddScale, onNotify, onRemoveHymn, onRemoveScale } = props;
  return <section className="mt-6">{canManage && <div className="mb-5 flex justify-end"><Button onClick={() => setFormOpen(!formOpen)}><CalendarPlus size={16} />Agendar ensaio ou culto</Button></div>}{formOpen && <Card className="mb-6 border-primary-200 p-5 sm:p-6"><form onSubmit={(event) => void onSubmit(event)}><h2 className="text-lg font-extrabold text-surface-950">Programação do Coral</h2><div className="mt-5 grid gap-4 md:grid-cols-2"><Select label="Tipo de programação" value={form.tipo} onChange={event => setForm(current => ({ ...current, tipo: event.target.value as 'ensaio' | 'culto', titulo: event.target.value === 'culto' ? 'Coral no culto' : 'Ensaio do Coral' }))}><option value="ensaio">Ensaio</option><option value="culto">Hino no culto</option></Select><Input id="evento-titulo" label="Título" value={form.titulo} onChange={(event) => setForm((current) => ({ ...current, titulo: event.target.value }))} /><Input id="evento-local" label="Local" value={form.local} onChange={(event) => setForm((current) => ({ ...current, local: event.target.value }))} /><Input id="evento-inicio" label="Início *" type="datetime-local" value={form.inicio} onChange={(event) => setForm((current) => ({ ...current, inicio: event.target.value }))} /><Input id="evento-fim" label="Fim" type="datetime-local" value={form.fim} onChange={(event) => setForm((current) => ({ ...current, fim: event.target.value }))} /><div className="md:col-span-2"><Textarea id="evento-recado" label="Recado aos integrantes" value={form.observacoes} onChange={(event) => setForm((current) => ({ ...current, observacoes: event.target.value }))} /></div><fieldset className="md:col-span-2"><legend className="text-sm font-bold">{form.tipo === 'culto' ? 'Hinos que serão cantados *' : 'Hinos que serão ensaiados *'}</legend><div className="mt-3 grid max-h-64 gap-2 overflow-y-auto rounded-xl border border-surface-200 p-3">{hymns.length ? hymns.map(hymn => <label key={hymn.id} className="flex items-center gap-3 rounded-lg p-2 text-sm hover:bg-primary-50"><input type="checkbox" checked={form.hinoIds.includes(hymn.id)} onChange={event => setForm(current => ({ ...current, hinoIds: event.target.checked ? [...current.hinoIds, hymn.id] : current.hinoIds.filter(id => id !== hymn.id) }))} />{hymn.titulo}</label>) : <p className="text-sm text-surface-500">Cadastre um hino na aba Hinos primeiro.</p>}</div><p className="mt-2 text-xs text-surface-500">A partitura e o áudio do naipe acompanham cada hino no portal.</p></fieldset></div><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button><Button type="submit" loading={saving} disabled={!form.hinoIds.length || !form.inicio}>Salvar programação</Button></div></form></Card>}<div className="grid gap-6 xl:grid-cols-[0.78fr_1.22fr]"><div>{upcoming.length === 0 ? <EmptyState icon={CalendarPlus} title="Nenhum ensaio ou culto agendado" description="Escolha a data, os hinos e o recado para o Coral." /> : <div className="space-y-3">{upcoming.map((item) => <Card key={item.id} className={`p-5 ${selected?.id === item.id ? 'border-primary-300 ring-2 ring-primary-100' : ''}`}><div className="flex items-start justify-between gap-3"><div><h3 className="font-extrabold text-surface-950">{item.titulo}</h3><p className="mt-1 text-sm text-surface-600">{dateTime.format(new Date(item.inicio))}</p><p className="mt-1 text-xs text-surface-500">{item.local || 'Local não informado'}</p></div><Badge tone="primary">{item.tipo === 'culto' ? 'Culto' : 'Ensaio'}</Badge></div><Button className="mt-4" size="sm" variant="outline" onClick={() => void onOpen(item)}>Abrir planejamento</Button></Card>)}</div>}</div><Card className="p-5 sm:p-6">{!selected ? <div className="flex min-h-80 flex-col items-center justify-center text-center"><Music2 size={32} className="text-surface-300" /><h3 className="mt-4 font-extrabold text-surface-950">Selecione um ensaio ou culto</h3><p className="mt-2 text-sm text-surface-500">Hinos, partituras, escala e comunicado aparecerão aqui.</p></div> : <><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><h2 className="text-lg font-extrabold text-surface-950">{selected.titulo}</h2><p className="mt-1 text-sm text-surface-600">{dateTime.format(new Date(selected.inicio))} · {selected.local || 'Local a confirmar'}</p></div>{canManage && <Button size="sm" onClick={() => void onNotify()} loading={saving} disabled={!rehearsalHymns.length}><BellRing size={15} />{selected.comunicado_enviado_em ? 'Reenviar comunicado' : 'Enviar comunicado'}</Button>}</div>{selected.observacoes && <p className="mt-4 whitespace-pre-line rounded-xl bg-primary-50 p-4 text-sm leading-6 text-surface-700">{selected.observacoes}</p>}<div className="mt-6 border-t border-surface-100 pt-5"><h3 className="text-sm font-extrabold text-surface-900">Hinos e partituras</h3>{canManage && <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"><Select label="Repertório" value={selectedHymnId} onChange={(event) => setSelectedHymnId(event.target.value)}><option value="">Selecione um hino</option>{availableHymns.map((hymn) => <option key={hymn.id} value={hymn.id}>{hymn.titulo}</option>)}</Select><Button onClick={() => void onAddHymn()} disabled={!selectedHymnId} loading={saving}><Plus size={16} />Vincular</Button></div>}<div className="mt-4 divide-y divide-surface-100">{rehearsalHymns.length === 0 ? <p className="py-4 text-sm text-surface-500">Nenhum hino vinculado.</p> : rehearsalHymns.map((item, index) => <div key={item.id} className="flex items-center gap-3 py-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-100 text-xs font-extrabold text-primary-700">{index + 1}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-surface-900">{item.hino?.titulo || 'Hino indisponível'}</p>{item.hino && <CoralHymnMaterials hymn={item.hino} manager />}</div>{canManage && <button type="button" onClick={() => void onRemoveHymn(item.id)} className="rounded-lg p-2 text-surface-400 hover:bg-error-50 hover:text-error-700" aria-label="Remover hino"><Trash2 size={16} /></button>}</div>)}</div></div><div className="mt-6 border-t border-surface-100 pt-5"><h3 className="text-sm font-extrabold text-surface-900">Quem vai cantar ou tocar</h3>{canManage && <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_150px_1fr_auto] lg:items-end"><Select label="Integrante" value={scalePersonId} onChange={(event) => setScalePersonId(event.target.value)}><option value="">Selecione</option>{members.map((member) => <option key={member.pessoa_id} value={member.pessoa_id}>{member.pessoa?.nome_completo || 'Pessoa indisponível'}</option>)}</Select><Select label="Função" value={scaleRole} onChange={(event) => setScaleRole(event.target.value)}>{SCALE_ROLES.map((role) => <option key={role}>{role}</option>)}</Select>{scaleRole === 'Instrumentista' ? <Select label="Instrumento" value={scaleInstrument} onChange={(event) => setScaleInstrument(event.target.value)}><option value="">Selecione</option>{MUSICAL_INSTRUMENTS.map((instrument) => <option key={instrument}>{instrument}</option>)}</Select> : <Input label="Instrumento" value="Não se aplica" disabled />}<Button onClick={() => void onAddScale()} disabled={!scalePersonId} loading={saving}><UserPlus size={16} />Adicionar</Button></div>}<div className="mt-4 divide-y divide-surface-100">{scale.length === 0 ? <p className="py-4 text-sm text-surface-500">A escala ainda não foi definida.</p> : scale.map((entry) => <div key={entry.id} className="flex items-center gap-3 py-3"><PessoaAvatar nome={entry.pessoa?.nome_completo || 'Pessoa'} fotoUrl={entry.pessoa?.foto_url ?? null} className="h-9 w-9" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-surface-900">{entry.pessoa?.nome_completo || 'Pessoa indisponível'}</p><p className="text-xs text-surface-500">{entry.funcao}{entry.instrumento ? ` · ${entry.instrumento}` : ''}</p></div>{canManage && <button type="button" onClick={() => void onRemoveScale(entry.id)} className="rounded-lg p-2 text-surface-400 hover:bg-error-50 hover:text-error-700" aria-label="Remover da escala"><Trash2 size={16} /></button>}</div>)}</div></div></>}</Card></div></section>;
}


function Tab({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`relative isolate flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-2 py-3 text-xs font-bold transition-colors duration-200 sm:flex-row sm:gap-2 sm:text-sm ${active ? 'text-primary-700' : 'text-surface-500 hover:text-surface-900'}`}>{active && <ActivePill id="coral-aba" className="rounded-lg bg-white shadow-card" />}{icon}{children}</button>;
}
