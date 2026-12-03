import { useState, type ReactNode } from 'react';
import { BellRing, CalendarPlus, Check, Clock3, ImageDown, ListMusic, MapPin, MessageCircle, Pencil, Plus, Repeat, X } from 'lucide-react';
import { RehearsalAttendance } from '@/components/diaconato/RehearsalAttendance';
import { PessoaAvatar } from '@/components/pessoas/PessoaAvatar';
import { PageTransition } from '@/components/common/PageTransition';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import { useToast } from '@/hooks/useToast';
import { cancelMinistryEvent, notifyMinistryEvent, type MinistryEvent, type MinistryModule, type MinistrySong, type MinistryTeamMember, type MinistryUnavailability, type ScaleAnswer } from '@/services/ministry';
import { eventDateLabel, eventHourLabel, eventImage, eventText, personLabel, shareImage } from '@/utils/ministryShare';
import { ScheduleEditor } from './ScheduleEditor';

export interface MinistryData {
  module: MinistryModule;
  congregation: string;
  events: MinistryEvent[];
  team: MinistryTeamMember[];
  songs: MinistrySong[];
  unavailable: MinistryUnavailability[];
  canManage: boolean;
  reload: () => Promise<void>;
  /** Partituras e áudios do Coral, que ficam em armazenamento privado. */
  renderMaterials?: (songId: string) => ReactNode;
}

const zone = 'America/Sao_Paulo';
const dayFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', timeZone: zone });
const weekdayFormat = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: zone });
const monthFormat = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: zone });
const ANSWERS: Record<ScaleAnswer, { label: string; tone: 'success' | 'error' | 'neutral' }> = { confirmado: { label: 'Confirmado', tone: 'success' }, recusado: { label: 'Não poderá', tone: 'error' }, pendente: { label: 'Aguardando', tone: 'neutral' } };
const ministryName = (module: MinistryModule) => module === 'louvor' ? 'Louvor' : 'Coral';

export function SchedulesSection(data: MinistryData) {
  const { module, events, canManage } = data;
  const [period, setPeriod] = useState<'proximas' | 'anteriores'>('proximas');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ open: boolean; event: MinistryEvent | null }>({ open: false, event: null });
  const limit = Date.now() - 6 * 3600000;
  const upcoming = events.filter((event) => event.status === 'agendado' && new Date(event.inicio).getTime() >= limit);
  const previous = events.filter((event) => !upcoming.includes(event)).reverse();
  const visible = period === 'proximas' ? upcoming : previous;
  const months = [...new Set(visible.map((event) => monthFormat.format(new Date(event.inicio))))];
  const selected = events.find((event) => event.id === selectedId) ?? null;

  return <section>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <SegmentedTabs label="Período das escalas" value={period} onChange={setPeriod} items={[{ id: 'proximas', label: 'Próximas' }, { id: 'anteriores', label: 'Anteriores' }]} />
      {canManage && <Button onClick={() => setEditor({ open: true, event: null })}><Plus size={17} />Nova escala</Button>}
    </div>
    <PageTransition transitionKey={period} className="mt-6 space-y-8">
      {!visible.length && <EmptyState icon={CalendarPlus} title={period === 'proximas' ? 'Nenhuma escala programada' : 'Nenhuma escala anterior'} description={period === 'proximas' ? 'Crie a escala do próximo culto ou ensaio.' : 'As escalas realizadas ou canceladas ficam aqui por 12 meses.'} />}
      {months.map((month) => <div key={month}>
        <h3 className="mb-3 text-sm font-semibold text-surface-500 first-letter:uppercase">{month}</h3>
        <ul className="stagger space-y-3">{visible.filter((event) => monthFormat.format(new Date(event.inicio)) === month).map((event) => <li key={event.id}><EventCard event={event} onOpen={() => setSelectedId(event.id)} /></li>)}</ul>
      </div>)}
    </PageTransition>
    <EventDrawer data={data} event={selected} onClose={() => setSelectedId(null)} onEdit={(event) => { setSelectedId(null); setEditor({ open: true, event }); }} />
    <ScheduleEditor {...data} open={editor.open} event={editor.event} module={module} onClose={() => setEditor({ open: false, event: null })} onSaved={async (id) => { await data.reload(); setPeriod('proximas'); setSelectedId(id); }} />
  </section>;
}

