import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { installedAppHome, isAllowedInStandalone, isStandaloneDisplay } from '@/lib/appPaths';

/**
 * Quando o sistema é aberto pelo ícone da tela de início, mantém a navegação
 * dentro do aplicativo aberto: o Portal do Membro ou a área administrativa.
 * No navegador, todo o site continua disponível normalmente.
 */
export function StandaloneScopeGuard() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (isStandaloneDisplay() && !isAllowedInStandalone(pathname)) navigate(installedAppHome(), { replace: true });
  }, [navigate, pathname]);

  return null;
}
