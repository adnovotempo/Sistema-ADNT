import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import { useAuth } from '@/hooks/useAuth';
import { useMember } from '@/hooks/useMember';

export function MemberProtectedRoute({ children }: { children: ReactNode }) {
  const { status, session } = useAuth();
  const { accessStatus, resolvedUserId } = useMember();
  const location = useLocation();

  if (status === 'loading') return <LoadingScreen message="Verificando autenticação..." />;
  if (status !== 'authenticated' || !session) {
    return <Navigate to="/membro/login" replace state={{ from: location.pathname }} />;
  }

  if (accessStatus === 'idle' || accessStatus === 'loading' || resolvedUserId !== session.user.id) {
    return <LoadingScreen message="Carregando seu portal..." />;
  }

  if (accessStatus !== 'authorized') {
    return <Navigate to="/membro/login" replace state={{ memberAccessDenied: true }} />;
  }

  return <>{children}</>;
}
