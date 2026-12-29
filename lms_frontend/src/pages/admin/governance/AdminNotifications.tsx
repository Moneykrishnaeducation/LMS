import React, { useState, useEffect } from 'react';
import {
  Bell,
  Search,
  Plus,
  AlertTriangle,
  Info,
  CheckCircle,
  ShieldAlert,
  Trash2,
  Send,
  Loader2,
} from 'lucide-react';
import { api, apiClient } from '../../../services/api';
import { SystemNotification } from '../../../types';
import {
  AdminConfirmDialog,
  AdminModal,
  AdminSectionHeader,
  AdminToast,
  AdminToastMessage,
} from '../../../components/admin';

const normalizeNotificationType = (raw?: string): SystemNotification['type'] => {
  if (raw === 'warning' || raw === 'alert' || raw === 'success') return raw;
  return 'info';
};

const isHtmlFallbackResponse = (res: { data: unknown; headers?: any }): boolean => {
  const headerVal =
    typeof res.headers?.get === 'function'
      ? res.headers.get('content-type')
      : res.headers?.['content-type'] ?? res.headers?.['Content-Type'];
  const contentType = String(headerVal ?? '').toLowerCase();
  return contentType.includes('text/html') || typeof res.data === 'string';
};

export const AdminNotifications: React.FC = () => {
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [endpointUnavailable, setEndpointUnavailable] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingNotif, setDeletingNotif] = useState<SystemNotification | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<AdminToastMessage | null>(null);
  const [newNotif, setNewNotif] = useState({
    title: '',
    message: '',
    target_group: 'Student',
    type: 'info' as SystemNotification['type'],
  });

  const showToast = (next: AdminToastMessage) => {
    setToast(next);
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadNotifications = async () => {
    setLoading(true);
    setEndpointUnavailable(false);
    setLoadError(false);
    try {
      const res = await apiClient.get('/admin/notifications/');
      if (isHtmlFallbackResponse(res)) {
        setNotifications([]);
        setEndpointUnavailable(true);
        return;
      }
      const raw = res.data;
      const data = Array.isArray(raw)
        ? raw.filter((item: any) => item != null && typeof item === 'object')
        : raw && typeof raw === 'object' && Array.isArray(raw.results)
          ? raw.results.filter((item: any) => item != null && typeof item === 'object')
          : [];
      const mapped = data.map((n: any) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        target_group: n.audience
          ? n.audience.charAt(0).toUpperCase() + n.audience.slice(1)
          : n.target_group || 'Student',
        type: normalizeNotificationType(n.notification_type),
        created_at: n.created_at || new Date().toISOString(),
      }));
      setNotifications(mapped);
    } catch (err: any) {
      setNotifications([]);
      if (err?.response?.status === 404) {
        setEndpointUnavailable(true);
      } else {
        setLoadError(true);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleConfirmDelete = async () => {
    if (!deletingNotif || deleting) return;
    setDeleting(true);
    try {
      const deleted = await api.deleteNotification(deletingNotif.id);
      if (!deleted) {
        showToast({ type: 'error', title: 'Delete failed', message: 'Could not dismiss this broadcast. Please try again.' });
        return;
      }
      setNotifications((prev) => prev.filter((n) => n.id !== deletingNotif.id));
      showToast({ type: 'success', message: `Removed broadcast "${deletingNotif.title}".` });
      setDeletingNotif(null);
    } catch {
      showToast({ type: 'error', title: 'Delete failed', message: 'Unable to dismiss this broadcast.' });
    } finally {
      setDeleting(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNotif.title.trim() || !newNotif.message.trim() || submitting) return;

    setSubmitting(true);
    try {
      const created = await api.createNotification({
        title: newNotif.title.trim(),
        message: newNotif.message.trim(),
        notification_type: newNotif.type,
        reference_type: newNotif.target_group,
      } as any);
      if (!created) {
        showToast({ type: 'error', title: 'Send failed', message: 'Could not dispatch notification. Please try again.' });
        return;
      }
      await loadNotifications();
      setShowAddModal(false);
      setNewNotif({ title: '', message: '', target_group: 'Student', type: 'info' });
      showToast({ type: 'success', message: 'Broadcast notification sent.' });
    } catch {
      showToast({ type: 'error', title: 'Send failed', message: 'Unable to dispatch notification.' });
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = notifications.filter(
    (n) =>
      (n.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (n.message || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      <AdminSectionHeader
        eyebrow="In-app dispatch"
        title="System notifications & alerts"
        description="Broadcast platform banners, maintenance notices, and alerts to selected roles."
        actions={
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New broadcast</span>
          </button>
        }
      />

      {endpointUnavailable && (
        <div role="note" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="leading-relaxed">
            The system notifications endpoint (<span className="font-mono font-semibold">/admin/notifications/</span>) is not exposed in the current backend API. Broadcast alerts cannot be loaded or dispatched until this route is mounted.
          </p>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total broadcasts</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{notifications.length}</p>
          <span className="text-[11px] text-emerald-700 font-medium mt-1 block">Active across sessions</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Informational</span>
          <p className="text-2xl font-bold text-teal-700 mt-1">
            {notifications.filter((n) => n.type === 'info').length}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">General announcements</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Warnings</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {notifications.filter((n) => n.type === 'warning').length}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Maintenance & updates</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">High-priority alerts</span>
          <p className="text-2xl font-bold text-rose-600 mt-1">
            {notifications.filter((n) => n.type === 'alert').length}
          </p>
          <span className="text-[11px] text-rose-600 font-medium mt-1 block">Immediate attention</span>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <label htmlFor="admin-notif-search" className="sr-only">Search notifications</label>
          <input aria-label="Search notifications"
            id="admin-notif-search"
            type="search"
            placeholder="Search notifications..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-9 pr-4 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" aria-hidden="true" />
        </div>
      </div>

      {/* Notifications List */}
      {loading ? (
        <div role="status" className="p-12 text-center text-slate-500 bg-white rounded-2xl border border-slate-200 text-xs">
          Loading notifications...
        </div>
      ) : loadError ? (
        <div role="alert" className="p-10 text-center bg-white rounded-2xl border border-rose-200 space-y-2">
          <p className="text-sm font-semibold text-slate-800">Could not load notifications</p>
          <button
            type="button"
            onClick={loadNotifications}
            className="inline-flex min-h-9 items-center rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Retry
          </button>
        </div>
      ) : endpointUnavailable ? (
        <div className="p-10 text-center text-slate-500 bg-white rounded-2xl border border-slate-200 space-y-2">
          <Info className="w-7 h-7 mx-auto text-amber-500" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">Notifications endpoint not mounted</p>
          <p className="text-xs text-slate-500">The current backend API does not expose the legacy notifications route.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center text-slate-500 bg-white rounded-2xl border border-slate-200 space-y-2">
          <Bell className="w-9 h-9 mx-auto text-slate-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">No broadcasts found</p>
          <p className="text-xs text-slate-500">Click &ldquo;New broadcast&rdquo; to send an in-app announcement.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((notif) => (
            <div
              key={notif.id}
              className="p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span
                  className={`p-2.5 rounded-xl mt-0.5 shrink-0 ${
                    notif.type === 'info'
                      ? 'bg-teal-50 text-teal-700'
                      : notif.type === 'warning'
                        ? 'bg-amber-50 text-amber-600'
                        : notif.type === 'success'
                          ? 'bg-emerald-50 text-emerald-600'
                          : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  {notif.type === 'info' && <Info className="w-5 h-5" aria-hidden="true" />}
                  {notif.type === 'warning' && <AlertTriangle className="w-5 h-5" aria-hidden="true" />}
                  {notif.type === 'success' && <CheckCircle className="w-5 h-5" aria-hidden="true" />}
                  {notif.type === 'alert' && <ShieldAlert className="w-5 h-5" aria-hidden="true" />}
                </span>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">{notif.title}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase">
                      {notif.target_group}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{notif.message}</p>
                  <p className="text-[11px] text-slate-400 mt-2">
                    Dispatched {new Date(notif.created_at).toLocaleString()}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDeletingNotif(notif)}
                className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                title="Delete broadcast"
                aria-label={`Delete broadcast ${notif.title}`}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      <AdminModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        closeDisabled={submitting}
        title="Broadcast notification"
        description="Deliver an in-app announcement to all active users in the selected audience."
        titleId="create-notification-title"
        footer={
          <>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowAddModal(false)}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="create-notification-form"
              disabled={submitting}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Send className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{submitting ? 'Sending…' : 'Send notification'}</span>
            </button>
          </>
        }
      >
        <form id="create-notification-form" onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="notif-title" className="text-xs font-semibold text-slate-700">Title</label>
            <input
              id="notif-title"
              type="text"
              required
              placeholder="e.g. Scheduled maintenance this Sunday"
              value={newNotif.title}
              onChange={(e) => setNewNotif({ ...newNotif, title: e.target.value })}
              className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="notif-audience" className="text-xs font-semibold text-slate-700">Target audience</label>
              <select
                id="notif-audience"
                value={newNotif.target_group}
                onChange={(e) => setNewNotif({ ...newNotif, target_group: e.target.value })}
                className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-medium text-slate-700"
              >
                <option value="Superuser">Superuser</option>
                <option value="Admin">Admin</option>
                <option value="Staff">Staff</option>
                <option value="Student">Student</option>
              </select>
            </div>

            <div>
              <label htmlFor="notif-type" className="text-xs font-semibold text-slate-700">Severity</label>
              <select
                id="notif-type"
                value={newNotif.type}
                onChange={(e) => setNewNotif({ ...newNotif, type: e.target.value as SystemNotification['type'] })}
                className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-medium text-slate-700"
              >
                <option value="info">Informational</option>
                <option value="success">Success / Milestone</option>
                <option value="warning">Warning</option>
                <option value="alert">Critical Alert</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="notif-message" className="text-xs font-semibold text-slate-700">Message</label>
            <textarea
              id="notif-message"
              rows={3}
              required
              placeholder="Enter announcement details..."
              value={newNotif.message}
              onChange={(e) => setNewNotif({ ...newNotif, message: e.target.value })}
              className="w-full mt-1.5 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
        </form>
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(deletingNotif)}
        title="Delete broadcast?"
        description={`This will remove "${deletingNotif?.title || ''}" for its recipients. This action cannot be undone.`}
        confirmLabel="Delete broadcast"
        loading={deleting}
        onCancel={() => setDeletingNotif(null)}
        onConfirm={handleConfirmDelete}
        titleId="delete-notif-confirm-title"
      />
    </div>
  );
};
