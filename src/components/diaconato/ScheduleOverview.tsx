import { useState } from 'react';
import { Printer } from 'lucide-react';
import type { DiaconatoData } from '@/types/diaconato';
import { addDays, eventsInWeek, monthWeeks, roleKey, scheduleComplete } from '@/utils/diaconato';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { ReportExport } from '@/components/ui/ReportExport';

const date = (value: string) => new Date(value).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const shortDate = (value: string) => value.split('-').reverse().join('/');
export function ScheduleOverview({ data, year, month, congregation, disabled, onEdit }: {
  data: DiaconatoData; year: number; month: number; congregation: string; disabled: boolean; onEdit: (id: string) => void;
}) {
  const [period, setPeriod] = useState('month');
  const weeks = monthWeeks(year, month);
  const selectedPeriod = period === 'month' || weeks.includes(period) ? period : 'month';
  const events = (selectedPeriod === 'month' ? data.eventos : eventsInWeek(data.eventos_semanais ?? data.eventos, selectedPeriod)).slice().sort((a, b) => a.data_inicio.localeCompare(b.data_inicio));
  const roles = new Map(data.funcoes.filter(r => r.ativo).map(r => [roleKey(r.nome), r.nome]));
  for (const event of events) for (const duty of data.escalas.find(s => s.evento_id === event.id)?.funcoes ?? []) roles.set(roleKey(duty.funcao), duty.funcao);
  const columns = [...roles.entries()];
  const name = (id: string | null) => data.pessoas.find(p => p.id === data.integrantes.find(m => m.id === id)?.pessoa_id)?.nome_completo ?? 'A definir';
  const complete = events.filter(e => e.status !== 'cancelado' && scheduleComplete(data.escalas.find(s => s.evento_id === e.id)?.status, data.escalas.find(s => s.evento_id === e.id)?.funcoes ?? [])).length;
  const pending = events.filter(e => e.status !== 'cancelado').length - complete;
  const title = selectedPeriod === 'month' ? new Date(year, month - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : `${shortDate(selectedPeriod)} a ${shortDate(addDays(selectedPeriod, 6))}`;
  const print = () => {
    const source = document.getElementById('diaconato-month-report');
    if (!source) return;
    const frame = document.createElement('iframe');
    frame.title = 'Impressão da escala do diaconato';
    frame.style.cssText = 'position:fixed;width:1px;height:1px;left:-10000px;border:0;';
    document.body.append(frame);
    const doc = frame.contentDocument;
    if (!doc || !frame.contentWindow) { frame.remove(); return; }
    doc.open();
    doc.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Escala do diaconato</title><style>@page{size:A4 landscape;margin:10mm}body{font:10px Arial;color:#172c40}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #789;padding:5px;overflow-wrap:anywhere}th{background:#115778;color:white}header{background:#19364e;color:white;padding:12px;text-align:center}h2{margin:0 0 6px}tr{break-inside:avoid}thead{display:table-header-group}button,[data-export-hide]{display:none}.summary{display:flex;justify-content:space-around;padding:12px;background:#edf3f5}p{white-space:pre-wrap}.overflow-x-auto{overflow:visible!important}table{min-width:0!important}</style></head><body></body></html>');
    doc.close();
    doc.body.append(source.cloneNode(true));
    const win = frame.contentWindow;
    win.addEventListener('afterprint', () => frame.remove(), { once: true });
    void doc.fonts.ready.then(() => { win.focus(); win.print(); });
    setTimeout(() => frame.remove(), 120000);
  };
  return <Card className="space-y-4 overflow-hidden p-5">
    <Select label="Período da escala e impressão" name="escala-periodo" value={selectedPeriod} disabled={disabled} onChange={e => setPeriod(e.target.value)}>
      <option value="month">Mês completo</option>{weeks.map(w => <option key={w} value={w}>Semana: {shortDate(w)} a {shortDate(addDays(w, 6))}</option>)}
    </Select>
    <div id="diaconato-month-report">
      <header className="bg-[#19364e] p-5 text-center text-white"><h2 className="text-lg font-bold uppercase">Escala {selectedPeriod === 'month' ? 'mensal' : 'semanal'} de diáconos</h2><p className="mt-1 text-sm">{congregation} · {title}</p></header>
      <div className="summary flex flex-wrap justify-around gap-3 bg-surface-100 p-4 text-sm"><span>Eventos: <strong>{events.length}</strong></span><span>Completas: <strong>{complete}</strong></span><span>Pendentes: <strong>{pending}</strong></span></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[1000px] border-collapse text-center text-xs">
        <thead className="bg-[#115778] text-white"><tr>{['Data', 'Dia', 'Horário', 'Culto / evento', ...columns.map(([, name]) => name), 'Situação', 'Observações'].map(label => <th key={label} className="border border-surface-300 p-3">{label}</th>)}</tr></thead>
        <tbody>{events.map(event => {
          const schedule = data.escalas.find(s => s.evento_id === event.id);
          const complete = scheduleComplete(schedule?.status, schedule?.funcoes ?? []);
          return <tr key={event.id} className="border-b border-surface-200 even:bg-surface-50">
            <td className="border p-2">{date(event.data_inicio)}</td><td className="border p-2">{new Date(event.data_inicio).toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'America/Sao_Paulo' })}</td><td className="border p-2">{event.dia_inteiro ? 'Dia inteiro' : new Date(event.data_inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}</td>
            <td className="border p-2"><span>{event.titulo}</span><button data-export-hide className="mt-2 block w-full text-primary-700 underline" disabled={disabled} onClick={() => onEdit(event.id)}>Abrir escala</button></td>
            {columns.map(([key]) => { const duties = schedule?.funcoes.filter(d => roleKey(d.funcao) === key) ?? []; return <td key={key} className="border p-2">{duties.length ? duties.map(d => name(d.integrante_id)).join(', ') : '—'}</td>; })}
            <td className={`border p-2 font-bold ${event.status === 'cancelado' ? 'text-surface-500' : complete ? 'text-green-800' : 'text-amber-800'}`}>{event.status === 'cancelado' ? 'Cancelado' : complete ? 'Completa' : 'Pendente'}</td><td className="whitespace-pre-wrap border p-2">{schedule?.observacoes || '—'}</td>
          </tr>;
        })}</tbody>
      </table></div>
      {!events.length && <p className="p-6 text-center text-sm text-surface-500">Nenhum evento neste período. Cadastre os cultos e eventos na Agenda.</p>}
      <div className="mt-5 space-y-2 text-xs"><h3 className="font-bold">Orientações das funções</h3>{columns.map(([key, label]) => {
        const descriptions = [...new Set(events.flatMap(e => data.escalas.find(s => s.evento_id === e.id)?.funcoes.filter(d => roleKey(d.funcao) === key).map(d => d.observacoes).filter(Boolean) ?? []))];
        return <p key={key}><strong>{label}: </strong>{descriptions.join(' / ') || data.funcoes.find(r => roleKey(r.nome) === key)?.descricao || 'Sem orientação cadastrada.'}</p>;
      })}</div>
    </div>
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={disabled || !events.length} onClick={print}><Printer size={16} />Imprimir escala {selectedPeriod === 'month' ? 'mensal' : 'semanal'}</Button><ReportExport target="diaconato-month-report" filename={`escala-diaconato-${year}-${month}-${selectedPeriod}`} landscape width={Math.max(1400, columns.length * 130 + 600)} disabled={disabled || !events.length} /></div>
    <p className="text-xs text-surface-500">Cada linha corresponde a um evento da Agenda. A impressão usa as escalas salvas. Semanas vão de segunda a domingo e incluem dias de meses vizinhos.</p>
  </Card>;
}
