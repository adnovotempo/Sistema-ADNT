import type { DashboardCard, DashboardFinanceEntry, DashboardPerson } from '@/services/dashboard';

export function dashboardToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function dashboardMonths(today: string, count: number) {
  const [year, month] = today.split('-').map(Number);
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(year, month - count + i, 1));
    return {
      key: date.toISOString().slice(0, 7),
      label: date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' }).replace('.', ''),
    };
  });
}

/** Nascidos em 29/02 são lembrados em 28/02 nos anos não bissextos. */
export function isBirthdayToday(birth: string, today: string): boolean {
  const year = Number(today.slice(0, 4));
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const day = birth.slice(5, 10);
  return (day === '02-29' && !leap ? '02-28' : day) === today.slice(5);
}

export function summarizePeople(people: DashboardPerson[], today: string, months: ReturnType<typeof dashboardMonths>) {
  const status = { ativo: 0, inativo: 0, transferido: 0, falecido: 0 };
  const monthly = new Map(months.map((month) => [month.key, 0]));
  for (const person of people) {
    status[person.status] += 1;
    const month = person.data_cadastro?.slice(0, 7);
    if (person.data_cadastro <= today && monthly.has(month)) monthly.set(month, monthly.get(month)! + 1);
  }
  const birthdays = people.filter((person) => person.status === 'ativo' && person.data_nascimento?.slice(5, 7) === today.slice(5, 7))
    .sort((a, b) => a.data_nascimento!.slice(8).localeCompare(b.data_nascimento!.slice(8)) || a.nome_completo.localeCompare(b.nome_completo, 'pt-BR'));
  return {
    status,
    monthly: months.map((month) => ({ ...month, value: monthly.get(month.key)! })),
    thisMonth: monthly.get(today.slice(0, 7)) ?? 0,
    totalPeriod: [...monthly.values()].reduce((total, value) => total + value, 0),
    outsideActive: status.inativo + status.transferido + status.falecido,
    birthdays,
    birthdaysToday: birthdays.filter((person) => isBirthdayToday(person.data_nascimento!, today)),
  };
}

export function summarizeCards(cards: DashboardCard[], today: string) {
  // Older expired cards must not create an alert after that member has renewed.
  const latest = new Map<string, DashboardCard>();
  for (const card of [...cards].sort((a, b) => b.created_at.localeCompare(a.created_at) || Number(b.numero) - Number(a.numero))) {
    if (!latest.has(card.pessoa_id)) latest.set(card.pessoa_id, card);
  }
  const cutoff = new Date(`${today}T12:00:00Z`);
  cutoff.setUTCDate(cutoff.getUTCDate() + 30);
  const until = cutoff.toISOString().slice(0, 10);
  const current = [...latest.values()].filter((card) => card.status !== 'cancelado');
  return {
    expired: current.filter((card) => card.status === 'vencido' || card.valido_ate < today).sort((a, b) => a.valido_ate.localeCompare(b.valido_ate)),
    expiring: current.filter((card) => card.status === 'emitido' && card.valido_ate >= today && card.valido_ate <= until).sort((a, b) => a.valido_ate.localeCompare(b.valido_ate)),
  };
}

export function summarizeFinance(entries: DashboardFinanceEntry[], months: ReturnType<typeof dashboardMonths>) {
  return months.map((month) => {
    const current = entries.filter((entry) => entry.data_lancamento.slice(0, 7) === month.key);
    return {
      ...month,
      income: current.filter((entry) => entry.tipo === 'entrada').reduce((sum, entry) => sum + Number(entry.valor), 0),
      expense: current.filter((entry) => entry.tipo === 'saida').reduce((sum, entry) => sum + Number(entry.valor), 0),
    };
  });
}
