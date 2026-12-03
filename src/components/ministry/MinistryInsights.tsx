import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { AvailabilityForm } from './AvailabilityForm';
import type { MinistryData } from './SchedulesSection';

export function AvailabilitySection({ team, unavailable, canManage, reload }: MinistryData) {
  const [personId, setPersonId] = useState('');
  return <Card className="p-5 sm:p-6"><h2 className="text-lg font-bold text-surface-950">Indisponibilidades</h2><p className="mb-5 mt-1 max-w-prose text-sm leading-6 text-surface-600">Cada integrante também registra as próprias datas no Portal do Membro. Quem está indisponível não entra na escala automática.</p>
    <AvailabilityForm personId={personId} items={unavailable} canEdit={canManage} nameOf={(id) => team.find((member) => member.pessoa_id === id)?.nome ?? 'Integrante'} onChanged={reload}><div className="sm:col-span-2"><Select label="Integrante *" value={personId} onChange={(event) => setPersonId(event.target.value)}><option value="">Selecione</option>{team.map((member) => <option key={member.pessoa_id} value={member.pessoa_id}>{member.nome}</option>)}</Select></div></AvailabilityForm>
  </Card>;
}

export function ReportsSection({ module, events, team }: MinistryData) {
  const [days, setDays] = useState('90');
  const report = useMemo(() => {
    const now = Date.now();
    const past = events.filter((event) => event.status !== 'cancelado' && new Date(event.inicio).getTime() <= now && new Date(event.inicio).getTime() >= now - Number(days) * 86400000);
    const people = team.map((member) => {
      const own = past.flatMap((event) => event.pessoas.filter((entry) => entry.pessoa_id === member.pessoa_id).slice(0, 1));
      return { nome: member.nome, escalas: own.length, confirmadas: own.filter((entry) => entry.resposta === 'confirmado').length, presentes: own.filter((entry) => entry.presenca === 'presente').length, faltas: own.filter((entry) => entry.presenca === 'falta').length };
    }).sort((a, b) => b.escalas - a.escalas || a.nome.localeCompare(b.nome, 'pt-BR'));
    const songs = new Map<string, { titulo: string; total: number }>();
    past.forEach((event) => event.musicas.forEach((song) => songs.set(song.id, { titulo: song.titulo, total: (songs.get(song.id)?.total ?? 0) + 1 })));
    return { total: past.length, people, songs: [...songs.values()].sort((a, b) => b.total - a.total || a.titulo.localeCompare(b.titulo, 'pt-BR')).slice(0, 10) };
  }, [days, events, team]);
  const max = report.songs[0]?.total ?? 1;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><p className="text-sm text-surface-600">{report.total} escala(s) já realizadas no período.</p><Select label="Período" containerClassName="w-48" value={days} onChange={(event) => setDays(event.target.value)}><option value="30">Últimos 30 dias</option><option value="90">Últimos 3 meses</option><option value="180">Últimos 6 meses</option><option value="365">Últimos 12 meses</option></Select></div>
    <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
      <Card className="min-w-0 p-5 sm:p-6"><h2 className="text-lg font-bold text-surface-950">Participação da equipe</h2>{!report.people.length ? <p className="mt-3 text-sm text-surface-600">Cadastre a equipe para acompanhar a participação.</p> : <div className="mt-4 overflow-x-auto"><table className="report-table min-w-[480px] tabular-nums"><thead><tr><th>Integrante</th><th>Escalas</th><th>Confirmou</th><th>Presenças</th><th>Faltas</th></tr></thead><tbody>{report.people.map((person) => <tr key={person.nome}><td className="font-semibold">{person.nome}</td><td>{person.escalas}</td><td>{person.confirmadas}</td><td>{person.presentes}</td><td className={person.faltas ? 'font-semibold text-error-700' : ''}>{person.faltas}</td></tr>)}</tbody></table></div>}<p className="mt-4 text-[13px] leading-5 text-surface-500">Presenças e faltas vêm da chamada feita em cada escala.</p></Card>
      <Card className="min-w-0 p-5 sm:p-6"><h2 className="text-lg font-bold text-surface-950">{module === 'louvor' ? 'Músicas mais tocadas' : 'Hinos mais cantados'}</h2>{!report.songs.length ? <p className="mt-3 text-sm text-surface-600">Nenhum repertório usado no período.</p> : <ol className="mt-4 space-y-4">{report.songs.map((song) => <li key={song.titulo}><div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="min-w-0 truncate text-surface-800">{song.titulo}</span><strong className="tabular-nums">{song.total}</strong></div><div className="h-2 overflow-hidden rounded-full bg-surface-100"><div className="h-full rounded-full bg-surface-800" style={{ width: `${song.total / max * 100}%` }} /></div></li>)}</ol>}</Card>
    </div>
  </div>;
}
