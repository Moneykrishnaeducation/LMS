import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { RoleType } from '../../types';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: RoleType[];
  requireSuperuser?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles, requireSuperuser = false }) => {
  const { user, role, isSuperuser, isAuthenticated, isLoading, logout } = useAuth();
  const roleDenied = Boolean(
    isAuthenticated
    && user
    && allowedRoles?.length
    && !allowedRoles.includes(role)
  );

  useEffect(() => {
    if (roleDenied) {
      logout();
    }
  }, [roleDenied, logout]);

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
    return <Navigate to="/login" replace />;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/" replace />;
  }

  if (requireSuperuser && !isSuperuser) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return <>{children}</>;
};
