import { useContext } from 'react';
import { CongregationContext } from '@/contexts/CongregationProvider';

export function useCongregation() {
  const context = useContext(CongregationContext);
  if (!context) throw new Error('useCongregation deve ser usado dentro de CongregationProvider.');
  return context;
}
