import { PageTransition } from '@/components/common/PageTransition';
import { ActivePill } from '@/components/ui/ActivePill';
import { RehearsalAttendance } from '@/components/diaconato/RehearsalAttendance';
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { CalendarPlus, ChevronDown, ExternalLink, FileText, Guitar, Headphones, ListMusic, Loader2, Music2, Plus, Trash2, UserPlus, UserRoundCheck, Users } from 'lucide-react';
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
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/useToast';
import {
  addPraiseRehearsalSong, addPraiseScaleEntry, archivePraiseSong,
  listPraiseRehearsals, listPraiseRehearsalSongs, listPraiseScale, listPraiseSongs, listPraiseTeam,
  removePraiseRehearsalSong, removePraiseScaleEntry, removePraiseTeamMember,
  schedulePraiseRehearsal, savePraiseSong, savePraiseTeamMember,
} from '@/services/louvor';
import { listarPessoasParaSelecao } from '@/services/pessoas';
import type { PraiseRehearsal, PraiseRehearsalSong, PraiseScaleEntry, PraiseSong, PraiseTeamMember } from '@/types/louvor';
import type { PessoaSelectOption } from '@/types/pessoa';

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' });
const nowLocal = () => new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16);
const PRAISE_ROLES = ['Líder', 'Músico', 'Vocalista', 'Técnica de som', 'Apoio'] as const;
type PraiseTab = 'repertorio' | 'ensaios' | 'equipe';
type SongForm = { titulo: string; artista: string; tom: string; letra: string; cifra: string; letra_url: string; audio_url: string; video_url: string; observacoes: string };
type RehearsalForm = { inicio: string; fim: string; observacoes: string; people: string[]; songs: string[] };

const emptySong: SongForm = { titulo: '', artista: '', tom: '', letra: '', cifra: '', letra_url: '', audio_url: '', video_url: '', observacoes: '' };
const emptyRehearsal = (): RehearsalForm => ({ inicio: nowLocal(), fim: '', observacoes: '', people: [], songs: [] });

