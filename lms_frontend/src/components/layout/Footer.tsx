import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, ShieldCheck, Heart } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-slate-900 text-slate-400 text-xs border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          
          {/* Brand info */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-white font-bold text-lg">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
                <GraduationCap className="w-5 h-5" />
              </div>
              <span>Money Krishna Education</span>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed">
              Enterprise-grade Learning Management System with full Client, Staff, and Admin panels powered by Django REST Framework and React.
            </p>
            <div className="flex items-center gap-2 text-emerald-400 font-semibold text-[11px]">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
              All 29 Core Services Operational
            </div>
          </div>

          {/* Quick links */}
          <div>
            <h4 className="text-white font-semibold mb-3 text-xs uppercase tracking-wider">Learning Modules</h4>
            <ul className="space-y-2">
              <li><Link to="/courses" className="hover:text-white transition-colors">Course Catalog</Link></li>
              <li><Link to="/reviews" className="hover:text-white transition-colors">Community Reviews</Link></li>
              <li><Link to="/live-classes" className="hover:text-white transition-colors">Live Interactive Webinars</Link></li>
              <li><Link to="/student/certificates" className="hover:text-white transition-colors">Verifiable Certificates</Link></li>
              <li><Link to="/courses?category=ai-ml" className="hover:text-white transition-colors">Generative AI & Data</Link></li>
            </ul>
          </div>

          {/* Panels */}
          <div>
            <h4 className="text-white font-semibold mb-3 text-xs uppercase tracking-wider">Enterprise Panels</h4>
            <ul className="space-y-2">
              <li><Link to="/student/dashboard" className="hover:text-white transition-colors">Student & Learner Panel</Link></li>
              <li><Link to="/instructor/dashboard" className="hover:text-white transition-colors">Instructor Course Studio</Link></li>
              <li><Link to="/admin/dashboard" className="hover:text-white transition-colors">Super Admin Control Center</Link></li>
              <li><Link to="/admin/financials" className="hover:text-white transition-colors">Payments & Monetization</Link></li>
            </ul>
          </div>

          {/* Technology stack */}
          <div>
            <h4 className="text-white font-semibold mb-3 text-xs uppercase tracking-wider">System Architecture</h4>
            <ul className="space-y-2 text-slate-400">
              <li>Backend: Django 5.x & DRF</li>
              <li>Auth: SimpleJWT Bearer Authentication</li>
              <li>Database: PostgreSQL 66 Tables</li>
              <li>Frontend: React 19, TypeScript & Tailwind</li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px]">
          <p>© {new Date().getFullYear()} Money Krishna Education. Production Ready.</p>
          <div className="flex items-center gap-1 text-slate-500">
            <span>Crafted with</span>
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
            <span>for enterprise online education</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
