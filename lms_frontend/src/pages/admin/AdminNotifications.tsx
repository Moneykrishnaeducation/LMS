import React, { useState } from 'react';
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
  Users
} from 'lucide-react';
import { mockSystemNotifications } from '../../services/mockData';
import { SystemNotification } from '../../types';

export const AdminNotifications: React.FC = () => {
  const [notifications, setNotifications] = useState<SystemNotification[]>(mockSystemNotifications);
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newNotif, setNewNotif] = useState({
    title: '',
    message: '',
    target_group: 'All Users',
    type: 'info' as SystemNotification['type']
  });

  const handleDelete = (id: number) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNotif.title || !newNotif.message) return;

    const created: SystemNotification = {
      id: Date.now(),
      title: newNotif.title,
      message: newNotif.message,
      target_group: newNotif.target_group,
      type: newNotif.type,
      created_at: new Date().toISOString()
    };

    setNotifications([created, ...notifications]);
    setShowAddModal(false);
    setNewNotif({ title: '', message: '', target_group: 'All Users', type: 'info' });
  };

  const filtered = notifications.filter(n => 
    n.title.toLowerCase().includes(search.toLowerCase()) || 
    n.message.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <Bell className="w-3.5 h-3.5" />
            <span>Real-time In-App Dispatch</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            System Notifications & Alerts
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Broadcast platform banners, security alerts, scheduled maintenance windows, and instant in-app alerts.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Dispatch In-App Banner</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Active Banners</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{notifications.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Live across user sessions</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Global Audience Target</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">15,000+</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Connected sockets</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Read Acknowledgement</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">89.4%</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Viewed within 1 hour</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Socket Latency</span>
          <p className="text-2xl font-black text-slate-900 mt-1">12ms</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Instant Redis pub/sub</span>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search notifications..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Notifications List */}
      <div className="space-y-4">
        {filtered.map(notif => (
          <div
            key={notif.id}
            className="p-5 rounded-3xl bg-white border border-slate-200 shadow-2xs flex items-start justify-between gap-4"
          >
            <div className="flex items-start gap-3.5">
              <span className={`p-2.5 rounded-2xl mt-0.5 ${
                notif.type === 'info' ? 'bg-indigo-50 text-indigo-600' :
                notif.type === 'warning' ? 'bg-amber-50 text-amber-600' :
                notif.type === 'success' ? 'bg-emerald-50 text-emerald-600' :
                'bg-rose-50 text-rose-600'
              }`}>
                {notif.type === 'info' && <Info className="w-5 h-5" />}
                {notif.type === 'warning' && <AlertTriangle className="w-5 h-5" />}
                {notif.type === 'success' && <CheckCircle className="w-5 h-5" />}
                {notif.type === 'alert' && <ShieldAlert className="w-5 h-5" />}
              </span>

              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-slate-900 text-sm">{notif.title}</h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase">
                    Audience: {notif.target_group}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{notif.message}</p>
                <p className="text-[11px] text-slate-400 mt-2">
                  Dispatched on {new Date(notif.created_at).toLocaleString()}
                </p>
              </div>
            </div>

            <button
              onClick={() => handleDelete(notif.id)}
              className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
              title="Dismiss Broadcast"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Broadcast Alert Banner</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Deliver a high-visibility banner across user dashboards.
            </p>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Notification Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Scheduled Maintenance This Sunday"
                  value={newNotif.title}
                  onChange={(e) => setNewNotif({ ...newNotif, title: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Target Audience</label>
                <select
                  value={newNotif.target_group}
                  onChange={(e) => setNewNotif({ ...newNotif, target_group: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-semibold text-slate-700"
                >
                  <option value="All Users">All Users</option>
                  <option value="Students">Enrolled Students</option>
                  <option value="Instructors">Faculty Instructors</option>
                  <option value="Administrators">Platform Staff & Admins</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Type / Severity</label>
                <select
                  value={newNotif.type}
                  onChange={(e) => setNewNotif({ ...newNotif, type: e.target.value as SystemNotification['type'] })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-semibold text-slate-700"
                >
                  <option value="info">Informational (Blue)</option>
                  <option value="success">Success / Milestone (Green)</option>
                  <option value="warning">System Warning (Yellow)</option>
                  <option value="alert">Critical Security Alert (Red)</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Announcement Copy</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Enter message details..."
                  value={newNotif.message}
                  onChange={(e) => setNewNotif({ ...newNotif, message: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-200 cursor-pointer flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Notification</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
