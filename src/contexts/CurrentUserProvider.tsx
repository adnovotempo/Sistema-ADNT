import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import {
  ensurePrincipalAdministratorAccess,
  getPermissoesUsuario,
  getUsuarioSistema,
  PRINCIPAL_ADMIN_EMAIL,
} from '@/services/usuarios';
import type { CurrentUserContextValue, Permissao, UsuarioSistema } from '@/types/usuario';

export const CurrentUserContext = createContext<CurrentUserContextValue | undefined>(undefined);

export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const { status, session } = useAuth();
  const [usuario, setUsuario] = useState<UsuarioSistema | null>(null);
  const [permissoes, setPermissoes] = useState<Permissao[]>([]);
  const [permissaoCodes, setPermissaoCodes] = useState<string[]>([]);
  const [accessStatus, setAccessStatus] = useState<CurrentUserContextValue['accessStatus']>('idle');
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const clear = useCallback(() => {
    setUsuario(null);
    setPermissoes([]);
    setPermissaoCodes([]);
    setResolvedUserId(null);
    setError(null);
  }, []);

  const load = useCallback(async () => {
    const currentUserId = session?.user.id;
    if (status !== 'authenticated' || !currentUserId) {
      requestId.current += 1;
      clear();
      setAccessStatus('idle');
      return;
    }

    const currentRequest = ++requestId.current;
    setUsuario(null);
    setPermissoes([]);
    setPermissaoCodes([]);
    setResolvedUserId(null);
    setError(null);
    setAccessStatus('loading');

    try {
      if (session?.user.email?.trim().toLowerCase() === PRINCIPAL_ADMIN_EMAIL) {
        await ensurePrincipalAdministratorAccess();
        if (requestId.current !== currentRequest || session?.user.id !== currentUserId) return;
      }

      const profile = await getUsuarioSistema(currentUserId);
      if (requestId.current !== currentRequest || session?.user.id !== currentUserId) return;
      if (!profile || !profile.ativo) {
        setAccessStatus('unauthorized');
        setResolvedUserId(currentUserId);
        return;
      }

      const loadedPermissions = await getPermissoesUsuario(currentUserId);
      if (requestId.current !== currentRequest || session?.user.id !== currentUserId) return;

      const loadedCodes = loadedPermissions.map((permission) => permission.codigo);
      setUsuario(profile);
      setPermissoes(loadedPermissions);
      setPermissaoCodes(loadedCodes);
      setResolvedUserId(currentUserId);
      setAccessStatus('authorized');
    } catch {
      if (requestId.current !== currentRequest || session?.user.id !== currentUserId) return;
      setError('Não foi possível verificar sua autorização administrativa.');
      setResolvedUserId(currentUserId);
      setAccessStatus('error');
    }
  }, [clear, session, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const value = useMemo<CurrentUserContextValue>(
    () => ({
      usuario,
      permissoes,
      permissaoCodes,
      accessStatus,
      resolvedUserId,
      error,
      refresh: load,
    }),
    [accessStatus, error, load, permissaoCodes, permissoes, resolvedUserId, usuario],
  );

  return <CurrentUserContext.Provider value={value}>{children}</CurrentUserContext.Provider>;
}
