import { BookOpen, HeartHandshake, Landmark, Target, type LucideIcon } from 'lucide-react';

export interface ChurchValue {
  icon: LucideIcon;
  title: string;
  text: string;
  /** Frase de apoio mostrada só na página inicial. */
  note?: string;
}

/** Os quatro valores da igreja, usados em "A igreja" e na página inicial. */
export const CHURCH_VALUES: ChurchValue[] = [
  { icon: BookOpen, title: 'Palavra', text: 'A Bíblia orienta nossa fé, nossas escolhas e o modo como servimos.', note: 'A Escola Bíblica Dominical é um espaço para aprender e caminhar juntos na fé.' },
  { icon: Landmark, title: 'Adoração', text: 'Celebramos a presença de Deus com reverência, alegria e entrega.' },
  { icon: HeartHandshake, title: 'Comunhão', text: 'Cuidamos uns dos outros e construímos relacionamentos que fortalecem.' },
  { icon: Target, title: 'Missão', text: 'Existimos para anunciar o evangelho e servir nossa cidade com amor.', note: 'Nossa missão nos aproxima de pessoas aqui e também em Tete, Moçambique.' },
];
