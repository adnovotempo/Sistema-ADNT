import { useCallback } from 'react';
import { useCurrentUser } from '@/hooks/useCurrentUser';

export function usePermissions() {
  const { permissaoCodes } = useCurrentUser();
  const hasPermission = useCallback((code: string) => {
    // Helpers controlam apenas UI/UX; a segurança definitiva continua no RLS do PostgreSQL.
    return permissaoCodes.includes(code);
  }, [permissaoCodes]);
  const hasAnyPermission = useCallback((codes: string[]) => codes.some((code) => permissaoCodes.includes(code)), [permissaoCodes]);
  const hasAllPermissions = useCallback((codes: string[]) => codes.every((code) => permissaoCodes.includes(code)), [permissaoCodes]);
  return { hasPermission, hasAnyPermission, hasAllPermissions };
}
