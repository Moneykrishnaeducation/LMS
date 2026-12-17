import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

export const DashboardLayout: React.FC = () => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 overflow-x-clip">
      <Navbar
        fluid
        onMobileMenuToggle={() => setMobileSidebarOpen((prev) => !prev)}
        isMobileMenuOpen={mobileSidebarOpen}
      />
      <div className="flex-1 flex w-full min-w-0">
        <Sidebar
          mobileOpen={mobileSidebarOpen}
          onClose={() => setMobileSidebarOpen(false)}
        />
        <div className="flex-1 md:pl-64 flex flex-col min-w-0 w-full">
          <main className="flex-1 p-3.5 sm:p-6 lg:p-8 w-full max-w-[1600px] mx-auto min-w-0">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};
