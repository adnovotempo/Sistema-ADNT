import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MEMBER_APP_PATH, isAllowedInStandalone, isStandaloneDisplay } from '@/lib/appPaths';

/**
 * Quando o sistema é aberto pelo ícone da tela de início, mantém a navegação
 * dentro do Portal do Membro. O site público e o painel administrativo
 * continuam disponíveis normalmente pelo navegador.
 */
export function StandaloneScopeGuard() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (isStandaloneDisplay() && !isAllowedInStandalone(pathname)) navigate(MEMBER_APP_PATH, { replace: true });
  }, [navigate, pathname]);

  return null;
}
