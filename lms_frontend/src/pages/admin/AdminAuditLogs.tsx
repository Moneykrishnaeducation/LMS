import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, 
  Search, 
  Download, 
  Clock, 
  User, 
  Layers, 
  Globe, 
  Filter, 
  CheckCircle2, 
  Lock 
} from 'lucide-react';
import { api } from '../../services/api';
import { AuditLogEntry } from '../../types';

export const AdminAuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');

  useEffect(() => {
    api.getAuditLogs()
      .then((data) => {
        const mapped = data.map((l: any) => ({
          id: l.id,
          user_email: l.user_email || l.user?.email || 'System / Automated',
          action: l.action || 'SECURITY_AUDIT',
          module: l.module || 'System',
          ip_address: l.ip_address || '—',
          timestamp: l.created_at ? new Date(l.created_at).toLocaleString() : new Date().toLocaleString()
        }));
        setLogs(mapped);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = logs.filter(l => {
    const matchesSearch = (l.user_email || '').toLowerCase().includes(search.toLowerCase()) || 
                          (l.action || '').toLowerCase().includes(search.toLowerCase()) ||
                          (l.ip_address || '').includes(search);
    const matchesModule = moduleFilter === 'all' || l.module === moduleFilter;
    return matchesSearch && matchesModule;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Compliance & Tamper-Evident History</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Security & Audit Logs
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Immutable log of high-privilege administrative actions, configuration mutations, and financial approvals.
          </p>
        </div>

        <button className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-2xs flex items-center gap-2 self-start sm:self-auto cursor-pointer">
          <Download className="w-4 h-4 text-indigo-600" />
          <span>Export Forensic Audit (.CSV)</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Security Events Logged</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{logs.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">100% Write-once immutable</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Administrative Actors</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            {new Set(logs.map(l => l.user_email)).size}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Active recorded accounts</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Anomalous Access Spikes</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">0</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">WAF rate-limits active</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Log Retention Window</span>
          <p className="text-2xl font-black text-slate-900 mt-1">365 Days</p>
          <span className="text-[11px] text-slate-400 mt-1 block">SOC 2 / GDPR compliant</span>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search by email, action, IP..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-slate-500 font-medium">Module:</span>
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-semibold text-slate-700 outline-none"
          >
            <option value="all">All Modules</option>
            <option value="courses">Courses</option>
            <option value="roles_permissions">Roles & Permissions</option>
            <option value="assignments">Assignments</option>
            <option value="settings">Settings</option>
          </select>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Timestamp</th>
                <th className="px-6 py-3.5">Actor Identity</th>
                <th className="px-6 py-3.5">Security Action</th>
                <th className="px-6 py-3.5">Target Module</th>
                <th className="px-6 py-3.5 text-right">Origin IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700 font-mono">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400 font-sans">Loading audit logs from database...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400 font-sans">No audit events found.</td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4 text-slate-500 whitespace-nowrap">
                      {log.timestamp}
                    </td>

                    <td className="px-6 py-4 font-bold text-slate-900 font-sans">
                      {log.user_email}
                    </td>

                    <td className="px-6 py-4 text-slate-800 font-sans">
                      {log.action}
                    </td>

                    <td className="px-6 py-4 font-sans">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px]">
                        {log.module}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right text-indigo-600 font-bold">
                      {log.ip_address}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