export function PraisePage() {
  const { congregacaoAtualId } = useCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const canManage = hasPermission('louvor.gerenciar');
  const [tab, setTab] = useState<PraiseTab>('repertorio');
  const [songs, setSongs] = useState<PraiseSong[]>([]);
  const [rehearsals, setRehearsals] = useState<PraiseRehearsal[]>([]);
  const [people, setPeople] = useState<PessoaSelectOption[]>([]);
  const [team, setTeam] = useState<PraiseTeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [songFormOpen, setSongFormOpen] = useState(false);
  const [rehearsalFormOpen, setRehearsalFormOpen] = useState(false);
  const [expandedSong, setExpandedSong] = useState<string | null>(null);
  const [selectedRehearsal, setSelectedRehearsal] = useState<PraiseRehearsal | null>(null);
  const [scale, setScale] = useState<PraiseScaleEntry[]>([]);
  const [rehearsalSongs, setRehearsalSongs] = useState<PraiseRehearsalSong[]>([]);
  const [personId, setPersonId] = useState('');
  const [role, setRole] = useState('Vocalista');
  const [rehearsalSongId, setRehearsalSongId] = useState('');
  const [teamPersonId, setTeamPersonId] = useState('');
  const [teamRole, setTeamRole] = useState('Músico');
  const [teamInstrument, setTeamInstrument] = useState('');
  const [songForm, setSongForm] = useState<SongForm>(emptySong);
  const [rehearsalForm, setRehearsalForm] = useState<RehearsalForm>(emptyRehearsal);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [songItems, rehearsalItems, personItems, teamItems] = await Promise.all([
        listPraiseSongs(congregacaoAtualId ?? undefined),
        listPraiseRehearsals(congregacaoAtualId ?? undefined),
        listarPessoasParaSelecao(congregacaoAtualId ?? undefined),
        listPraiseTeam(congregacaoAtualId ?? undefined),
      ]);
      setSongs(songItems); setRehearsals(rehearsalItems); setPeople(personItems); setTeam(teamItems);
    } catch {
      showToast('Não foi possível carregar o módulo de Louvor.', 'error');
    } finally { setLoading(false); }
  }, [congregacaoAtualId, showToast]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => { setRehearsalForm(emptyRehearsal()); setRehearsalFormOpen(false); setSelectedRehearsal(null); setScale([]); setRehearsalSongs([]); }, [congregacaoAtualId]);

  const upcoming = useMemo(() => rehearsals.filter((item) => item.status === 'agendado' && new Date(item.inicio).getTime() >= Date.now() - 86400000), [rehearsals]);
  const teamPersonIds = useMemo(() => new Set(team.map((member) => member.pessoa_id)), [team]);
  const availablePeople = useMemo(() => people.filter((person) => !teamPersonIds.has(person.id)), [people, teamPersonIds]);
  const availableSongs = useMemo(() => {
    const selected = new Set(rehearsalSongs.map((item) => item.repertorio_id));
    return songs.filter((song) => !selected.has(song.id));
  }, [rehearsalSongs, songs]);

  const submitSong = async (event: FormEvent) => {
    event.preventDefault();
    if (!congregacaoAtualId || !songForm.titulo.trim()) return;
    setSaving(true);
    try {
      await savePraiseSong({
        congregacao_id: congregacaoAtualId, titulo: songForm.titulo.trim(), artista: songForm.artista.trim() || null,
        tom: songForm.tom.trim() || null, letra: songForm.letra.trim() || null, cifra: songForm.cifra.trim() || null,
        letra_url: songForm.letra_url.trim() || null, audio_url: songForm.audio_url.trim() || null,
        video_url: songForm.video_url.trim() || null, observacoes: songForm.observacoes.trim() || null, ativo: true,
      });
      setSongForm(emptySong); setSongFormOpen(false); await load();
      showToast('Música adicionada ao repertório.', 'success');
    } catch { showToast('Não foi possível salvar a música. Confira os links informados.', 'error'); }
    finally { setSaving(false); }
  };

  const submitRehearsal = async (event: FormEvent) => {
    event.preventDefault();
    if (!canManage || saving || !congregacaoAtualId || !rehearsalForm.inicio) return;
    if (!rehearsalForm.people.length || !rehearsalForm.songs.length) { showToast('Escolha ao menos um integrante e uma música para o ensaio.', 'error'); return; }
    if (rehearsalForm.fim && new Date(rehearsalForm.fim) <= new Date(rehearsalForm.inicio)) { showToast('O término deve ser depois do início.', 'error'); return; }
    setSaving(true);
    try {
      await schedulePraiseRehearsal({
        congregacaoId: congregacaoAtualId,
        inicio: new Date(rehearsalForm.inicio).toISOString(), fim: rehearsalForm.fim ? new Date(rehearsalForm.fim).toISOString() : null,
        observacoes: rehearsalForm.observacoes.trim() || null,
        pessoas: rehearsalForm.people, musicas: rehearsalForm.songs,
      });
      setRehearsalForm(emptyRehearsal()); setRehearsalFormOpen(false); await load();
      showToast('Ensaio agendado.', 'success');
    } catch { showToast('Não foi possível agendar o ensaio.', 'error'); }
    finally { setSaving(false); }
  };

  const openRehearsal = async (rehearsal: PraiseRehearsal) => {
    setSelectedRehearsal(rehearsal); setScale([]); setRehearsalSongs([]);
    try {
      const [scaleItems, songItems] = await Promise.all([listPraiseScale(rehearsal.id), listPraiseRehearsalSongs(rehearsal.id)]);
      setScale(scaleItems); setRehearsalSongs(songItems);
    } catch { showToast('Não foi possível carregar os detalhes do ensaio.', 'error'); }
  };

  const addScale = async () => {
    if (!selectedRehearsal || !personId || !role.trim()) return;
    setSaving(true);
    try {
      await addPraiseScaleEntry(selectedRehearsal.id, personId, role);
      setScale(await listPraiseScale(selectedRehearsal.id)); setPersonId('');
      showToast('Integrante adicionado à escala.', 'success');
    } catch { showToast('Esse integrante e função já podem estar na escala.', 'error'); }
    finally { setSaving(false); }
  };

  const addSongToRehearsal = async () => {
    if (!selectedRehearsal || !rehearsalSongId) return;
    setSaving(true);
    try {
      await addPraiseRehearsalSong(selectedRehearsal.id, rehearsalSongId, rehearsalSongs.length);
      setRehearsalSongs(await listPraiseRehearsalSongs(selectedRehearsal.id)); setRehearsalSongId('');
      showToast('Música vinculada ao ensaio.', 'success');
    } catch { showToast('Essa música já pode estar vinculada ao ensaio.', 'error'); }
    finally { setSaving(false); }
  };

  const addTeamMember = async () => {
    if (!congregacaoAtualId || !teamPersonId || !teamRole) return;
    setSaving(true);
    try {
      await savePraiseTeamMember({ congregacao_id: congregacaoAtualId, pessoa_id: teamPersonId, funcao: teamRole, instrumento: teamInstrument.trim() || null });
      setTeamPersonId(''); setTeamInstrument(''); setTeam(await listPraiseTeam(congregacaoAtualId));
      showToast('Pessoa incluída na equipe do Louvor.', 'success');
    } catch { showToast('Não foi possível incluir essa pessoa na equipe.', 'error'); }
    finally { setSaving(false); }
  };

  const headerAction = canManage && tab !== 'equipe' ? <Button onClick={() => tab === 'repertorio' ? setSongFormOpen(true) : setRehearsalFormOpen(true)}><Plus size={17} />{tab === 'repertorio' ? 'Adicionar música' : 'Agendar ensaio'}</Button> : undefined;

  return <div className="container-page min-w-0 pt-8 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:py-10">
    <SectionHeading eyebrow="Ministério" title="Louvor" description="Gerencie a equipe, o repertório, os ensaios e o conteúdo que cada integrante recebe no Portal do Membro." action={headerAction} />
    <nav aria-label="Áreas do Louvor" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-surface-200 bg-white px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-lg sm:static sm:mt-7 sm:rounded-xl sm:border sm:bg-surface-50 sm:p-1 sm:shadow-none">
      <Tab active={tab === 'repertorio'} onClick={() => setTab('repertorio')} icon={<ListMusic size={17} />}>Repertório</Tab>
      <Tab active={tab === 'ensaios'} onClick={() => setTab('ensaios')} icon={<CalendarPlus size={17} />}>Ensaios</Tab>
      <Tab active={tab === 'equipe'} onClick={() => setTab('equipe')} icon={<UserRoundCheck size={17} />}>Equipe</Tab>
    </nav>
    <PageTransition transitionKey={tab}>
    {loading ? <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary-600" /></div> : tab === 'repertorio' ? (
      <RepertoireSection songs={songs} formOpen={songFormOpen} form={songForm} setForm={setSongForm} saving={saving} canManage={canManage} expandedSong={expandedSong} setExpandedSong={setExpandedSong} onSubmit={submitSong} onCancel={() => setSongFormOpen(false)} onArchive={async (id) => { await archivePraiseSong(id); await load(); }} />
    ) : tab === 'ensaios' ? (
      <RehearsalSection allSongs={songs} upcoming={upcoming} team={team} songs={availableSongs} selected={selectedRehearsal} scale={scale} rehearsalSongs={rehearsalSongs} personId={personId} setPersonId={setPersonId} role={role} setRole={setRole} songId={rehearsalSongId} setSongId={setRehearsalSongId} formOpen={rehearsalFormOpen} form={rehearsalForm} setForm={setRehearsalForm} saving={saving} canManage={canManage} onSubmit={submitRehearsal} onCancel={() => setRehearsalFormOpen(false)} onOpen={openRehearsal} onAddScale={addScale} onAddSong={addSongToRehearsal} onRemoveScale={async (id) => { await removePraiseScaleEntry(id); if (selectedRehearsal) await openRehearsal(selectedRehearsal); }} onRemoveSong={async (id) => { await removePraiseRehearsalSong(id); if (selectedRehearsal) setRehearsalSongs(await listPraiseRehearsalSongs(selectedRehearsal.id)); }} />
    ) : (
      <TeamSection team={team} availablePeople={availablePeople} personId={teamPersonId} setPersonId={setTeamPersonId} role={teamRole} setRole={setTeamRole} instrument={teamInstrument} setInstrument={setTeamInstrument} saving={saving} canManage={canManage} onAdd={addTeamMember} onRemove={async (id) => { await removePraiseTeamMember(id); setTeam(await listPraiseTeam(congregacaoAtualId ?? undefined)); }} />
    )}
    {tab === 'ensaios' && selectedRehearsal && <RehearsalAttendance module="louvor" rehearsalId={selectedRehearsal.id} canEdit={canManage} revision={scale} />}
    </PageTransition>
  </div>;
}

