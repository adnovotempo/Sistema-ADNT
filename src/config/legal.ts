// Dados do controlador exigidos pela LGPD (art. 9º e art. 41) e exibidos no
// rodapé e nas páginas legais. Atualize aqui e as páginas acompanham.

export const LEGAL_ENTITY = {
  name: 'Igreja Evangélica Assembleia de Deus — Novo Tempo',
  shortName: 'AD Novo Tempo',
  cnpj: '42.978.537/0001-70',
  address: 'Rua Cap. Miguel Ferreira, 520 — Vila Mariana, Mococa — SP, 13730-335',
} as const;

/** Canal de atendimento ao titular dos dados (encarregado — LGPD, art. 41). */
export const DATA_PROTECTION_CONTACT = {
  role: 'Secretaria Geral ADNT',
  phone: '+55 (19) 99599-0029',
  phoneHref: 'tel:+5519995990029',
  whatsappHref: 'https://wa.me/5519995990029',
} as const;

/** Versão vigente dos documentos. Altere ao revisar o texto. */
export const LEGAL_VERSION = {
  privacy: '1.0',
  terms: '1.0',
  updatedAt: '29/11/2026',
} as const;
