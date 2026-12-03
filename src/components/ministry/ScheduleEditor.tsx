import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, RefreshCw, Trash2, TriangleAlert, WandSparkles } from 'lucide-react';
import { PessoaAvatar } from '@/components/pessoas/PessoaAvatar';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { SuggestInput } from '@/components/ui/SuggestInput';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/hooks/useToast';
import { saveMinistryEvent, type MinistryEvent, type MinistryModule, type MinistrySong, type MinistryTeamMember, type MinistryUnavailability } from '@/services/ministry';
import { churchDay, isUnavailable, repeatDates, suggestPeople, suggestSongs, type Repetition, type ScheduleStrategy } from '@/utils/ministrySchedule';

interface ScheduleEditorProps {
  open: boolean;
  module: MinistryModule;
  congregation: string;
  event: MinistryEvent | null;
  events: MinistryEvent[];
  team: MinistryTeamMember[];
  songs: MinistrySong[];
  unavailable: MinistryUnavailability[];
  onClose: () => void;
  onSaved: (id: string) => Promise<void>;
}

const localValue = (iso: string) => {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const toIso = (local: string) => new Date(local).toISOString();
const defaultStart = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(19, 0, 0, 0);
  return localValue(date.toISOString());
};

/** Montado a cada abertura: o formulário sempre começa do evento recebido. */
export function ScheduleEditor(props: ScheduleEditorProps) {
  return props.open ? <EditorForm key={props.event?.id ?? 'novo'} {...props} /> : null;
}