interface RepertoireProps {
  songs: PraiseSong[]; formOpen: boolean; form: SongForm; setForm: React.Dispatch<React.SetStateAction<SongForm>>;
  saving: boolean; canManage: boolean; expandedSong: string | null; setExpandedSong: (id: string | null) => void;
  onSubmit: (event: FormEvent) => Promise<void>; onCancel: () => void; onArchive: (id: string) => Promise<void>;
}

function RepertoireSection({ songs, formOpen, form, setForm, saving, canManage, expandedSong, setExpandedSong, onSubmit, onCancel, onArchive }: RepertoireProps) {
  return <section className="mt-6">
    {formOpen && <Card className="mb-6 border-primary-200 p-5 sm:p-6"><form onSubmit={(event) => void onSubmit(event)}><h2 className="text-lg font-extrabold text-surface-950">Nova música</h2><div className="mt-5 grid gap-4 md:grid-cols-3"><Input label="Título *" value={form.titulo} onChange={(event) => setForm((current) => ({ ...current, titulo: event.target.value }))} /><Input label="Cantor / artista" value={form.artista} onChange={(event) => setForm((current) => ({ ...current, artista: event.target.value }))} /><Input label="Tom" value={form.tom} onChange={(event) => setForm((current) => ({ ...current, tom: event.target.value }))} placeholder="Ex.: G" /><Input label="Link da letra" type="url" value={form.letra_url} onChange={(event) => setForm((current) => ({ ...current, letra_url: event.target.value }))} placeholder="https://..." /><Input label="Link do áudio" type="url" value={form.audio_url} onChange={(event) => setForm((current) => ({ ...current, audio_url: event.target.value }))} placeholder="https://..." /><Input label="Link do clipe / vídeo" type="url" value={form.video_url} onChange={(event) => setForm((current) => ({ ...current, video_url: event.target.value }))} placeholder="https://youtube.com/..." /><div className="md:col-span-3"><Textarea label="Letra (opcional)" rows={7} value={form.letra} onChange={(event) => setForm((current) => ({ ...current, letra: event.target.value }))} /></div><div className="md:col-span-3"><Textarea label="Cifra (opcional)" rows={7} value={form.cifra} onChange={(event) => setForm((current) => ({ ...current, cifra: event.target.value }))} className="font-mono" /></div></div><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={onCancel}>Cancelar</Button><Button type="submit" loading={saving}>Salvar música</Button></div></form></Card>}
    {songs.length === 0 ? <EmptyState icon={Music2} title="Repertório vazio" description="Adicione as músicas usadas pelo grupo de louvor." /> : <div className="space-y-3">{songs.map((song) => <Card key={song.id} className="overflow-hidden"><button type="button" onClick={() => setExpandedSong(expandedSong === song.id ? null : song.id)} className="flex w-full items-center gap-4 p-5 text-left hover:bg-surface-50"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><Guitar size={21} /></span><span className="min-w-0 flex-1"><span className="block truncate font-extrabold text-surface-950">{song.titulo}</span><span className="mt-1 block text-xs text-surface-500">{song.artista || 'Artista não informado'}{song.tom ? ` · Tom ${song.tom}` : ''}</span></span><ChevronDown size={18} className={`text-surface-400 transition ${expandedSong === song.id ? 'rotate-180' : ''}`} /></button>{expandedSong === song.id && <div className="border-t border-surface-100 p-5"><div className="grid gap-5 lg:grid-cols-2">{song.letra && <SongText title="Letra" value={song.letra} />}{song.cifra && <SongText title="Cifra" value={song.cifra} mono />}</div><SongLinks song={song} />{canManage && <Button className="mt-4" size="sm" variant="ghost" onClick={() => void onArchive(song.id)}><Trash2 size={15} />Arquivar</Button>}</div>}</Card>)}</div>}
  </section>;
}

