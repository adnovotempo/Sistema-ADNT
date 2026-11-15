import type { Pessoa } from '@/types/pessoa';
import { getLocalPhoneDigits, phoneToE164Digits } from '@/utils/masks';

export const IMPORTANT_FIELDS = [
  ['foto_url', 'Foto'], ['nome_completo', 'Nome completo'], ['data_nascimento', 'Data de nascimento'],
  ['sexo', 'Sexo'], ['estado_civil', 'Estado civil'], ['conjuge_convertido', 'Cônjuge convertido'],
  ['cpf', 'CPF'], ['rg', 'RG'], ['contato', 'Telefone ou WhatsApp'], ['email', 'E-mail'],
  ['cep', 'CEP'], ['endereco', 'Endereço'], ['numero', 'Número'], ['bairro', 'Bairro'], ['cidade', 'Cidade'], ['estado', 'UF'],
] as const;
export type ImportantField = typeof IMPORTANT_FIELDS[number][0];
type CompletenessPerson = Partial<Pick<Pessoa, Exclude<ImportantField, 'contato'> | 'telefone' | 'whatsapp' | 'nome_preferencial' | 'dados_nao_aplicaveis'>>;
export function fieldIsEmpty(item: CompletenessPerson, key: ImportantField) {
  if (key === 'contato') return !item.telefone?.trim() && !item.whatsapp?.trim();
  if (key === 'conjuge_convertido') return item.estado_civil === 'casado' && item.conjuge_convertido == null;
  const value = item[key];
  return value == null || (typeof value === 'string' && !value.trim());
}
export function missingFieldKeys(item: CompletenessPerson): ImportantField[] {
  return IMPORTANT_FIELDS.filter(([key]) => fieldIsEmpty(item, key) && (key === 'nome_completo' || !item.dados_nao_aplicaveis?.includes(key))).map(([key]) => key);
}
export function getMissingImportantFields(item: CompletenessPerson): string[] {
  const missing = missingFieldKeys(item);
  return IMPORTANT_FIELDS.filter(([key]) => missing.includes(key)).map(([, label]) => label);
}
export function missingInformationMessage(item: CompletenessPerson) {
  const missing = getMissingImportantFields(item);
  return `Olá, ${item.nome_preferencial || item.nome_completo || 'irmão(ã)'}! A paz do Senhor!\n\nEstamos atualizando o cadastro de membros da AD Novo Tempo. Poderia nos ajudar com as informações que ainda faltam no seu cadastro?\n\n${missing.map(field => `• ${field}`).join('\n')}\n\nSe algum desses dados não existir ou não se aplicar a você, por favor nos avise para registrarmos corretamente. No caso de crianças, o responsável pode responder.\n\nMuito obrigado! Deus abençoe.\nSecretaria — AD Novo Tempo`;
}
export function missingInformationWhatsApp(item: CompletenessPerson) {
  const phone = [item.whatsapp, item.telefone].find(value => value && [10, 11].includes(getLocalPhoneDigits(value).length));
  return `https://wa.me/${phone ? phoneToE164Digits(phone) : ''}?text=${encodeURIComponent(missingInformationMessage(item))}`;
}
