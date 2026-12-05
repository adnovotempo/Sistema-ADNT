import { useState } from 'react';
import type { DiaconatoData } from '@/types/diaconato';
import { addDays, eventsInWeek, monthWeeks, roleKey, scheduleComplete } from '@/utils/diaconato';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { ReportExport } from '@/components/ui/ReportExport';
import { LOGO_URL } from '@/lib/appPaths';

const TZ = 'America/Sao_Paulo';
const day = (value: string) => new Date(value).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: TZ });
const weekday = (value: string) => new Date(value).toLocaleDateString('pt-BR', { weekday: 'short', timeZone: TZ }).replace('.', '');
const time = (value: string) => new Date(value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
const shortDate = (value: string) => value.split('-').reverse().join('/');
const firstName = (name: string) => name.trim().split(/\s+/).slice(0, 2).join(' ');

/**
 * Escala mensal/semanal no estilo da igreja (preto, laranja e branco), pronta
 * para baixar em JPG ou PDF e enviar no grupo do Diaconato.
 */
export function ScheduleOverview({ data, year, month, congregation, disabled, onEdit }: {
  data: DiaconatoData; year: number; month: number; congregation: string; disabled: boolean; onEdit: (id: string) => void;
}) {
  const [period, setPeriod] = useState('month');
  const weeks = monthWeeks(year, month);
  const selectedPeriod = period === 'month' || weeks.includes(period) ? period : 'month';
  const events = (selectedPeriod === 'month' ? data.eventos : eventsInWeek(data.eventos_semanais ?? data.eventos, selectedPeriod))
    .filter((event) => event.status !== 'cancelado')
    .slice().sort((a, b) => a.data_inicio.localeCompare(b.data_inicio));
  const roles = new Map(data.funcoes.filter(r => r.ativo).map(r => [roleKey(r.nome), r.nome]));
  for (const event of events) for (const duty of data.escalas.find(s => s.evento_id === event.id)?.funcoes ?? []) roles.set(roleKey(duty.funcao), duty.funcao);
  const columns = [...roles.entries()];
  const name = (id: string | null) => {
    const full = data.pessoas.find(p => p.id === data.integrantes.find(m => m.id === id)?.pessoa_id)?.nome_completo;
    return full ? firstName(full) : null;
  };
  const complete = events.filter(e => scheduleComplete(data.escalas.find(s => s.evento_id === e.id)?.status, data.escalas.find(s => s.evento_id === e.id)?.funcoes ?? [])).length;
  const title = selectedPeriod === 'month'
    ? new Date(year, month - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    : `${shortDate(selectedPeriod)} a ${shortDate(addDays(selectedPeriod, 6))}`;
  const exportWidth = Math.max(1100, columns.length * 150 + 520);

  return <Card className="space-y-5 overflow-hidden p-5">
    <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
      <Select label="Período da escala" name="escala-periodo" value={selectedPeriod} disabled={disabled} onChange={e => setPeriod(e.target.value)}>
        <option value="month">Mês completo</option>{weeks.map(w => <option key={w} value={w}>Semana: {shortDate(w)} a {shortDate(addDays(w, 6))}</option>)}
      </Select>
      <ReportExport target="diaconato-month-report" filename={`escala-diaconato-${year}-${String(month).padStart(2, '0')}${selectedPeriod === 'month' ? '' : `-${selectedPeriod}`}`} landscape image="jpg" width={exportWidth} disabled={disabled || !events.length} />
    </div>

    <div className="overflow-x-auto rounded-[28px]">
      <section id="diaconato-month-report" className="min-w-[760px] overflow-hidden rounded-[28px] border border-black/10 bg-white" style={{ fontFamily: '"Plus Jakarta Sans Variable", "Inter Variable", system-ui, sans-serif' }}>
        <header className="relative flex items-center gap-5 overflow-hidden px-7 py-6 text-white" style={{ background: 'radial-gradient(circle at 100% 0%, rgba(236,87,39,0.5), rgba(236,87,39,0) 55%), #171a20' }}>
          <img src={LOGO_URL} alt="AD Novo Tempo" className="relative h-14 w-auto" style={{ filter: 'brightness(0) invert(1)' }} />
          <div className="relative min-w-0 flex-1">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#f69d75]">Assembleia de Deus Novo Tempo · Diaconato</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.02em]">Escala {selectedPeriod === 'month' ? 'mensal' : 'semanal'} de diáconos</h2>
            <p className="mt-0.5 text-sm text-white/70">{congregation} · {title.charAt(0).toUpperCase() + title.slice(1)}</p>
          </div>
          <div className="relative hidden gap-2 text-center sm:flex">
            {[['Cultos', events.length], ['Completas', complete], ['Pendentes', events.length - complete]].map(([label, value]) => <div key={label} className="rounded-2xl bg-white/10 px-4 py-2"><p className="text-lg font-extrabold leading-none">{value}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white/60">{label}</p></div>)}
          </div>
        </header>
        <div className="h-1.5 bg-gradient-to-r from-[#b62e10] via-[#ec5727] to-[#ffa84a]" />

        <div className="p-5">
          <table className="w-full border-separate border-spacing-0 overflow-hidden rounded-2xl border border-[#f3d3c6] text-left text-[13px]">
            <thead>
              <tr className="bg-[#ec5727] text-white">
                {['Data', 'Culto / evento', ...columns.map(([, label]) => label)].map((label, index) => <th key={`${label}-${index}`} className="px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.1em]">{label}</th>)}
              </tr>
            </thead>
            <tbody>{events.map((event, row) => {
              const schedule = data.escalas.find(s => s.evento_id === event.id);
              const ok = scheduleComplete(schedule?.status, schedule?.funcoes ?? []);
              return <tr key={event.id} data-report-row className={row % 2 ? 'bg-[#fff6f2]' : 'bg-white'}>
                <td className="whitespace-nowrap border-t border-[#f3d3c6] px-4 py-3 align-top">
                  <span className="block text-base font-extrabold text-[#171a20]">{day(event.data_inicio)}</span>
                  <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#b62e10]">{weekday(event.data_inicio)}{event.dia_inteiro ? '' : ` · ${time(event.data_inicio)}`}</span>
                </td>
                <td className="border-t border-[#f3d3c6] px-4 py-3 align-top">
                  <span className="block font-bold text-[#171a20]">{event.titulo}</span>
                  {!ok && <span className="mt-1 inline-block rounded-full bg-[#171a20] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white">Pendente</span>}
                  <button data-export-hide type="button" className="mt-1.5 block text-xs font-bold text-[#b62e10] underline-offset-2 hover:underline disabled:opacity-50" disabled={disabled} onClick={() => onEdit(event.id)}>Abrir escala</button>
                </td>
                {columns.map(([key]) => {
                  const people = (schedule?.funcoes.filter(d => roleKey(d.funcao) === key) ?? []).map(d => name(d.integrante_id));
                  return <td key={key} className="border-t border-[#f3d3c6] px-4 py-3 align-top">{people.length ? people.map((person, index) => <span key={index} className={`block font-semibold ${person ? 'text-[#171a20]' : 'text-[#9aa1aa]'}`}>{person ?? 'A definir'}</span>) : <span className="text-[#9aa1aa]">—</span>}</td>;
                })}
              </tr>;
            })}</tbody>
          </table>
          {!events.length && <p className="p-6 text-center text-sm text-surface-500">Nenhum culto neste período. Cadastre os cultos e eventos na Agenda.</p>}
          {events.some(e => data.escalas.find(s => s.evento_id === e.id)?.observacoes) && <div className="mt-4 rounded-2xl bg-[#fff6f2] p-4 text-xs leading-5 text-[#171a20]">
            <p className="mb-1 font-extrabold uppercase tracking-[0.1em] text-[#b62e10]">Observações</p>
            {events.map(e => { const note = data.escalas.find(s => s.evento_id === e.id)?.observacoes; return note ? <p key={e.id}><strong>{day(e.data_inicio)} · {e.titulo}:</strong> {note}</p> : null; })}
          </div>}
        </div>
        <footer className="flex items-center justify-between bg-[#171a20] px-7 py-3 text-[11px] font-semibold text-white/70">
          <span>Diaconato · servindo com alegria</span>
          <span className="font-extrabold text-[#f69d75]">AD Novo Tempo</span>
        </footer>
      </section>
    </div>
    <p className="text-xs text-surface-500">Baixe em JPG para enviar direto no grupo do Diaconato, ou em PDF para imprimir. Cultos cancelados não aparecem. Semanas vão de segunda a domingo.</p>
  </Card>;
}
