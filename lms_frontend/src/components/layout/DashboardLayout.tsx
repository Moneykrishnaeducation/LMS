import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

export const DashboardLayout: React.FC = () => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  return (
    <div className="lms-workspace min-h-screen flex bg-[#f4f8f5] text-slate-900">
      <a
        href="#workspace-main"
        className="lms-skip-link"
      >
        Skip to main content
      </a>
      <Sidebar
        desktopOpen={desktopSidebarOpen}
        mobileOpen={mobileSidebarOpen}
        onClose={() => setMobileSidebarOpen(false)}
      />
      <div className={`flex-1 flex flex-col min-w-0 w-full transition-[padding] duration-200 ${desktopSidebarOpen ? 'md:pl-64' : 'md:pl-0'}`}>
        <Navbar
          fluid
          onMobileMenuToggle={() => setMobileSidebarOpen((prev) => !prev)}
          isMobileMenuOpen={mobileSidebarOpen}
          onDesktopMenuToggle={() => setDesktopSidebarOpen((prev) => !prev)}
          isDesktopMenuOpen={desktopSidebarOpen}
        />
        <main
          id="workspace-main"
          tabIndex={-1}
          className="lms-workspace-main flex-1 p-4 sm:p-5 lg:p-6 w-full max-w-[1680px] mx-auto min-w-0 outline-none"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
};
