import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ChevronDown, ExternalLink, FileText, Guitar, Headphones, Music2, Plus, Trash2, UserPlus, UserRoundCheck, Users } from 'lucide-react';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import { MinistryTabs } from '@/components/ministry/MinistryTabs';
import { PessoaAvatar } from '@/components/pessoas/PessoaAvatar';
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
import { archivePraiseSong, listPraiseSongs, listPraiseTeam, removePraiseTeamMember, savePraiseSong, savePraiseTeamMember } from '@/services/louvor';
import { listarPessoasParaSelecao } from '@/services/pessoas';
import type { PraiseSong, PraiseTeamMember } from '@/types/louvor';
import type { PessoaSelectOption } from '@/types/pessoa';

const PRAISE_ROLES = ['Líder', 'Músico', 'Vocalista', 'Técnica de som', 'Apoio'] as const;
type SongForm = { titulo: string; artista: string; tom: string; letra: string; cifra: string; letra_url: string; audio_url: string; video_url: string; observacoes: string };
const emptySong: SongForm = { titulo: '', artista: '', tom: '', letra: '', cifra: '', letra_url: '', audio_url: '', video_url: '', observacoes: '' };

export function PraisePage() {
  const { congregacaoAtualId } = useCongregation();
  const { hasPermission } = usePermissions();
  const { showToast } = useToast();
  const canManage = hasPermission('louvor.gerenciar');
  const [songs, setSongs] = useState<PraiseSong[]>([]);
  const [people, setPeople] = useState<PessoaSelectOption[]>([]);
  const [team, setTeam] = useState<PraiseTeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [songFormOpen, setSongFormOpen] = useState(false);
  const [songForm, setSongForm] = useState<SongForm>(emptySong);
  const [expandedSong, setExpandedSong] = useState<string | null>(null);
  const [teamPersonId, setTeamPersonId] = useState('');
  const [teamRole, setTeamRole] = useState('Músico');
  const [teamInstrument, setTeamInstrument] = useState('');

  const load = useCallback(async () => {
    try {
      const [songItems, personItems, teamItems] = await Promise.all([
        listPraiseSongs(congregacaoAtualId ?? undefined),
        listarPessoasParaSelecao(congregacaoAtualId ?? undefined),
        listPraiseTeam(congregacaoAtualId ?? undefined),
      ]);
      setSongs(songItems); setPeople(personItems); setTeam(teamItems);
    } catch { showToast('Não foi possível carregar o módulo de Louvor.', 'error'); }
    finally { setLoading(false); }
  }, [congregacaoAtualId, showToast]);

  useEffect(() => { setLoading(true); setSongFormOpen(false); void load(); }, [load]);

  const availablePeople = useMemo(() => { const ids = new Set(team.map((member) => member.pessoa_id)); return people.filter((person) => !ids.has(person.id)); }, [people, team]);
  const ministryTeam = useMemo(() => team.map((member) => ({ pessoa_id: member.pessoa_id, nome: member.pessoa?.nome_completo ?? 'Pessoa indisponível', foto_url: member.pessoa?.foto_url ?? null, funcao: member.funcao, instrumento: member.instrumento })), [team]);
  const ministrySongs = useMemo(() => songs.map((song) => ({ id: song.id, titulo: song.titulo, autor: song.artista, tom: song.tom })), [songs]);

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

  return <div className="container-page min-w-0 py-8 sm:py-10">
    <SectionHeading eyebrow="Ministério" title="Louvor" description="Escalas, repertório e equipe. Cada integrante confirma a presença pelo Portal do Membro." />
    {loading ? <LoadingScreen message="Carregando Louvor..." /> : congregacaoAtualId && <MinistryTabs
      key={congregacaoAtualId} module="louvor" congregation={congregacaoAtualId} team={ministryTeam} songs={ministrySongs} canManage={canManage}
      repertoire={<RepertoireSection songs={songs} formOpen={songFormOpen} form={songForm} setForm={setSongForm} saving={saving} canManage={canManage} expandedSong={expandedSong} setExpandedSong={setExpandedSong} onSubmit={submitSong} onNew={() => setSongFormOpen(true)} onCancel={() => setSongFormOpen(false)} onArchive={async (id) => { await archivePraiseSong(id); await load(); }} />}
      teamContent={<TeamSection team={team} availablePeople={availablePeople} personId={teamPersonId} setPersonId={setTeamPersonId} role={teamRole} setRole={setTeamRole} instrument={teamInstrument} setInstrument={setTeamInstrument} saving={saving} canManage={canManage} onAdd={addTeamMember} onRemove={async (id) => { await removePraiseTeamMember(id); setTeam(await listPraiseTeam(congregacaoAtualId)); }} />}
    />}
  </div>;
}

