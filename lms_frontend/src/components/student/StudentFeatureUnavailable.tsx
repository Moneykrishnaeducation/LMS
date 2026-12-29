import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Info } from 'lucide-react';

export const StudentFeatureUnavailable: React.FC<{ title: string; description: string }> = ({ title, description }) => (
  <section className="mx-auto max-w-3xl space-y-5 pb-10">
    <header>
      <p className="text-xs font-bold uppercase tracking-wider text-teal-800">Student workspace</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
    </header>
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><Info className="h-5 w-5" /></span>
      <h2 className="mt-4 text-lg font-semibold text-slate-900">Currently unavailable</h2>
      <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">{description}</p>
      <Link to="/courses" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">
        Browse courses <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  </section>
);
