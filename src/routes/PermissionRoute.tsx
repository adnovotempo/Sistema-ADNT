import type { ReactNode } from 'react';
import { AccessDeniedScreen } from '@/components/common/AccessDeniedScreen';
import { usePermissions } from '@/hooks/usePermissions';

interface PermissionRouteProps {
  permission: string | string[];
  children: ReactNode;
}

export function PermissionRoute({ permission, children }: PermissionRouteProps) {
  const { hasAllPermissions } = usePermissions();
  const required = Array.isArray(permission) ? permission : [permission];

  if (!hasAllPermissions(required)) return <AccessDeniedScreen mode="unauthorized" />;
  return <>{children}</>;
}
