import { useContext } from 'react';
import { CurrentUserContext } from '@/contexts/CurrentUserProvider';

export function useCurrentUser() {
  const context = useContext(CurrentUserContext);
  if (!context) throw new Error('useCurrentUser deve ser usado dentro de CurrentUserProvider.');
  return context;
}