interface RehearsalProps {
  allSongs?: PraiseSong[];
  upcoming: PraiseRehearsal[]; team: PraiseTeamMember[]; songs: PraiseSong[]; selected: PraiseRehearsal | null;
  scale: PraiseScaleEntry[]; rehearsalSongs: PraiseRehearsalSong[]; personId: string; setPersonId: (value: string) => void;
  role: string; setRole: (value: string) => void; songId: string; setSongId: (value: string) => void;
  formOpen: boolean; form: RehearsalForm; setForm: React.Dispatch<React.SetStateAction<RehearsalForm>>;
  saving: boolean; canManage: boolean; onSubmit: (event: FormEvent) => Promise<void>; onCancel: () => void;
  onOpen: (rehearsal: PraiseRehearsal) => Promise<void>; onAddScale: () => Promise<void>; onAddSong: () => Promise<void>;
  onRemoveScale: (id: string) => Promise<void>; onRemoveSong: (id: string) => Promise<void>;
}

function RehearsalSection(props: RehearsalProps) {
  const { upcoming, team, songs, allSongs = [], selected, scale, rehearsalSongs, personId, setPersonId, role, setRole, songId, setSongId, formOpen, form, setForm, saving, canManage, onSubmit, onCancel, onOpen, onAddScale, onAddSong, onRemoveScale, onRemoveSong } = props;
  return <section className="mt-6">
    {formOpen && <Card className="mb-6 border-primary-200 p-5 sm:p-6"><form onSubmit={(event) => void onSubmit(event)}><h2 className="text-lg font-extrabold text-surface-950">Ensaio do Louvor</h2><p className="mt-1 text-sm text-surface-500">Na igreja · escolha a escala e as músicas abaixo.</p><div className="mt-5 grid gap-4 md:grid-cols-2"><Input label="Início *" type="datetime-local" value={form.inicio} onChange={(event) => setForm((current) => ({ ...current, inicio: event.target.value }))} /><Input label="Fim" type="datetime-local" value={form.fim} onChange={(event) => setForm((current) => ({ ...current, fim: event.target.value }))} /><div className="min-w-0"><h3 className="mb-3 font-bold">Integrantes escalados ({form.people.length})</h3><div className="max-h-64 space-y-2 overflow-auto rounded-xl border p-3">{team.length === 0 ? <p className="text-sm text-surface-500">Inclua integrantes na aba Equipe primeiro.</p> : team.map(member => <label key={member.pessoa_id} className="flex items-start gap-3 rounded-lg p-2 hover:bg-surface-50"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-orange-600" checked={form.people.includes(member.pessoa_id)} onChange={e => setForm(current => ({ ...current, people: e.target.checked ? [...current.people, member.pessoa_id] : current.people.filter(id => id !== member.pessoa_id) }))} /><span className="min-w-0 break-words text-sm">{member.pessoa?.nome_completo}<span className="block text-xs text-surface-500">{member.funcao}{member.instrumento ? ` · ${member.instrumento}` : ''}</span></span></label>)}</div></div><div className="min-w-0"><h3 className="mb-3 font-bold">Músicas do ensaio ({form.songs.length})</h3><div className="max-h-64 space-y-2 overflow-auto rounded-xl border p-3">{allSongs.length === 0 ? <p className="text-sm text-surface-500">Cadastre músicas na aba Repertório primeiro.</p> : allSongs.map(song => <label key={song.id} className="flex items-start gap-3 rounded-lg p-2 hover:bg-surface-50"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-orange-600" checked={form.songs.includes(song.id)} onChange={e => setForm(current => ({ ...current, songs: e.target.checked ? [...current.songs, song.id] : current.songs.filter(id => id !== song.id) }))} /><span className="min-w-0 break-words text-sm">{song.titulo}</span></label>)}</div></div><div className="md:col-span-2"><Textarea label="Avisos e observações para a equipe" value={form.observacoes} onChange={(event) => setForm((current) => ({ ...current, observacoes: event.target.value }))} /></div></div><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={onCancel}>Cancelar</Button><Button type="submit" loading={saving}>Agendar ensaio</Button></div></form></Card>}
    <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]"><div>{upcoming.length === 0 ? <EmptyState icon={CalendarPlus} title="Nenhum ensaio agendado" description="Agende o próximo encontro do grupo de louvor." /> : <div className="space-y-3">{upcoming.map((item) => <Card key={item.id} className={`p-5 ${selected?.id === item.id ? 'border-primary-300 ring-2 ring-primary-100' : ''}`}><div className="flex items-start justify-between gap-3"><div><h3 className="font-extrabold text-surface-950">{item.titulo}</h3><p className="mt-1 text-sm text-surface-600">{dateTime.format(new Date(item.inicio))}</p><p className="mt-1 text-xs text-surface-500">{item.local || 'Local não informado'}</p></div><Badge tone="primary">Agendado</Badge></div><Button className="mt-4" size="sm" variant="outline" onClick={() => void onOpen(item)}><Users size={15} />Abrir planejamento</Button></Card>)}</div>}</div><Card className="p-5 sm:p-6">{!selected ? <div className="flex min-h-72 flex-col items-center justify-center text-center"><Users size={30} className="text-surface-300" /><h3 className="mt-4 font-extrabold text-surface-950">Selecione um ensaio</h3><p className="mt-2 text-sm text-surface-500">Escala, músicas e links aparecerão neste espaço.</p></div> : <RehearsalPlanning selected={selected} team={team} songs={songs} scale={scale} rehearsalSongs={rehearsalSongs} personId={personId} setPersonId={setPersonId} role={role} setRole={setRole} songId={songId} setSongId={setSongId} saving={saving} canManage={canManage} onAddScale={onAddScale} onAddSong={onAddSong} onRemoveScale={onRemoveScale} onRemoveSong={onRemoveSong} />}</Card></div>
  </section>;
}