function EditorForm({ module, congregation, event, events, team, songs, unavailable, onClose, onSaved }: ScheduleEditorProps) {
  const { showToast } = useToast();
  const [form, setForm] = useState(() => ({
    tipo: event?.tipo ?? 'culto' as 'ensaio' | 'culto', titulo: event?.titulo ?? 'Culto', inicio: event ? localValue(event.inicio) : defaultStart(),
    fim: event?.fim ? localValue(event.fim) : '', local: event?.local ?? '', observacoes: event?.observacoes ?? '',
  }));
  const [people, setPeople] = useState<{ pessoa_id: string; funcao: string; motivo?: string }[]>(() => event?.pessoas.map(({ pessoa_id, funcao }) => ({ pessoa_id, funcao })) ?? []);
  const [items, setItems] = useState<{ id: string; tom: string }[]>(() => event?.musicas.map(({ id, tom }) => ({ id, tom: tom ?? '' })) ?? []);
  const [rundown, setRundown] = useState(() => event?.roteiro.map((item) => ({ titulo: item.titulo, minutos: item.minutos ? String(item.minutos) : '' })) ?? []);
  const [repetition, setRepetition] = useState<Repetition>('nenhuma');
  const [occurrences, setOccurrences] = useState('4');
  const [personId, setPersonId] = useState('');
  const [role, setRole] = useState('');
  const [songId, setSongId] = useState('');
  const [autoOpen, setAutoOpen] = useState(false);
  const [strategy, setStrategy] = useState<ScheduleStrategy>('equilibrada');
  const [minDays, setMinDays] = useState('0');
  const [songAmount, setSongAmount] = useState('4');
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState(0);
  const [automatic, setAutomatic] = useState<{ people: string[]; songs: string[] }>({ people: [], songs: [] });
  const [warnings, setWarnings] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const roles = useMemo(() => [...new Set(team.map((member) => member.funcao))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [team]);
  const songName = module === 'louvor' ? 'música' : 'hino';
  const member = (id: string) => team.find((item) => item.pessoa_id === id);
  const personName = (id: string) => member(id)?.nome ?? event?.pessoas.find((item) => item.pessoa_id === id)?.pessoa?.nome_completo ?? 'Pessoa';
  const songTitle = (id: string) => songs.find((item) => item.id === id) ?? event?.musicas.find((item) => item.id === id);
  const others = events.filter((item) => item.id !== event?.id && item.status !== 'cancelado');
  const blocked = (id: string) => Boolean(form.inicio) && isUnavailable(unavailable, id, toIso(form.inicio));
  const busy = (id: string) => Boolean(form.inicio) && others.some((item) => churchDay(item.inicio) === churchDay(toIso(form.inicio)) && item.pessoas.some((entry) => entry.pessoa_id === id));

  const generate = () => {
    if (!form.inicio) { showToast('Informe a data e o horário primeiro.', 'error'); return; }
    // Uma nova sugestão troca só o que foi gerado; escolhas manuais permanecem.
    const keptPeople = people.filter((item) => !automatic.people.includes(item.pessoa_id));
    const keptSongs = items.filter((item) => !automatic.songs.includes(item.id));
    const result = suggestPeople({
      start: toIso(form.inicio), team, unavailable, strategy, minDays: Number(minDays), attempt, fixed: keptPeople.map((item) => item.pessoa_id),
      roles: roles.map((funcao) => ({ funcao, quantidade: Number(amounts[funcao] || 0) })),
      history: others.flatMap((item) => item.pessoas.filter((entry) => entry.resposta !== 'recusado').map((entry) => ({ pessoa_id: entry.pessoa_id, funcao: entry.funcao, inicio: item.inicio, presenca: entry.presenca }))),
    });
    const chosenSongs = suggestSongs(songs, others.flatMap((item) => item.musicas.map((song) => ({ id: song.id, inicio: item.inicio }))), Number(songAmount) || 0, keptSongs.map((item) => item.id), attempt);
    setPeople([...keptPeople, ...result.people]);
    setItems([...keptSongs, ...chosenSongs.map((id) => ({ id, tom: '' }))]);
    setAutomatic({ people: result.people.map((item) => item.pessoa_id), songs: chosenSongs });
    setWarnings(result.warnings);
    setAttempt((value) => value + 1);
  };

  const addPerson = () => {
    const funcao = role.trim() || member(personId)?.funcao || '';
    if (!personId || !funcao || people.some((item) => item.pessoa_id === personId && item.funcao === funcao)) return;
    setPeople((current) => [...current, { pessoa_id: personId, funcao }]);
    setPersonId(''); setRole('');
  };
  const moveSong = (index: number, step: number) => setItems((current) => {
    const next = [...current];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    return next;
  });

  const save = async () => {
    if (!form.titulo.trim() || !form.inicio) { showToast('Informe o título, a data e o horário.', 'error'); return; }
    if (form.fim && form.fim <= form.inicio) { showToast('O término deve ser depois do início.', 'error'); return; }
    setSaving(true);
    try {
      const duration = form.fim ? new Date(form.fim).getTime() - new Date(form.inicio).getTime() : 0;
      const next = event ? [] : repeatDates(form.inicio, repetition, Math.min(26, Math.max(1, Number(occurrences) || 1)));
      const id = await saveMinistryEvent(module, {
        id: event?.id, congregacao_id: congregation, tipo: form.tipo, titulo: form.titulo, inicio: toIso(form.inicio), fim: form.fim ? toIso(form.fim) : null,
        local: form.local, observacoes: form.observacoes,
        roteiro: rundown.filter((item) => item.titulo.trim()).map((item) => ({ titulo: item.titulo.trim(), minutos: Number(item.minutos) || null })),
        pessoas: people.map(({ pessoa_id, funcao }) => ({ pessoa_id, funcao })), musicas: items,
        proximas: next.map((date) => ({ inicio: toIso(date), fim: duration ? new Date(new Date(date).getTime() + duration).toISOString() : null })),
      });
      await onSaved(id);
      showToast(next.length ? `Escala salva, com mais ${next.length} data(s) na série.` : 'Escala salva.', 'success');
      onClose();
    } catch (cause) {
      showToast((cause as { code?: string }).code === 'PGRST202' ? 'Aplique a atualização das escalas no banco.' : 'Não foi possível salvar a escala. Confira os dados e tente novamente.', 'error');
    } finally { setSaving(false); }
  };

  const heading = 'font-display text-base font-bold text-surface-950';
  const section = 'space-y-4 border-t border-surface-100 pt-6';
  return <Drawer open title={event ? 'Editar escala' : 'Nova escala'} onClose={onClose} footer={<><Button variant="outline" onClick={onClose}>Cancelar</Button><Button loading={saving} onClick={() => void save()}>Salvar escala</Button></>}>
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Tipo" value={form.tipo} onChange={(change) => { const tipo = change.target.value as 'ensaio' | 'culto'; setForm((current) => ({ ...current, tipo, titulo: ['Culto', 'Ensaio', ''].includes(current.titulo) ? tipo === 'culto' ? 'Culto' : 'Ensaio' : current.titulo })); }}><option value="culto">Culto</option><option value="ensaio">Ensaio</option></Select>
        <Input id="escala-titulo" label="Título *" value={form.titulo} maxLength={120} onChange={(change) => setForm((current) => ({ ...current, titulo: change.target.value }))} />
        <Input id="escala-inicio" label="Início *" type="datetime-local" value={form.inicio} onChange={(change) => setForm((current) => ({ ...current, inicio: change.target.value }))} />
        <Input id="escala-fim" label="Término" type="datetime-local" value={form.fim} onChange={(change) => setForm((current) => ({ ...current, fim: change.target.value }))} />
        <Input id="escala-local" label="Local" value={form.local} maxLength={160} containerClassName="sm:col-span-2" onChange={(change) => setForm((current) => ({ ...current, local: change.target.value }))} />
        {!event && <><Select label="Repetir" value={repetition} onChange={(change) => setRepetition(change.target.value as Repetition)}><option value="nenhuma">Não repetir</option><option value="semanal">Toda semana</option><option value="quinzenal">A cada 15 dias</option><option value="mensal">Todo mês, no mesmo dia da semana</option></Select>
          {repetition !== 'nenhuma' && <Input id="escala-repeticoes" label="Próximas datas a criar" type="number" min={1} max={26} value={occurrences} onChange={(change) => setOccurrences(change.target.value)} />}</>}
      </div>
      {repetition !== 'nenhuma' && <p className="text-sm leading-6 text-surface-600">As próximas datas são criadas sem equipe e sem repertório, para você definir cada uma.</p>}

      <div className="rounded-2xl bg-surface-50 p-4 ring-1 ring-inset ring-black/[0.05]">
        <button type="button" aria-expanded={autoOpen} onClick={() => setAutoOpen((value) => !value)} className="flex w-full items-center gap-3 rounded-lg text-left"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-600 text-white"><WandSparkles size={17} /></span><span><span className="block text-sm font-bold text-surface-950">Montar automaticamente</span><span className="block text-[13px] text-surface-600">Rodízio justo, sem escalar quem está indisponível.</span></span></button>
        {autoOpen && <div className="mt-4 animate-fade-in space-y-4">
          {!roles.length ? <p className="text-sm text-surface-600">Cadastre a equipe primeiro.</p> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{roles.map((name) => <Input key={name} id={`quantidade-${name}`} label={name} type="number" min={0} max={30} value={amounts[name] ?? '0'} onChange={(change) => setAmounts((current) => ({ ...current, [name]: change.target.value }))} />)}</div>}
          <div className="grid gap-3 sm:grid-cols-3"><Select label="Estratégia" value={strategy} onChange={(change) => setStrategy(change.target.value as ScheduleStrategy)}><option value="equilibrada">Equilibrada</option><option value="mais_ativos">Mais ativos</option><option value="menos_ativos">Menos ativos</option></Select><Select label="Intervalo mínimo" value={minDays} onChange={(change) => setMinDays(change.target.value)}><option value="0">Sem intervalo</option><option value="6">1 semana</option><option value="13">2 semanas</option><option value="27">4 semanas</option></Select><Input id="quantidade-musicas" label={module === 'louvor' ? 'Músicas' : 'Hinos'} type="number" min={0} max={20} value={songAmount} onChange={(change) => setSongAmount(change.target.value)} /></div>
          <Button variant="secondary" onClick={generate}>{attempt ? <RefreshCw size={16} /> : <WandSparkles size={16} />}{attempt ? 'Gerar outra sugestão' : 'Gerar sugestão'}</Button>
          {warnings.length > 0 && <ul role="status" className="space-y-1.5 rounded-xl bg-warning-50 p-3 text-sm text-warning-900">{warnings.map((warning) => <li key={warning} className="flex gap-2"><TriangleAlert size={16} className="mt-0.5 shrink-0" />{warning}</li>)}</ul>}
        </div>}
      </div>

      <section className={section}><h3 className={heading}>Equipe ({people.length})</h3>
        <div className="grid gap-3 sm:grid-cols-[1.3fr_1fr_auto] sm:items-end"><Select label="Integrante" value={personId} onChange={(change) => { setPersonId(change.target.value); setRole(member(change.target.value)?.funcao ?? ''); }}><option value="">Selecione</option>{team.map((item) => <option key={item.pessoa_id} value={item.pessoa_id}>{item.nome}{blocked(item.pessoa_id) ? ' (indisponível)' : ''}</option>)}</Select><SuggestInput label="Função" value={role} options={roles} onChange={setRole} /><Button variant="outline" aria-label="Adicionar integrante" disabled={!personId} onClick={addPerson} className="h-11"><Plus size={17} /></Button></div>
        <ul className="divide-y divide-surface-100">{people.map((item) => <li key={`${item.pessoa_id}-${item.funcao}`} className="flex items-center gap-3 py-2.5"><PessoaAvatar nome={personName(item.pessoa_id)} fotoUrl={member(item.pessoa_id)?.foto_url ?? null} className="h-9 w-9" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-surface-900">{personName(item.pessoa_id)}</p><p className="text-[13px] text-surface-600">{item.funcao}{item.motivo ? ` · ${item.motivo}` : ''}</p>{(blocked(item.pessoa_id) || busy(item.pessoa_id)) && <p className="text-[13px] font-medium text-warning-800">{blocked(item.pessoa_id) ? 'Informou indisponibilidade nesta data.' : 'Já está em outra escala neste dia.'}</p>}</div><button type="button" aria-label={`Remover ${personName(item.pessoa_id)}`} onClick={() => setPeople((current) => current.filter((other) => other !== item))} className="rounded-lg p-2 text-surface-500 transition hover:bg-error-50 hover:text-error-700"><Trash2 size={16} /></button></li>)}</ul>
      </section>

      <section className={section}><h3 className={heading}>Repertório ({items.length})</h3>
        <div className="flex items-end gap-3"><Select label={`Adicionar ${songName}`} containerClassName="min-w-0 flex-1" value={songId} onChange={(change) => setSongId(change.target.value)}><option value="">Selecione</option>{songs.filter((song) => !items.some((item) => item.id === song.id)).map((song) => <option key={song.id} value={song.id}>{song.titulo}</option>)}</Select><Button variant="outline" aria-label={`Adicionar ${songName}`} disabled={!songId} className="h-11" onClick={() => { setItems((current) => [...current, { id: songId, tom: '' }]); setSongId(''); }}><Plus size={17} /></Button></div>
        <ol className="divide-y divide-surface-100">{items.map((item, index) => { const song = songTitle(item.id); const original = songs.find((other) => other.id === item.id)?.tom ?? event?.musicas.find((other) => other.id === item.id)?.tomOriginal; return <li key={item.id} className="flex items-center gap-2 py-2.5"><span className="w-5 shrink-0 text-center text-sm font-semibold tabular-nums text-surface-500">{index + 1}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold text-surface-900">{song?.titulo ?? 'Indisponível'}</span><Input id={`tom-${item.id}`} aria-label={`Tom de ${song?.titulo}`} placeholder={original || 'Tom'} maxLength={12} containerClassName="w-20 shrink-0" className="!h-9 text-center" value={item.tom} onChange={(change) => setItems((current) => current.map((other) => other.id === item.id ? { ...other, tom: change.target.value } : other))} /><button type="button" aria-label="Subir" disabled={!index} onClick={() => moveSong(index, -1)} className="rounded-lg p-1.5 text-surface-500 hover:bg-surface-100 disabled:opacity-30"><ArrowUp size={16} /></button><button type="button" aria-label="Descer" disabled={index === items.length - 1} onClick={() => moveSong(index, 1)} className="rounded-lg p-1.5 text-surface-500 hover:bg-surface-100 disabled:opacity-30"><ArrowDown size={16} /></button><button type="button" aria-label={`Remover ${song?.titulo}`} onClick={() => setItems((current) => current.filter((other) => other.id !== item.id))} className="rounded-lg p-1.5 text-surface-500 hover:bg-error-50 hover:text-error-700"><Trash2 size={16} /></button></li>; })}</ol>
      </section>

      <section className={section}><h3 className={heading}>Roteiro</h3>
        {rundown.map((item, index) => <div key={index} className="flex items-center gap-2"><Input id={`roteiro-${index}`} aria-label={`Etapa ${index + 1}`} placeholder="Ex.: Abertura" maxLength={120} containerClassName="min-w-0 flex-1" value={item.titulo} onChange={(change) => setRundown((current) => current.map((other, position) => position === index ? { ...other, titulo: change.target.value } : other))} /><Input id={`minutos-${index}`} aria-label={`Minutos da etapa ${index + 1}`} placeholder="min" type="number" min={1} max={600} containerClassName="w-20 shrink-0" value={item.minutos} onChange={(change) => setRundown((current) => current.map((other, position) => position === index ? { ...other, minutos: change.target.value } : other))} /><button type="button" aria-label={`Remover etapa ${index + 1}`} onClick={() => setRundown((current) => current.filter((_, position) => position !== index))} className="rounded-lg p-2 text-surface-500 hover:bg-error-50 hover:text-error-700"><Trash2 size={16} /></button></div>)}
        <Button variant="outline" size="sm" onClick={() => setRundown((current) => [...current, { titulo: '', minutos: '' }])}><Plus size={15} />Adicionar etapa</Button>
        <Textarea id="escala-recado" label="Recado à equipe" rows={3} maxLength={2000} value={form.observacoes} onChange={(change) => setForm((current) => ({ ...current, observacoes: change.target.value }))} />
      </section>
    </div>
  </Drawer>;
}
