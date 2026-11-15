import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AccessDeniedScreen } from '@/components/common/AccessDeniedScreen';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import { useAuth } from '@/hooks/useAuth';
import { useCurrentUser } from '@/hooks/useCurrentUser';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { status, session } = useAuth();
  const { accessStatus, refresh, resolvedUserId } = useCurrentUser();

  if (status === 'loading') {
    return <LoadingScreen message="Verificando autenticação..." />;
  }

  if (status === 'unauthenticated' || !session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (
    accessStatus === 'idle' ||
    accessStatus === 'loading' ||
    resolvedUserId !== session.user.id
  ) {
    return <LoadingScreen message="Verificando autorização..." />;
  }

  if (accessStatus === 'authorized') {
    return <>{children}</>;
  }

  if (accessStatus === 'error') {
    return <AccessDeniedScreen mode="error" onRetry={() => void refresh()} />;
  }

  return <AccessDeniedScreen mode="unauthorized" />;
}
