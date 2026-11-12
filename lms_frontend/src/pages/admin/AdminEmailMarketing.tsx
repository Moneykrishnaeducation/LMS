import React, { useState } from 'react';
import { 
  Mail, 
  Search, 
  Plus, 
  Send, 
  Users, 
  Calendar, 
  TrendingUp, 
  CheckCircle2, 
  Clock, 
  Eye, 
  BarChart2
} from 'lucide-react';
import { mockEmailCampaigns } from '../../services/mockData';
import { EmailCampaign } from '../../types';

export const AdminEmailMarketing: React.FC = () => {
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>(mockEmailCampaigns);
  const [search, setSearch] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [newCampaign, setNewCampaign] = useState({
    name: '',
    subject: '',
    audience: 'All Active Learners (14,800)',
    content: ''
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampaign.name || !newCampaign.subject) return;

    const created: EmailCampaign = {
      id: Date.now(),
      name: newCampaign.name,
      subject: newCampaign.subject,
      audience: newCampaign.audience,
      sent_count: 14800,
      open_rate: 0,
      status: 'sent',
      sent_at: new Date().toISOString()
    };

    setCampaigns([created, ...campaigns]);
    setShowNewModal(false);
    setNewCampaign({ name: '', subject: '', audience: 'All Active Learners (14,800)', content: '' });
  };

  const filtered = campaigns.filter(c => 
    c.name.toLowerCase().includes(search.toLowerCase()) || 
    c.subject.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <Mail className="w-3.5 h-3.5" />
            <span>Growth & Learner Outreach</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Email Marketing & Newsletters
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Dispatch promotional blasts, live class webinar alerts, curriculum changelogs, and targeted retention sequences.
          </p>
        </div>

        <button
          onClick={() => setShowNewModal(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Email Campaign</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Emails Dispatched</span>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {campaigns.reduce((acc, c) => acc + c.sent_count, 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">99.8% inbox delivery</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Average Open Rate</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">41.4%</p>
          <span className="text-[11px] text-slate-400 mt-1 block">2x EdTech benchmark</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Click-Through Rate</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">12.8%</p>
          <span className="text-[11px] text-slate-400 mt-1 block">CTA course link clicks</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Unsubscribe Rate</span>
          <p className="text-2xl font-black text-slate-900 mt-1">0.12%</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Zero spam complaints</span>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search campaigns by name, subject..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Campaigns Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Campaign Name</th>
                <th className="px-6 py-3.5">Target Audience</th>
                <th className="px-6 py-3.5">Dispatched</th>
                <th className="px-6 py-3.5">Open Rate</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filtered.map((camp) => (
                <tr key={camp.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-900">{camp.name}</p>
                    <p className="text-[11px] text-slate-400 font-normal line-clamp-1 mt-0.5">
                      Subject: {camp.subject}
                    </p>
                  </td>

                  <td className="px-6 py-4 font-bold text-slate-700">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-[10px]">
                      {camp.audience}
                    </span>
                  </td>

                  <td className="px-6 py-4 font-mono font-bold text-slate-900">
                    {camp.sent_count > 0 ? camp.sent_count.toLocaleString() : '—'}
                  </td>

                  <td className="px-6 py-4 font-bold text-emerald-600">
                    {camp.open_rate > 0 ? `${camp.open_rate}%` : '—'}
                  </td>

                  <td className="px-6 py-4">
                    {camp.status === 'sent' && (
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Dispatched
                      </span>
                    )}
                    {camp.status === 'scheduled' && (
                      <span className="inline-flex items-center gap-1 text-indigo-600 font-bold">
                        <Clock className="w-3.5 h-3.5" />
                        Scheduled
                      </span>
                    )}
                  </td>

                  <td className="px-6 py-4 text-slate-500 text-[11px]">
                    {new Date(camp.sent_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Campaign Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Launch Email Campaign</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Draft and broadcast an email to platform segments.
            </p>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Internal Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. March 2026 Monthly Digest"
                  value={newCampaign.name}
                  onChange={(e) => setNewCampaign({ ...newCampaign, name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Subject Line</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Masterclass this Thursday: Modern Microservices"
                  value={newCampaign.subject}
                  onChange={(e) => setNewCampaign({ ...newCampaign, subject: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Target Audience</label>
                <select
                  value={newCampaign.audience}
                  onChange={(e) => setNewCampaign({ ...newCampaign, audience: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-semibold text-slate-700"
                >
                  <option value="All Active Learners (14,800)">All Active Learners (14,800)</option>
                  <option value="All Instructors (48)">All Instructors (48)</option>
                  <option value="Non-Enrolled Free Leads (4,200)">Non-Enrolled Free Leads (4,200)</option>
                  <option value="Subscribers & Members (2,800)">Subscribers & Members (2,800)</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Message Body / Template</label>
                <textarea
                  rows={4}
                  placeholder="Write message copy..."
                  value={newCampaign.content}
                  onChange={(e) => setNewCampaign({ ...newCampaign, content: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-200 cursor-pointer flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Broadcast</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
