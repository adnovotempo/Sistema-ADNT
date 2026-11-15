export interface ParsedBrazilianDate {
  iso: string | null;
  error: string;
}

export function formatBrazilianDateInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function isoDateToBrazilian(value: string | null | undefined): string {
  if (!value) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}

export function brazilianDateFromIso(value: string): string {
  return isoDateToBrazilian(value);
}

export function todayIsoDate(): string {
  const today = new Date();
  const year = String(today.getFullYear()).padStart(4, '0');
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseBrazilianDate(
  value: string,
  options: { allowFuture?: boolean } = {},
): ParsedBrazilianDate {
  const trimmed = value.trim();
  if (!trimmed) return { iso: null, error: '' };

  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!match) {
    return { iso: null, error: 'Use o formato DD/MM/AAAA.' };
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    year < 1000
    || date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    return { iso: null, error: 'Informe uma data válida.' };
  }

  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  if (!options.allowFuture && iso > todayIsoDate()) {
    return { iso: null, error: 'A data de nascimento não pode estar no futuro.' };
  }

  return { iso, error: '' };
}
