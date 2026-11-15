const DATABASE_STRUCTURE_ERROR_CODES = new Set([
  '42P01',
  '42703',
  'PGRST200',
  'PGRST204',
  'PGRST205',
]);

type ErrorLike = {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
};

export function isDatabaseStructurePending(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;

  const candidate = error as ErrorLike;
  const code = typeof candidate.code === 'string' ? candidate.code.toUpperCase() : '';
  if (DATABASE_STRUCTURE_ERROR_CODES.has(code)) return true;

  const text = [candidate.message, candidate.details, candidate.hint]
    .filter((value): value is string => typeof value === 'string')
    .join(' ')
    .toLowerCase();

  return (
    text.includes('does not exist') ||
    text.includes('could not find') ||
    text.includes('schema cache') ||
    text.includes('column') && text.includes('not found')
  );
}
