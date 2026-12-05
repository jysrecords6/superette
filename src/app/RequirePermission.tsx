import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import type { Action } from '../domain/permissions';
import { useAuth } from './AuthContext';

export function RequirePermission({ action, children }: { action: Action; children: ReactNode }) {
  const { can } = useAuth();
  return can(action) ? <>{children}</> : <Navigate to="/caisse" replace />;
}
