import { useContext } from 'react';
import { MemberContext } from '@/contexts/MemberProvider';

export function useMember() {
  const context = useContext(MemberContext);
  if (!context) throw new Error('useMember deve ser usado dentro de MemberProvider.');
  return context;
}
