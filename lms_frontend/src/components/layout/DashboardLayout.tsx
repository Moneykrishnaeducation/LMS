import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

export const DashboardLayout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar fluid />
      <div className="flex-1 flex w-full">
        <Sidebar />
        <div className="flex-1 md:pl-64 flex flex-col min-w-0 w-full">
          <main className="flex-1 p-4 sm:p-6 lg:p-8 w-full max-w-[1600px] mx-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};
