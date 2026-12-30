import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { useAuth } from '../../context/AuthContext';

export const MainLayout: React.FC = () => {
  const { pathname } = useLocation();
  const { isAuthenticated, isLoading } = useAuth();
  const isPasswordSetup = pathname === '/set-password';
  const hideHeader = pathname === '/login' || isPasswordSetup;
  const hideFooter = pathname === '/login' || isPasswordSetup;
  const isCertificateVerification = pathname === '/certificates/verify' || pathname.startsWith('/certificates/verify/');

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white" aria-label="Loading page" />
    );
  }

  if (!isAuthenticated && pathname !== '/' && pathname !== '/login' && !isPasswordSetup && !isCertificateVerification) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {!hideHeader && <Navbar disableRemoteData={pathname === '/' || pathname === '/login'} />}
      <main className="flex-1">
        <Outlet />
      </main>
      {!hideFooter && <Footer />}
    </div>
  );
};