function RehearsalPlanning({ selected, team, songs, scale, rehearsalSongs, personId, setPersonId, role, setRole, songId, setSongId, saving, canManage, onAddScale, onAddSong, onRemoveScale, onRemoveSong }: Omit<RehearsalProps, 'upcoming' | 'formOpen' | 'form' | 'setForm' | 'onSubmit' | 'onCancel' | 'onOpen'> & { selected: PraiseRehearsal }) {
  return <><h2 className="text-lg font-extrabold text-surface-950">Planejamento — {selected.titulo}</h2><p className="mt-2 text-sm leading-6 text-surface-600">O conteúdo abaixo será exibido no Portal do Membro para a equipe cadastrada no Louvor.</p><div className="mt-6 border-t border-surface-100 pt-5"><h3 className="text-sm font-extrabold text-surface-900">Músicas deste ensaio</h3>{canManage && <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end"><Select label="Repertório" value={songId} onChange={(event) => setSongId(event.target.value)}><option value="">Selecione uma música</option>{songs.map((song) => <option key={song.id} value={song.id}>{song.titulo}</option>)}</Select><Button onClick={() => void onAddSong()} loading={saving} disabled={!songId}><Plus size={16} />Vincular</Button></div>}<div className="mt-4 divide-y divide-surface-100">{rehearsalSongs.length === 0 ? <p className="py-5 text-sm text-surface-500">Nenhuma música vinculada.</p> : rehearsalSongs.map((item, index) => <div key={item.id} className="flex items-center gap-3 py-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-100 text-xs font-extrabold text-primary-700">{index + 1}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-surface-900">{item.musica?.titulo || 'Música indisponível'}</p><p className="text-xs text-surface-500">{item.musica?.artista || 'Artista não informado'}</p></div>{canManage && <button type="button" onClick={() => void onRemoveSong(item.id)} className="rounded-lg p-2 text-surface-400 hover:bg-error-50 hover:text-error-700" aria-label="Remover música do ensaio"><Trash2 size={16} /></button>}</div>)}</div></div><div className="mt-6 border-t border-surface-100 pt-5"><h3 className="text-sm font-extrabold text-surface-900">Escala do ensaio</h3>{canManage && <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end"><Select label="Integrante do Louvor" value={personId} onChange={(event) => setPersonId(event.target.value)}><option value="">Selecione</option>{team.map((member) => <option key={member.pessoa_id} value={member.pessoa_id}>{member.pessoa?.nome_completo || 'Pessoa indisponível'}</option>)}</Select><Input label="Função na escala" value={role} onChange={(event) => setRole(event.target.value)} placeholder="Vocal, teclado..." /><Button onClick={() => void onAddScale()} loading={saving} disabled={!personId}><UserPlus size={16} />Adicionar</Button></div>}<div className="mt-4 divide-y divide-surface-100">{scale.length === 0 ? <p className="py-5 text-sm text-surface-500">Ninguém foi escalado ainda.</p> : scale.map((entry) => <div key={entry.id} className="flex items-center gap-3 py-3"><PessoaAvatar nome={entry.pessoa?.nome_completo || 'Pessoa'} fotoUrl={entry.pessoa?.foto_url ?? null} className="h-9 w-9" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-surface-900">{entry.pessoa?.nome_completo || 'Pessoa indisponível'}</p><p className="text-xs text-surface-500">{entry.funcao}</p></div>{canManage && <button type="button" onClick={() => void onRemoveScale(entry.id)} className="rounded-lg p-2 text-surface-400 hover:bg-error-50 hover:text-error-700" aria-label="Remover da escala"><Trash2 size={16} /></button>}</div>)}</div></div></>;
}

