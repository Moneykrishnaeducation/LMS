import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

export const DashboardLayout: React.FC = () => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <div className="lms-workspace min-h-screen flex flex-col text-slate-900">
      <a
        href="#workspace-main"
        className="lms-skip-link"
      >
        Skip to main content
      </a>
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
          <main
            id="workspace-main"
            tabIndex={-1}
            className="lms-workspace-main flex-1 p-4 sm:p-6 lg:p-8 w-full max-w-[1680px] mx-auto min-w-0 outline-none"
          >
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};
