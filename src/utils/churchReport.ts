export type ReportPeriod = 'monthly' | 'quarterly' | 'yearly';
export function churchReportBounds(period: ReportPeriod, year: number, selection: number) {
  const month = period === 'monthly' ? selection : period === 'quarterly' ? (selection - 1) * 3 + 1 : 1;
  const duration = period === 'monthly' ? 1 : period === 'quarterly' ? 3 : 12;
  return { start: `${year}-${String(month).padStart(2,'0')}-01`, end: new Date(Date.UTC(year, month + duration - 1, 0)).toISOString().slice(0,10) };
}
export interface ChurchAttendance { atividade: string; eventos: number; presentes: number; faltas: number; justificadas: number; pendentes: number }
export function attendanceRate(row: ChurchAttendance) {
  const total = row.presentes + row.faltas + row.justificadas;
  return total ? Math.round(row.presentes / total * 1000) / 10 : null;
}
export interface ChurchReport {
  atual: { ativos: number; inativos: number; transferidos: number; falecidos: number };
  novos: number; visitantes: number; ativos_inicio: number | null; ativos_fim: number | null;
  historico_desde: string; gerado_em: string;
  serie: { mes: string; novos: number; ativos: number | null }[];
  frequencia: ChurchAttendance[];
}
