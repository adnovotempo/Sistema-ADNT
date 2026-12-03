export type ScheduleStrategy = 'equilibrada' | 'mais_ativos' | 'menos_ativos';

export interface ScheduleCandidate {
  pessoa_id: string;
  nome: string;
  funcao: string;
  instrumento?: string | null;
}
export interface ScheduleHistoryEntry {
  pessoa_id: string;
  funcao: string;
  inicio: string;
  presenca?: string | null;
}
export interface Unavailability { pessoa_id: string; inicio: string; fim: string }
export interface SuggestedPerson { pessoa_id: string; funcao: string; motivo: string }

const DAY = 86400000;
/** Dia civil em Brasília, para comparar com as datas de indisponibilidade. */
export const churchDay = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(iso));

export function isUnavailable(items: Unavailability[], personId: string, eventStart: string): boolean {
  const day = churchDay(eventStart);
  return items.some((item) => item.pessoa_id === personId && item.inicio <= day && item.fim >= day);
}

/**
 * Sugere pessoas por função. Nunca escala quem está indisponível nem quem já
 * está na escala, respeita o intervalo mínimo e explica cada escolha.
 * `attempt` alterna entre candidatos equivalentes em "Gerar outra sugestão".
 */
export function suggestPeople({ start, roles, team, history, unavailable, strategy, minDays, fixed = [], attempt = 0 }: {
  start: string;
  roles: { funcao: string; quantidade: number }[];
  team: ScheduleCandidate[];
  history: ScheduleHistoryEntry[];
  unavailable: Unavailability[];
  strategy: ScheduleStrategy;
  minDays: number;
  fixed?: string[];
  attempt?: number;
}): { people: SuggestedPerson[]; warnings: string[] } {
  const target = new Date(start).getTime();
  const used = new Set(fixed);
  const people: SuggestedPerson[] = [];
  const warnings: string[] = [];
  const stats = new Map(team.map((member) => {
    const own = history.filter((entry) => entry.pessoa_id === member.pessoa_id);
    const times = own.map((entry) => new Date(entry.inicio).getTime());
    return [member.pessoa_id, {
      recent: times.filter((time) => time < target && time >= target - 90 * DAY).length,
      absences: own.filter((entry) => entry.presenca === 'falta').length,
      distance: times.length ? Math.min(...times.map((time) => Math.abs(target - time))) / DAY : Infinity,
      last: Math.max(-Infinity, ...times.filter((time) => time < target)),
    }] as const;
  }));

  for (const { funcao, quantidade } of roles) {
    if (quantidade < 1) continue;
    const able = team.filter((member) => member.funcao === funcao && !used.has(member.pessoa_id));
    const free = able.filter((member) => !isUnavailable(unavailable, member.pessoa_id, start));
    const rested = free.filter((member) => stats.get(member.pessoa_id)!.distance >= minDays);
    const ordered = [...rested].sort((a, b) => {
      const first = stats.get(a.pessoa_id)!;
      const second = stats.get(b.pessoa_id)!;
      const activity = first.recent - second.recent;
      if (activity) return strategy === 'mais_ativos' ? -activity : activity;
      if (strategy === 'equilibrada' && first.absences !== second.absences) return first.absences - second.absences;
      return first.last - second.last || a.nome.localeCompare(b.nome, 'pt-BR');
    });
    const offset = ordered.length ? (attempt * quantidade) % ordered.length : 0;
    const chosen = [...ordered.slice(offset), ...ordered.slice(0, offset)].slice(0, quantidade);
    for (const member of chosen) {
      const { recent, last } = stats.get(member.pessoa_id)!;
      used.add(member.pessoa_id);
      people.push({
        pessoa_id: member.pessoa_id, funcao,
        motivo: last === -Infinity
          ? 'Ainda não participou de escalas.'
          : `${recent} participação(ões) em 90 dias; última há ${Math.max(1, Math.round((target - last) / DAY))} dia(s).`,
      });
    }
    if (chosen.length < quantidade) {
      const blocked = able.length - free.length;
      const resting = free.length - rested.length;
      warnings.push(`${funcao}: faltam ${quantidade - chosen.length}.${blocked ? ` ${blocked} indisponível(is).` : ''}${resting ? ` ${resting} dentro do intervalo mínimo.` : ''}`);
    }
  }
  return { people, warnings };
}

/** Rodízio de repertório: primeiro o que nunca foi usado, depois o usado há mais tempo. */
export function suggestSongs(songs: { id: string; titulo: string }[], uses: { id: string; inicio: string }[], amount: number, selected: string[] = [], attempt = 0): string[] {
  const last = (id: string) => Math.max(0, ...uses.filter((use) => use.id === id).map((use) => new Date(use.inicio).getTime()));
  const ordered = songs.filter((song) => !selected.includes(song.id)).sort((a, b) => last(a.id) - last(b.id) || a.titulo.localeCompare(b.titulo, 'pt-BR'));
  const offset = ordered.length ? (attempt * amount) % ordered.length : 0;
  return [...ordered.slice(offset), ...ordered.slice(0, offset)].slice(0, amount).map((song) => song.id);
}

export type Repetition = 'nenhuma' | 'semanal' | 'quinzenal' | 'mensal';

/** Próximas datas locais (AAAA-MM-DDTHH:MM). No mensal, mantém a posição do dia no mês (ex.: 2º domingo). */
export function repeatDates(start: string, repetition: Repetition, amount: number): string[] {
  if (repetition === 'nenhuma') return [];
  const [date, time] = start.split('T');
  const [year, month, day] = date.split('-').map(Number);
  const iso = (value: Date) => `${value.toISOString().slice(0, 10)}T${time}`;
  if (repetition !== 'mensal') {
    const step = repetition === 'semanal' ? 7 : 14;
    return Array.from({ length: amount }, (_, index) => iso(new Date(Date.UTC(year, month - 1, day + step * (index + 1)))));
  }
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const position = Math.floor((day - 1) / 7);
  return Array.from({ length: amount }, (_, index) => {
    const first = new Date(Date.UTC(year, month + index, 1));
    const result = new Date(Date.UTC(year, month + index, 1 + (weekday - first.getUTCDay() + 7) % 7 + position * 7));
    // Sem 5º dia da semana no mês: usa o último.
    if (result.getUTCMonth() !== first.getUTCMonth()) result.setUTCDate(result.getUTCDate() - 7);
    return iso(result);
  });
}
