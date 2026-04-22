import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth, type UserRole } from '../contexts/AuthContext';

interface RouteGuardProps {
  /** Roles permitted to access this route. Empty = any authenticated user. */
  allowedRoles?: UserRole[];
  children: ReactNode;
}

/**
 * Wraps a route element. Redirects unauthenticated users to /login.
 * Redirects authenticated users without the required role to /unauthorized.
 */
export function RouteGuard({ allowedRoles, children }: RouteGuardProps) {
  const { user, isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && user && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
}
