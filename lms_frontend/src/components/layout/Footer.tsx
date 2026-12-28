import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, GraduationCap } from 'lucide-react';

export const Footer: React.FC = () => (
  <footer className="border-t border-slate-800 bg-[#08152E] text-slate-300">
    <div className="mx-auto grid max-w-7xl gap-10 px-5 py-11 sm:px-8 md:grid-cols-[1.5fr_1fr_1fr] lg:px-10">
      <div className="max-w-sm">
        <Link to="/" className="inline-flex items-center gap-2.5 text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600"><GraduationCap className="h-5 w-5" aria-hidden="true" /></span>
          <span className="text-sm font-extrabold tracking-tight">Money Krishna Education</span>
        </Link>
        <p className="mt-4 text-sm leading-6 text-slate-400">
          A place to build skills, make progress, and keep learning with purpose.
        </p>
      </div>

      <div>
        <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-white">Explore</h2>
        <ul className="mt-4 space-y-3 text-sm">
          <li><Link to="/#platform" className="transition hover:text-white">The platform</Link></li>
          <li><Link to="/#features" className="transition hover:text-white">Learning features</Link></li>
          <li><Link to="/#how-it-works" className="transition hover:text-white">How it works</Link></li>
          <li><Link to="/#audiences" className="transition hover:text-white">For teams</Link></li>
          <li><Link to="/#faq" className="transition hover:text-white">FAQs</Link></li>
          <li><Link to="/#learning" className="transition hover:text-white">Start learning</Link></li>
        </ul>
      </div>

      <div>
        <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-white">Your learning space</h2>
        <p className="mt-4 max-w-xs text-sm leading-6 text-slate-400">Sign in to continue to your courses and learning workspace.</p>
        <Link to="/login" className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-blue-300 transition hover:text-white">
          Sign in <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
    <div className="border-t border-white/10">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
        <p>© {new Date().getFullYear()} Money Krishna Education</p>
        <p>Learn with purpose. Grow with confidence.</p>
      </div>
    </div>
  </footer>
);
