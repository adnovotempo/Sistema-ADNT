import type { PessoaListItem } from './pessoa';

export type GeneratedDocumentKind = 'ficha' | 'batismo' | 'apresentacao';
export interface GeneratedDocumentData {
  kind: GeneratedDocumentKind;
  gender: 'masculino' | 'feminino';
  name: string;
  father: string;
  mother: string;
  date: string;
  birthDate: string;
  location: string;
  congregation: string;
  congregationId: string;
  minister: string;
  reference: string;
  signatures: boolean;
  showIdentity: boolean;
  person: PessoaListItem | null;
  photo: string | null;
}
export const GENERATED_DOCUMENT_LABELS: Record<GeneratedDocumentKind, string> = {
  ficha: 'Ficha de Membro', batismo: 'Certificado de Batismo', apresentacao: 'Apresentação Infantil',
};