interface TeamProps {
  team: PraiseTeamMember[]; availablePeople: PessoaSelectOption[]; personId: string; setPersonId: (value: string) => void;
  role: string; setRole: (value: string) => void; instrument: string; setInstrument: (value: string) => void;
  saving: boolean; canManage: boolean; onAdd: () => Promise<void>; onRemove: (id: string) => Promise<void>;
}

function TeamSection({ team, availablePeople, personId, setPersonId, role, setRole, instrument, setInstrument, saving, canManage, onAdd, onRemove }: TeamProps) {
  return <section className="mt-6"><Card className="p-5 sm:p-6"><div className="flex items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><UserRoundCheck size={21} /></span><div><h2 className="text-lg font-extrabold text-surface-950">Equipe permanente do Louvor</h2><p className="mt-1 text-sm leading-6 text-surface-600">Somente pessoas incluídas aqui recebem ensaios, escalas, letras, áudios e clipes no Portal do Membro. Isso não concede acesso ao painel administrativo.</p></div></div>{canManage && <div className="mt-6 grid gap-3 lg:grid-cols-[1.2fr_180px_1fr_auto] lg:items-end"><Select label="Pessoa cadastrada" value={personId} onChange={(event) => setPersonId(event.target.value)}><option value="">Selecione</option>{availablePeople.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select><Select label="Função no Louvor" value={role} onChange={(event) => setRole(event.target.value)}>{PRAISE_ROLES.map((item) => <option key={item} value={item}>{item}</option>)}</Select><Input label="Instrumento / voz" value={instrument} onChange={(event) => setInstrument(event.target.value)} placeholder="Ex.: Teclado, contralto..." /><Button onClick={() => void onAdd()} loading={saving} disabled={!personId}><UserPlus size={16} />Incluir</Button></div>}</Card>{team.length === 0 ? <div className="mt-6"><EmptyState icon={Users} title="Equipe ainda não cadastrada" description="Inclua os membros que devem receber o conteúdo do Louvor no Portal do Membro." /></div> : <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{team.map((member) => <Card key={member.id} className="p-5"><div className="flex items-start gap-3"><PessoaAvatar nome={member.pessoa?.nome_completo || 'Pessoa'} fotoUrl={member.pessoa?.foto_url ?? null} className="h-12 w-12" /><div className="min-w-0 flex-1"><p className="truncate font-extrabold text-surface-950">{member.pessoa?.nome_completo || 'Pessoa indisponível'}</p><p className="mt-1 text-sm font-semibold text-primary-700">{member.funcao}</p><p className="mt-1 text-xs text-surface-500">{member.instrumento || 'Instrumento/voz não informado'}</p></div>{canManage && <button type="button" onClick={() => void onRemove(member.id)} className="rounded-lg p-2 text-surface-400 hover:bg-error-50 hover:text-error-700" aria-label={`Remover ${member.pessoa?.nome_completo || 'pessoa'} da equipe`}><Trash2 size={16} /></button>}</div></Card>)}</div>}</section>;
}

