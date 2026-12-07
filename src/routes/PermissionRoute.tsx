import type { ReactNode } from 'react';
import { AccessDeniedScreen } from '@/components/common/AccessDeniedScreen';
import { usePermissions } from '@/hooks/usePermissions';

interface PermissionRouteProps {
  permission: string | string[];
  /** Basta uma das permissões (em vez de todas). */
  any?: boolean;
  children: ReactNode;
}

export function PermissionRoute({ permission, any = false, children }: PermissionRouteProps) {
  const { hasAllPermissions, hasAnyPermission } = usePermissions();
  const required = Array.isArray(permission) ? permission : [permission];

  if (!(any ? hasAnyPermission(required) : hasAllPermissions(required))) return <AccessDeniedScreen mode="unauthorized" />;
  return <>{children}</>;
}
