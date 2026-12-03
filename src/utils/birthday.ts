import { getLocalPhoneDigits, phoneToE164Digits } from '@/utils/masks';

interface BirthdayContact {
  nome_completo: string;
  nome_preferencial: string | null;
  whatsapp: string | null;
  telefone: string | null;
}

/** Link do WhatsApp com a mensagem pronta; null quando não há telefone válido. */
export function birthdayWhatsApp(person: BirthdayContact): string | null {
  const phone = [person.whatsapp, person.telefone].find((value) => value && [10, 11].includes(getLocalPhoneDigits(value).length));
  if (!phone) return null;
  const name = person.nome_preferencial?.trim() || person.nome_completo.trim().split(/\s+/)[0];
  const message = `Feliz aniversário, ${name}! 🎉\n\nA AD Novo Tempo celebra a sua vida hoje. Que Deus abençoe você, sua família e seus caminhos!`;
  return `https://wa.me/${phoneToE164Digits(phone)}?text=${encodeURIComponent(message)}`;
}