interface RepertoireProps {
  songs: PraiseSong[]; formOpen: boolean; form: SongForm; setForm: React.Dispatch<React.SetStateAction<SongForm>>;
  saving: boolean; canManage: boolean; expandedSong: string | null; setExpandedSong: (id: string | null) => void;
  onSubmit: (event: FormEvent) => Promise<void>; onNew: () => void; onCancel: () => void; onArchive: (id: string) => Promise<void>;
}

function RepertoireSection({ songs, formOpen, form, setForm, saving, canManage, expandedSong, setExpandedSong, onSubmit, onNew, onCancel, onArchive }: RepertoireProps) {
  return <section>
    {canManage && !formOpen && <div className="mb-5 flex justify-end"><Button onClick={onNew}><Plus size={17} />Adicionar música</Button></div>}
    {formOpen && <Card className="mb-6 border-primary-200 p-5 sm:p-6"><form onSubmit={(event) => void onSubmit(event)}><h2 className="text-lg font-extrabold text-surface-950">Nova música</h2><div className="mt-5 grid gap-4 md:grid-cols-3"><Input label="Título *" value={form.titulo} onChange={(event) => setForm((current) => ({ ...current, titulo: event.target.value }))} /><Input label="Cantor / artista" value={form.artista} onChange={(event) => setForm((current) => ({ ...current, artista: event.target.value }))} /><Input label="Tom" value={form.tom} onChange={(event) => setForm((current) => ({ ...current, tom: event.target.value }))} placeholder="Ex.: G" /><Input label="Link da letra" type="url" value={form.letra_url} onChange={(event) => setForm((current) => ({ ...current, letra_url: event.target.value }))} placeholder="https://..." /><Input label="Link do áudio" type="url" value={form.audio_url} onChange={(event) => setForm((current) => ({ ...current, audio_url: event.target.value }))} placeholder="https://..." /><Input label="Link do clipe / vídeo" type="url" value={form.video_url} onChange={(event) => setForm((current) => ({ ...current, video_url: event.target.value }))} placeholder="https://youtube.com/..." /><div className="md:col-span-3"><Textarea label="Letra (opcional)" rows={7} value={form.letra} onChange={(event) => setForm((current) => ({ ...current, letra: event.target.value }))} /></div><div className="md:col-span-3"><Textarea label="Cifra (opcional)" rows={7} value={form.cifra} onChange={(event) => setForm((current) => ({ ...current, cifra: event.target.value }))} className="font-mono" /></div></div><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={onCancel}>Cancelar</Button><Button type="submit" loading={saving}>Salvar música</Button></div></form></Card>}
    {songs.length === 0 ? <EmptyState icon={Music2} title="Repertório vazio" description="Adicione as músicas usadas pelo grupo de louvor." /> : <div className="space-y-3">{songs.map((song) => <Card key={song.id} className="overflow-hidden"><button type="button" onClick={() => setExpandedSong(expandedSong === song.id ? null : song.id)} className="flex w-full items-center gap-4 p-5 text-left hover:bg-surface-50"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><Guitar size={21} /></span><span className="min-w-0 flex-1"><span className="block truncate font-extrabold text-surface-950">{song.titulo}</span><span className="mt-1 block text-xs text-surface-500">{song.artista || 'Artista não informado'}{song.tom ? ` · Tom ${song.tom}` : ''}</span></span><ChevronDown size={18} className={`text-surface-400 transition ${expandedSong === song.id ? 'rotate-180' : ''}`} /></button>{expandedSong === song.id && <div className="border-t border-surface-100 p-5"><div className="grid gap-5 lg:grid-cols-2">{song.letra && <SongText title="Letra" value={song.letra} />}{song.cifra && <SongText title="Cifra" value={song.cifra} mono />}</div><SongLinks song={song} />{canManage && <Button className="mt-4" size="sm" variant="ghost" onClick={() => void onArchive(song.id)}><Trash2 size={15} />Arquivar</Button>}</div>}</Card>)}</div>}
  </section>;
}

