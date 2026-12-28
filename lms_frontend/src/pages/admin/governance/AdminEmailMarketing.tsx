import React, { useState, useEffect } from 'react';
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
import { api } from '../../../services/api';
import { EmailCampaign } from '../../../types';

export const AdminEmailMarketing: React.FC = () => {
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [newCampaign, setNewCampaign] = useState({
    name: '',
    subject: '',
    audience: 'All Active Learners',
    content: ''
  });

  const loadCampaigns = () => {
    api.getCampaigns()
      .then((data) => {
        const mapped = data.map((c: any) => ({
          id: c.id,
          name: c.campaign_name || c.name || 'Campaign',
          subject: c.subject || 'Platform Announcement',
          audience: c.audience_type || c.audience || 'All Active Learners',
          sent_count: Number(c.sent_count) || (c.recipients ? c.recipients.length : 0),
          open_rate: Number(c.open_rate) || 0,
          status: c.status || 'draft',
          sent_at: c.sent_at || c.created_at || new Date().toISOString()
        }));
        setCampaigns(mapped);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCampaigns();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampaign.name || !newCampaign.subject) return;

    const created = await api.createCampaign({
      campaign_name: newCampaign.name,
      subject: newCampaign.subject,
      email_content: newCampaign.content || 'Content update',
      audience_type: newCampaign.audience,
      status: 'draft',
    } as any);
    if (!created) return;

    loadCampaigns();
    setShowNewModal(false);
    setNewCampaign({ name: '', subject: '', audience: 'All Active Learners', content: '' });
  };

  const filtered = campaigns.filter(c => 
    (c.name || '').toLowerCase().includes(search.toLowerCase()) || 
    (c.subject || '').toLowerCase().includes(search.toLowerCase())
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
            Prepare campaign drafts. Email sending, scheduling, and delivery analytics require a mail-service integration.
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
            {campaigns.reduce((acc, c) => acc + (c.sent_count || 0), 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Draft recipient targeting; no mail sent</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Average Open Rate</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {campaigns.length > 0
              ? (campaigns.reduce((acc, c) => acc + Number(c.open_rate || 0), 0) / campaigns.length).toFixed(1)
              : '0.0'}%
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Not available until delivery tracking is integrated</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Active Campaigns</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            {campaigns.filter(c => c.status === 'sent').length}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Campaigns marked as sent by an integration</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Campaigns</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{campaigns.length}</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Saved campaign records</span>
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
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">Loading email campaigns from database...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">No campaigns found. Click "New Email Campaign" to create one.</td>
                </tr>
              ) : (
                filtered.map((camp) => (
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
                      {(camp.sent_count || 0).toLocaleString()}
                    </td>

                    <td className="px-6 py-4 font-bold text-emerald-600">
                      {camp.open_rate}%
                    </td>

                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px] border border-emerald-200">
                        {camp.status.toUpperCase()}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-slate-500 whitespace-nowrap">
                      {new Date(camp.sent_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Campaign Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">New Email Campaign</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Save a draft campaign. Sending and scheduling are not connected yet.
            </p>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Internal Campaign Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Q1 Architecture Launch"
                  value={newCampaign.name}
                  onChange={(e) => setNewCampaign({ ...newCampaign, name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Email Subject Line</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 🚀 Master Django & AI Architecture in 2026"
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
                  <option value="Enrolled in Bootcamps">Enrolled in Bootcamps Only</option>
                  <option value="Unenrolled Prospects">Free & Inactive Leads</option>
                  <option value="Enterprise Team Members">Enterprise License Holders</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Email Markdown Content</label>
                <textarea
                  rows={5}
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
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Save Draft</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