function Tab({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: ReactNode; children: string }) {
  return <button type="button" onClick={onClick} aria-pressed={active} className={`relative isolate flex min-w-0 flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 rounded-lg px-1 sm:px-4 py-2.5 text-xs sm:text-sm font-bold transition ${active ? 'text-primary-700' : 'text-surface-500 hover:text-surface-900'}`}>{active && <ActivePill id="louvor-aba" className="rounded-lg bg-white shadow-card" />}{icon}{children}</button>;
}
function SongText({ title, value, mono }: { title: string; value: string; mono?: boolean }) {
  return <div><h3 className="text-sm font-extrabold text-surface-900">{title}</h3><pre className={`mt-3 max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-surface-50 p-4 text-sm leading-6 text-surface-700 ${mono ? 'font-mono' : 'font-sans'}`}>{value}</pre></div>;
}
function SongLinks({ song }: { song: PraiseSong }) {
  const links = [
    { url: song.letra_url, label: 'Abrir letra', icon: <FileText size={14} /> },
    { url: song.audio_url, label: 'Ouvir áudio', icon: <Headphones size={14} /> },
    { url: song.video_url, label: 'Abrir clipe', icon: <ExternalLink size={14} /> },
  ];
  return <div className="mt-5 flex flex-wrap gap-2">{links.map((link) => link.url && <a key={link.label} href={link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-primary-50 px-3 py-2 text-sm font-bold text-primary-700">{link.icon}{link.label}</a>)}</div>;
}