function EventCard({ event, onOpen }: { event: MinistryEvent; onOpen: () => void }) {
  const start = new Date(event.inicio);
  const people = [...new Map(event.pessoas.map((entry) => [entry.pessoa_id, entry])).values()];
  const confirmed = people.filter((entry) => entry.resposta === 'confirmado').length;
  const declined = people.filter((entry) => entry.resposta === 'recusado').length;
  return <button type="button" onClick={onOpen} className={`group flex w-full items-stretch overflow-hidden rounded-2xl border border-black/[0.06] bg-white text-left shadow-card transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-elevated active:translate-y-0 ${event.status === 'cancelado' ? 'opacity-60' : ''}`}>
    <span className="flex w-[72px] shrink-0 flex-col items-center justify-center border-r border-surface-100 bg-surface-50 py-4 transition-colors duration-200 group-hover:bg-primary-50 sm:w-20"><span className="font-display text-2xl font-bold tabular-nums text-surface-950">{dayFormat.format(start)}</span><span className="text-[13px] text-surface-600">{weekdayFormat.format(start).replace('.', '')}</span></span>
    <span className="min-w-0 flex-1 p-4 sm:px-5">
      <span className="flex flex-wrap items-center gap-2"><span className="truncate font-display text-base font-bold text-surface-950">{event.titulo}</span>{event.tipo === 'ensaio' && <Badge>Ensaio</Badge>}{event.status !== 'agendado' && <Badge tone={event.status === 'cancelado' ? 'error' : 'success'}>{event.status === 'cancelado' ? 'Cancelada' : 'Realizada'}</Badge>}{event.serie_id && <Repeat size={14} aria-label="Faz parte de uma série" className="text-surface-400" />}</span>
      <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-surface-600"><span className="inline-flex items-center gap-1.5"><Clock3 size={14} />{eventHourLabel(event.inicio)}</span>{event.local && <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin size={14} className="shrink-0" /><span className="truncate">{event.local}</span></span>}</span>
      <span className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] font-medium text-surface-600">
        {people.length ? <span className="flex -space-x-2">{people.slice(0, 5).map((entry) => <PessoaAvatar key={entry.pessoa_id} nome={entry.pessoa?.nome_completo ?? 'Pessoa'} fotoUrl={entry.pessoa?.foto_url ?? null} className="h-8 w-8" />)}{people.length > 5 && <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-200 text-xs ring-2 ring-white">+{people.length - 5}</span>}</span> : <span className="text-warning-800">Equipe a definir</span>}
        {people.length > 0 && <span className="inline-flex items-center gap-1"><Check size={15} className="text-secondary-600" />{confirmed}/{people.length} confirmados</span>}
        {declined > 0 && <span className="inline-flex items-center gap-1 text-error-700"><X size={15} />{declined}</span>}
        <span className="inline-flex items-center gap-1"><ListMusic size={15} />{event.musicas.length}</span>
      </span>
    </span>
  </button>;
}

function EventDrawer({ data, event, onClose, onEdit }: { data: MinistryData; event: MinistryEvent | null; onClose: () => void; onEdit: (event: MinistryEvent) => void }) {
  const { module, canManage, reload } = data;
  const { showToast } = useToast();
  const [busy, setBusy] = useState<'notify' | 'image' | 'cancel' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const name = ministryName(module);
  const open = event?.status === 'agendado' && new Date(event.inicio).getTime() > Date.now() - 6 * 3600000;

  const run = async (action: 'notify' | 'image' | 'cancel', task: () => Promise<void>, failure: string) => {
    setBusy(action);
    try { await task(); } catch { showToast(failure, 'error'); } finally { setBusy(null); }
  };

  return <><Drawer open={Boolean(event)} title={event?.titulo ?? ''} subtitle={event ? `${eventDateLabel(event.inicio)}, às ${eventHourLabel(event.inicio)}${event.local ? ` · ${event.local}` : ''}` : undefined} onClose={onClose}
    footer={event && canManage && open ? <><Button variant="ghost" onClick={() => setConfirming(true)}>Cancelar escala</Button><Button variant="outline" onClick={() => onEdit(event)}><Pencil size={16} />Editar</Button><Button disabled={!event.pessoas.length} loading={busy === 'notify'} onClick={() => void run('notify', async () => { const total = await notifyMinistryEvent(module, event.id); showToast(total ? `Escala enviada para ${total} integrante(s).` : 'Nenhum escalado tem o Portal do Membro ativo.', total ? 'success' : 'info'); }, 'Não foi possível avisar a equipe.')}><BellRing size={16} />Avisar equipe</Button></> : undefined}>
    {event && <div className="space-y-7">
      <div className="flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(eventText(event, name))}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl border border-surface-300 bg-white px-4 text-sm font-semibold text-surface-800 shadow-soft transition hover:border-secondary-300 hover:bg-secondary-50 hover:text-secondary-800"><MessageCircle size={16} />Enviar no WhatsApp</a>
        <Button variant="outline" loading={busy === 'image'} onClick={() => void run('image', async () => shareImage(await eventImage(event, name)), 'Não foi possível criar a imagem.')}><ImageDown size={16} />Imagem da escala</Button>
      </div>
      {event.observacoes && <p className="whitespace-pre-line rounded-xl bg-surface-50 p-4 text-sm leading-6 text-surface-700">{event.observacoes}</p>}
      <section><h3 className="font-display text-base font-bold text-surface-950">Equipe</h3>
        {!event.pessoas.length ? <p className="mt-2 text-sm text-surface-600">Ninguém foi escalado ainda.</p> : <ul className="mt-2 divide-y divide-surface-100">{event.pessoas.map((entry) => <li key={entry.id} className="flex items-center gap-3 py-3"><PessoaAvatar nome={entry.pessoa?.nome_completo ?? 'Pessoa'} fotoUrl={entry.pessoa?.foto_url ?? null} className="h-10 w-10" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-surface-900">{personLabel(entry.pessoa)}</p><p className="text-[13px] text-surface-600">{entry.funcao}{entry.motivo_recusa ? ` · ${entry.motivo_recusa}` : ''}</p></div><Badge tone={ANSWERS[entry.resposta].tone}>{ANSWERS[entry.resposta].label}</Badge></li>)}</ul>}
      </section>
      <section><h3 className="font-display text-base font-bold text-surface-950">Repertório</h3>
        {!event.musicas.length ? <p className="mt-2 text-sm text-surface-600">Repertório a definir.</p> : <ol className="mt-2 divide-y divide-surface-100">{event.musicas.map((song, index) => <li key={song.id} className="flex gap-3 py-3"><span className="w-5 pt-0.5 text-center text-sm font-semibold tabular-nums text-surface-500">{index + 1}</span><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-surface-900">{song.titulo}</p>{song.autor && <p className="text-[13px] text-surface-600">{song.autor}</p>}{song.links.length > 0 && <p className="mt-1 flex flex-wrap gap-3 text-[13px] font-semibold">{song.links.map((link) => <a key={link.label} href={link.url} target="_blank" rel="noreferrer" className="text-primary-700 hover:underline">{link.label}</a>)}</p>}{data.renderMaterials?.(song.id)}</div>{(song.tom || song.tomOriginal) && <span className="h-fit rounded-lg bg-surface-100 px-2 py-1 text-sm font-bold text-surface-800">{song.tom || song.tomOriginal}</span>}</li>)}</ol>}
      </section>
      {event.roteiro.length > 0 && <section><h3 className="font-display text-base font-bold text-surface-950">Roteiro</h3><ol className="mt-2 divide-y divide-surface-100">{event.roteiro.map((item, index) => <li key={index} className="flex justify-between gap-3 py-2.5 text-sm"><span className="text-surface-800">{item.titulo}</span>{item.minutos && <span className="shrink-0 tabular-nums text-surface-600">{item.minutos} min</span>}</li>)}</ol></section>}
      {event.status !== 'cancelado' && new Date(event.inicio).getTime() <= Date.now() && event.pessoas.length > 0 && <RehearsalAttendance module={module} rehearsalId={event.id} canEdit={canManage} revision={event.id} />}
    </div>}
  </Drawer>
  <ConfirmDialog open={confirming && Boolean(event)} title="Cancelar esta escala?" description="Ela sai das próximas escalas e os lembretes param. O registro continua em Anteriores." confirmLabel="Cancelar escala" loading={busy === 'cancel'} onCancel={() => setConfirming(false)} onConfirm={() => { if (event) void run('cancel', async () => { await cancelMinistryEvent(module, event.id); setConfirming(false); onClose(); await reload(); showToast('Escala cancelada.', 'success'); }, 'Não foi possível cancelar a escala.'); }} /></>;
}