interface TeamProps {
  team: PraiseTeamMember[]; availablePeople: PessoaSelectOption[]; personId: string; setPersonId: (value: string) => void;
  role: string; setRole: (value: string) => void; instrument: string; setInstrument: (value: string) => void;
  saving: boolean; canManage: boolean; onAdd: () => Promise<void>; onRemove: (id: string) => Promise<void>;
}

function TeamSection({ team, availablePeople, personId, setPersonId, role, setRole, instrument, setInstrument, saving, canManage, onAdd, onRemove }: TeamProps) {
  return <section><Card className="p-5 sm:p-6"><div className="flex items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-primary-700"><UserRoundCheck size={21} /></span><div><h2 className="text-lg font-extrabold text-surface-950">Equipe permanente do Louvor</h2><p className="mt-1 text-sm leading-6 text-surface-600">Somente pessoas incluídas aqui recebem ensaios, escalas, letras, áudios e clipes no Portal do Membro. Isso não concede acesso ao painel administrativo.</p></div></div>{canManage && <div className="mt-6 grid gap-3 lg:grid-cols-[1.2fr_180px_1fr_auto] lg:items-end"><Select label="Pessoa cadastrada" value={personId} onChange={(event) => setPersonId(event.target.value)}><option value="">Selecione</option>{availablePeople.map((person) => <option key={person.id} value={person.id}>{person.nome_completo}</option>)}</Select><Select label="Função no Louvor" value={role} onChange={(event) => setRole(event.target.value)}>{PRAISE_ROLES.map((item) => <option key={item} value={item}>{item}</option>)}</Select><Input label="Instrumento / voz" value={instrument} onChange={(event) => setInstrument(event.target.value)} placeholder="Ex.: Teclado, contralto..." /><Button onClick={() => void onAdd()} loading={saving} disabled={!personId}><UserPlus size={16} />Incluir</Button></div>}</Card>{team.length === 0 ? <div className="mt-6"><EmptyState icon={Users} title="Equipe ainda não cadastrada" description="Inclua os membros que devem receber o conteúdo do Louvor no Portal do Membro." /></div> : <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{team.map((member) => <Card key={member.id} className="p-5"><div className="flex items-start gap-3"><PessoaAvatar nome={member.pessoa?.nome_completo || 'Pessoa'} fotoUrl={member.pessoa?.foto_url ?? null} className="h-12 w-12" /><div className="min-w-0 flex-1"><p className="truncate font-extrabold text-surface-950">{member.pessoa?.nome_completo || 'Pessoa indisponível'}</p><p className="mt-1 text-sm font-semibold text-primary-700">{member.funcao}</p><p className="mt-1 text-xs text-surface-500">{member.instrumento || 'Instrumento/voz não informado'}</p></div>{canManage && <button type="button" onClick={() => void onRemove(member.id)} className="rounded-lg p-2 text-surface-400 hover:bg-error-50 hover:text-error-700" aria-label={`Remover ${member.pessoa?.nome_completo || 'pessoa'} da equipe`}><Trash2 size={16} /></button>}</div></Card>)}</div>}</section>;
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
