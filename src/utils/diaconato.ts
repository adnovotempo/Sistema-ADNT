import type { DiaconatoDuty, DiaconatoEvent } from '@/types/diaconato';

export function roleKey(name: string) {
  return name.trim().toLocaleLowerCase('pt-BR');
}
export function churchDate(value: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
}
export function weekStart(date: string) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function monthWeeks(year: number, month: number) {
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  const result: string[] = [];
  for (let day = weekStart(first); day <= last; day = addDays(day, 7)) result.push(day);
  return result;
}
export function groupDuties(duties: DiaconatoDuty[]) {
  const groups = new Map<string, DiaconatoDuty[]>();
  for (const duty of duties) {
    // Blank custom functions must remain individually editable.
    const key = roleKey(duty.funcao) || duty.id;
    groups.set(key, [...(groups.get(key) ?? []), duty]);
  }
  return [...groups.values()];
}
export function scheduleComplete(status: string | undefined, duties: DiaconatoDuty[]) {
  return status === 'definida' && duties.length > 0 && duties.every(d => d.integrante_id && d.funcao.trim());
}
export function eventsInWeek(events: DiaconatoEvent[], start: string) {
  const end = addDays(start, 7);
  return events.filter(e => churchDate(e.data_inicio) >= start && churchDate(e.data_inicio) < end);
}
