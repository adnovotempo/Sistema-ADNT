export const onlyDigits = (value: string): string => value.replace(/\D/g, '');

export function formatCpf(value: string): string {
  return onlyDigits(value)
    .slice(0, 11)
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
}

export function formatRg(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^\dX]/g, '')
    .slice(0, 9)
    .replace(/^(\d{2})([\dX])/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})([\dX])/, '$1.$2.$3')
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})([\dX])/, '$1.$2.$3-$4');
}

export function getLocalPhoneDigits(value: string): string {
  const digits = onlyDigits(value);
  const hasCountryCode = value.trim().startsWith('+') || (digits.length > 11 && digits.startsWith('55'));
  return (hasCountryCode ? digits.slice(2) : digits).slice(0, 11);
}

export function formatPhoneBr(value: string): string {
  const local = getLocalPhoneDigits(value);
  if (!local) return '';

  const ddd = local.slice(0, 2);
  const number = local.slice(2);
  let formatted = `+55 (${ddd}`;

  if (local.length >= 2) formatted += ')';
  if (!number) return formatted;

  const firstPartLength = number.length > 8 ? 5 : 4;
  const firstPart = number.slice(0, firstPartLength);
  const lastPart = number.slice(firstPartLength);
  return `${formatted} ${firstPart}${lastPart ? `-${lastPart}` : ''}`;
}

export function phoneToE164Digits(value: string): string {
  const local = getLocalPhoneDigits(value);
  return local ? `55${local}` : '';
}

export function formatCep(value: string): string {
  return onlyDigits(value)
    .slice(0, 8)
    .replace(/^(\d{5})(\d)/, '$1-$2');
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value.trim());
}
