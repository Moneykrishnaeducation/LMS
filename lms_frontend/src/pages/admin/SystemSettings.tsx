import React, { useState } from 'react';
import { Sliders, Server, Shield, Database, Save, CheckCircle2 } from 'lucide-react';

export const SystemSettings: React.FC = () => {
  const [platformName, setPlatformName] = useState('Money Krishna Education Platform');
  const [supportEmail, setSupportEmail] = useState('support@moneykrishnaeducation.com');
  const [defaultCurrency, setDefaultCurrency] = useState('USD ($)');
  const [allowRegistration, setAllowRegistration] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-8 max-w-4xl pb-12">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          System Settings & Platform Architecture
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Configure platform parameters, view database schema health, and manage security audit policies.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* General Settings */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-sm">General Platform Configuration</h3>
          </div>

          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Platform Brand Name</label>
              <input
                type="text"
                value={platformName}
                onChange={(e) => setPlatformName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700">Support Contact Email</label>
              <input
                type="email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700">Default Currency</label>
              <select
                value={defaultCurrency}
                onChange={(e) => setDefaultCurrency(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
              >
                <option value="USD ($)">USD ($)</option>
                <option value="EUR (€)">EUR (€)</option>
                <option value="GBP (£)">GBP (£)</option>
              </select>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="font-bold text-slate-700">Public Registration Open</span>
              <input
                type="checkbox"
                checked={allowRegistration}
                onChange={(e) => setAllowRegistration(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-200 transition-all flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>Save System Settings</span>
            </button>

            {saved && (
              <p className="text-xs text-emerald-600 font-bold text-center flex items-center justify-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                Settings saved successfully!
              </p>
            )}
          </form>
        </div>

        {/* Database & Environment Status */}
        <div className="space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Database className="w-4 h-4 text-purple-600" />
              <h3 className="font-bold text-slate-900 text-sm">PostgreSQL Database Schema</h3>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl">
                <span className="text-slate-500">Database Engine</span>
                <span className="font-mono font-bold text-slate-800">PostgreSQL 16 (psycopg2)</span>
              </div>
              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl">
                <span className="text-slate-500">Total Migrated Tables</span>
                <span className="font-mono font-bold text-emerald-600">66 Core Tables</span>
              </div>
              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl">
                <span className="text-slate-500">Modular Django Apps</span>
                <span className="font-mono font-bold text-slate-800">29 Apps Active</span>
              </div>
              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl">
                <span className="text-slate-500">JWT Token Rotation</span>
                <span className="font-mono font-bold text-emerald-600">Enabled (60 min expiry)</span>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-3">
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Recent System Audit Events</h4>
            <div className="space-y-2 text-[11px] text-slate-600">
              <div className="p-2 rounded-lg bg-slate-50 flex items-center justify-between">
                <span>User login (admin@zenler.io)</span>
                <span className="text-slate-400">Just now</span>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 flex items-center justify-between">
                <span>Course published (Full-Stack React & Django)</span>
                <span className="text-slate-400">1 hour ago</span>
              </div>
              <div className="p-2 rounded-lg bg-slate-50 flex items-center justify-between">
                <span>Certificate ZEN-2026-89410A verified</span>
                <span className="text-slate-400">3 hours ago</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
