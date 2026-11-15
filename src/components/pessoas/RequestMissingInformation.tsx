import type { Pessoa } from '@/types/pessoa';
import { getMissingImportantFields, missingInformationWhatsApp } from '@/utils/memberCompleteness';

export function RequestMissingInformation({ pessoa }: { pessoa: Pessoa }) {
  if (!getMissingImportantFields(pessoa).length) return null;
  return <a href={missingInformationWhatsApp(pessoa)} target="_blank" rel="noopener noreferrer" data-export-hide className="mt-2 inline-flex items-center justify-center rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-xs font-semibold text-green-800 print:hidden" title={pessoa.whatsapp || pessoa.telefone ? 'Abrir mensagem no WhatsApp para revisar e enviar' : 'Abrir WhatsApp e escolher o contato ou responsável'}>Pedir informações faltantes</a>;
}
