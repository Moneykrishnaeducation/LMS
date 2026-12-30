import React, { useState, useEffect } from 'react';
import {
  Mail,
  Search,
  Plus,
  Send,
  Loader2,
} from 'lucide-react';
import { api } from '../../../services/api';
import { EmailCampaign } from '../../../types';
import { AdminModal, AdminSectionHeader, AdminToast, AdminToastMessage } from '../../../components/admin';

export const AdminEmailMarketing: React.FC = () => {
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingCampaign, setSendingCampaign] = useState<EmailCampaign | null>(null);
  const [sendAudience, setSendAudience] = useState<'all' | 'students' | 'staff' | 'custom'>('students');
  const [sendCustomEmails, setSendCustomEmails] = useState('');
  const [dispatching, setDispatching] = useState(false);
  const [toast, setToast] = useState<AdminToastMessage | null>(null);
  const [newCampaign, setNewCampaign] = useState({
    name: '',
    subject: '',
    audience: 'All Active Learners',
    content: '',
  });

  const showToast = (next: AdminToastMessage) => {
    setToast(next);
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadCampaigns = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const data = await api.getCampaigns();
      const mapped = data.map((c: any) => ({
        id: c.id,
        name: c.campaign_name || c.name || 'Campaign',
        subject: c.subject || 'Platform Announcement',
        audience: c.audience_type || c.audience || 'All Active Learners',
        sent_count: Number(c.sent_count) || (c.recipients ? c.recipients.length : 0),
        open_rate: Number(c.open_rate) || 0,
        status: c.status || 'draft',
        sent_at: c.sent_at || c.created_at || new Date().toISOString(),
      }));
      setCampaigns(mapped);
    } catch {
      setCampaigns([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCampaigns();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampaign.name.trim() || !newCampaign.subject.trim() || saving) return;

    setSaving(true);
    try {
      const created = await api.createCampaign({
        campaign_name: newCampaign.name.trim(),
        subject: newCampaign.subject.trim(),
        email_content: newCampaign.content || 'Content update',
        audience_type: newCampaign.audience,
        status: 'draft',
      } as any);
      if (!created) {
        showToast({ type: 'error', title: 'Save failed', message: 'Could not save campaign draft.' });
        return;
      }
      await loadCampaigns();
      setShowNewModal(false);
      setNewCampaign({ name: '', subject: '', audience: 'All Active Learners', content: '' });
      showToast({ type: 'success', message: 'Campaign draft saved.' });
    } catch {
      showToast({ type: 'error', title: 'Save failed', message: 'Unable to save campaign draft.' });
    } finally {
      setSaving(false);
    }
  };

  const filtered = campaigns.filter(
    (c) =>
      (c.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (c.subject || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      <AdminSectionHeader
        eyebrow="Growth & outreach"
        title="Email marketing & newsletters"
        description="Prepare campaign drafts for future dispatch."
        actions={
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New draft campaign</span>
          </button>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total campaigns</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{campaigns.length}</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Saved records</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Drafts</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {campaigns.filter((c) => c.status === 'draft').length}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Ready for integration</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Dispatched</span>
          <p className="text-2xl font-bold text-teal-700 mt-1">
            {campaigns.reduce((acc, c) => acc + (c.sent_count || 0), 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Recorded recipients</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Average open rate</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {campaigns.some((c) => Number(c.open_rate) > 0)
              ? `${(campaigns.reduce((acc, c) => acc + Number(c.open_rate || 0), 0) / campaigns.length).toFixed(1)}%`
              : '—'}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Pending delivery tracking</span>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <label htmlFor="admin-campaign-search" className="sr-only">Search email campaigns</label>
          <input aria-label="Search campaigns by name or subject"
            id="admin-campaign-search"
            type="search"
            placeholder="Search campaigns by name or subject..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-9 pr-4 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" aria-hidden="true" />
        </div>
      </div>

      {/* Campaigns Table & Mobile Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Mobile Cards */}
        <div className="space-y-3 p-3 lg:hidden">
          {loading ? (
            <p className="py-8 text-center text-xs text-slate-500">Loading email campaigns...</p>
          ) : loadError ? (
            <div className="py-8 text-center">
              <p className="text-sm font-semibold text-slate-700">Could not load campaigns</p>
              <button
                type="button"
                onClick={loadCampaigns}
                className="mt-3 inline-flex min-h-9 items-center rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Retry
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              <Mail className="w-8 h-8 mx-auto mb-2 text-slate-300" aria-hidden="true" />
              <p className="text-xs font-medium">No campaigns found. Click &ldquo;New draft campaign&rdquo; to create one.</p>
            </div>
          ) : (
            filtered.map((camp) => (
              <article key={camp.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-slate-900">{camp.name}</h3>
                    <p className="line-clamp-1 text-xs text-slate-500 mt-0.5">Subject: {camp.subject}</p>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-full font-bold text-[10px] border ${
                      camp.status === 'sent'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {camp.status.toUpperCase()}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold text-[10px]">
                    {camp.audience}
                  </span>
                  <span className="font-mono font-semibold text-slate-800">
                    {(camp.sent_count || 0).toLocaleString()} dispatched
                  </span>
                  <span className="text-slate-400">&bull;</span>
                  <span className="font-semibold text-slate-700">
                    Open rate: {Number(camp.open_rate) > 0 ? `${camp.open_rate}%` : '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  <span>{new Date(camp.sent_at).toLocaleDateString()}</span>
                  <button
                    type="button"
                    onClick={() => { setSendingCampaign(camp); setSendAudience('students'); setSendCustomEmails(''); }}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800 cursor-pointer"
                  >
                    <Send className="w-3 h-3" /> Send
                  </button>
                </div>
              </article>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-5 py-3.5">Campaign name</th>
                <th className="px-5 py-3.5">Audience</th>
                <th className="px-5 py-3.5">Dispatched</th>
                <th className="px-5 py-3.5">Open rate</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">Loading email campaigns...</td>
                </tr>
              ) : loadError ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center">
                    <p className="text-sm font-semibold text-slate-700">Could not load campaigns</p>
                    <button
                      type="button"
                      onClick={loadCampaigns}
                      className="mt-3 inline-flex min-h-9 items-center rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    <Mail className="w-8 h-8 mx-auto mb-2 text-slate-300" aria-hidden="true" />
                    <p className="text-xs font-medium">No campaigns found. Click &ldquo;New draft campaign&rdquo; to create one.</p>
                  </td>
                </tr>
              ) : (
                filtered.map((camp) => (
                  <tr key={camp.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{camp.name}</p>
                      <p className="text-[11px] text-slate-400 font-normal line-clamp-1 mt-0.5">
                        Subject: {camp.subject}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold text-[10px]">
                        {camp.audience}
                      </span>
                    </td>

                    <td className="px-5 py-4 font-mono font-semibold text-slate-900">
                      {(camp.sent_count || 0).toLocaleString()}
                    </td>

                    <td className="px-5 py-4 font-semibold text-slate-700">
                      {Number(camp.open_rate) > 0 ? `${camp.open_rate}%` : '—'}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full font-bold text-[10px] border ${
                          camp.status === 'sent'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {camp.status.toUpperCase()}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-slate-500 whitespace-nowrap">
                      {new Date(camp.sent_at).toLocaleDateString()}
                    </td>

                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => { setSendingCampaign(camp); setSendAudience('students'); setSendCustomEmails(''); }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800 cursor-pointer"
                      >
                        <Send className="w-3 h-3" /> Send
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Campaign Modal */}
      <AdminModal
        open={showNewModal}
        onClose={() => setShowNewModal(false)}
        closeDisabled={saving}
        title="New email campaign draft"
        description="Save a draft campaign. Sending and scheduling are not connected yet."
        titleId="new-campaign-modal-title"
        footer={
          <>
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowNewModal(false)}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-campaign-form"
              disabled={saving}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Send className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{saving ? 'Saving…' : 'Save draft'}</span>
            </button>
          </>
        }
      >
        <form id="new-campaign-form" onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="camp-name" className="text-xs font-semibold text-slate-700">Campaign name</label>
            <input
              id="camp-name"
              type="text"
              required
              placeholder="e.g. Q1 Architecture Launch"
              value={newCampaign.name}
              onChange={(e) => setNewCampaign({ ...newCampaign, name: e.target.value })}
              className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div>
            <label htmlFor="camp-subject" className="text-xs font-semibold text-slate-700">Subject line</label>
            <input
              id="camp-subject"
              type="text"
              required
              placeholder="e.g. New courses now available"
              value={newCampaign.subject}
              onChange={(e) => setNewCampaign({ ...newCampaign, subject: e.target.value })}
              className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div>
            <label htmlFor="camp-audience" className="text-xs font-semibold text-slate-700">Target audience</label>
            <select
              id="camp-audience"
              value={newCampaign.audience}
              onChange={(e) => setNewCampaign({ ...newCampaign, audience: e.target.value })}
              className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-medium text-slate-700"
            >
              <option value="All Active Learners">All Active Learners</option>
              <option value="Enrolled in Bootcamps">Enrolled in Bootcamps Only</option>
              <option value="Unenrolled Prospects">Free &amp; Inactive Leads</option>
              <option value="Enterprise Team Members">Enterprise License Holders</option>
            </select>
          </div>

          <div>
            <label htmlFor="camp-content" className="text-xs font-semibold text-slate-700">Email content</label>
            <textarea
              id="camp-content"
              rows={5}
              placeholder="Write message copy..."
              value={newCampaign.content}
              onChange={(e) => setNewCampaign({ ...newCampaign, content: e.target.value })}
              className="w-full mt-1.5 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={Boolean(sendingCampaign)}
        onClose={() => !dispatching && setSendingCampaign(null)}
        title={`Send: ${sendingCampaign?.name || 'Campaign'}`}
        footer={
          <>
            <button
              type="button"
              disabled={dispatching}
              onClick={() => setSendingCampaign(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={dispatching || (sendAudience === 'custom' && !sendCustomEmails.trim())}
              onClick={async () => {
                if (!sendingCampaign) return;
                setDispatching(true);
                const res = await api.sendCampaign(sendingCampaign.id, {
                  audience: sendAudience,
                  emails: sendAudience === 'custom' ? sendCustomEmails : undefined,
                });
                setDispatching(false);
                if (!res) {
                  showToast({ type: 'error', title: 'Send failed', message: 'Could not dispatch emails. Check SMTP settings or recipients.' });
                  return;
                }
                const firstErr = res.errors?.[0]?.error;
                showToast({
                  type: res.failed_count > 0 ? 'warning' : 'success',
                  title: 'Emails dispatched',
                  message: `Sent ${res.sent_count} of ${res.total_recipients} email(s).${res.failed_count > 0 ? ` ${res.failed_count} failed${firstErr ? `: ${firstErr}` : '.'}` : ''}`,
                });
                setSendingCampaign(null);
                loadCampaigns();
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              {dispatching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              <span>{dispatching ? 'Sending…' : 'Send now'}</span>
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="send-audience-select" className="text-xs font-semibold text-slate-700">Select recipients</label>
            <select
              id="send-audience-select"
              value={sendAudience}
              onChange={(e) => setSendAudience(e.target.value as 'all' | 'students' | 'staff' | 'custom')}
              className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-medium text-slate-700"
            >
              <option value="students">Students Only</option>
              <option value="staff">Staff Only</option>
              <option value="all">All Active Users</option>
              <option value="custom">Custom Email Addresses</option>
            </select>
          </div>
          {sendAudience === 'custom' && (
            <div>
              <label htmlFor="send-custom-emails" className="text-xs font-semibold text-slate-700">Recipient emails (comma-separated)</label>
              <textarea
                id="send-custom-emails"
                rows={3}
                placeholder="user1@example.com, user2@example.com"
                value={sendCustomEmails}
                onChange={(e) => setSendCustomEmails(e.target.value)}
                className="w-full mt-1.5 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600"
              />
            </div>
          )}
        </div>
      </AdminModal>
    </div>
  );
};
