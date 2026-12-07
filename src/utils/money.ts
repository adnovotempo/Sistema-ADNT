// Campos de valor em reais: o usuário digita só números e o campo mostra R$ 0,00.

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Formata o que foi digitado como moeda, da direita para a esquerda (1 → R$ 0,01). */
export function formatCurrencyInput(value: string): string {
  const digits = value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 11);
  return digits ? BRL.format(Number(digits) / 100) : '';
}

/** Valor em centavos de um campo formatado ("R$ 1.234,56" → 123456). */
export function centsFromCurrencyInput(value: string): number {
  return Number(value.replace(/\D/g, '') || '0');
}

/** Texto do campo a partir de centavos, para edição. */
export function currencyInputFromCents(cents: number): string {
  return BRL.format(cents / 100);
}
