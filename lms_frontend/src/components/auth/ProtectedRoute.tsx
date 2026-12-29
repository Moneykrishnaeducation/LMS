import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { RoleType } from '../../types';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: RoleType[];
  requireSuperuser?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles, requireSuperuser = false }) => {
  const { user, role, isSuperuser, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const roleDenied = Boolean(
    isAuthenticated
    && user
    && allowedRoles?.length
    && !allowedRoles.includes(role)
  );

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-2">
          <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (roleDenied) {
    const home = role === 'admin' ? '/admin/dashboard'
      : role === 'staff' || role === 'instructor' ? '/staff/dashboard' : '/student/dashboard';
    return <Navigate to={home} replace />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  if (requireSuperuser && !isSuperuser) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <>{children}</>;
};
