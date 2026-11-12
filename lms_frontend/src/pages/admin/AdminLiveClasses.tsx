import React, { useState } from 'react';
import { 
  Video, 
  Search, 
  Plus, 
  Calendar, 
  Clock, 
  Users, 
  ExternalLink, 
  Play, 
  CheckCircle,
  XCircle,
  Radio
} from 'lucide-react';
import { mockLiveClasses } from '../../services/mockData';
import { LiveClass } from '../../types';

export const AdminLiveClasses: React.FC = () => {
  const [classes, setClasses] = useState<LiveClass[]>(mockLiveClasses);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [newClass, setNewClass] = useState({
    title: '',
    course_title: 'Full-Stack React & Django REST Enterprise Mastery',
    instructor_name: 'Dr. Sarah Jenkins',
    meeting_provider: 'builtin' as LiveClass['meeting_provider'],
    meeting_url: 'https://meet.zenler.io/room/session-admin',
    scheduled_start: '2026-02-28T18:00',
    scheduled_end: '2026-02-28T19:30'
  });

  const handleCancel = (id: number) => {
    setClasses(prev => prev.map(c => c.id === id ? { ...c, status: 'cancelled' } : c));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClass.title) return;

    const created: LiveClass = {
      id: Date.now(),
      course_id: 1,
      course_title: newClass.course_title,
      instructor_id: 2,
      instructor_name: newClass.instructor_name,
      title: newClass.title,
      meeting_provider: newClass.meeting_provider,
      meeting_url: newClass.meeting_url,
      scheduled_start: new Date(newClass.scheduled_start).toISOString(),
      scheduled_end: new Date(newClass.scheduled_end).toISOString(),
      status: 'scheduled',
      participants_count: 0
    };

    setClasses([created, ...classes]);
    setShowScheduleModal(false);
  };

  const filtered = classes.filter(c => {
    const matchesSearch = c.title.toLowerCase().includes(search.toLowerCase()) || 
                          c.instructor_name.toLowerCase().includes(search.toLowerCase()) ||
                          c.course_title.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <Video className="w-3.5 h-3.5" />
            <span>Real-time Interactive Broadcasting</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Live Classes & Webinars
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Supervise platform live streams, verify meeting bridge endpoints, and monitor real-time attendance.
          </p>
        </div>

        <button
          onClick={() => setShowScheduleModal(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Schedule Live Stream</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Scheduled Sessions</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{classes.length}</p>
          <span className="text-[11px] text-indigo-600 font-semibold mt-1 block">
            {classes.filter(c => c.status === 'scheduled').length} Upcoming
          </span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Live Streaming Now</span>
          <p className="text-2xl font-black text-rose-600 mt-1 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse"></span>
            {classes.filter(c => c.status === 'live').length}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Active broadcast</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Registered Students</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {classes.reduce((acc, c) => acc + c.participants_count, 0)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Total seat reservations</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">WebRTC Video Server</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">Nominal</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Low latency cluster</span>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search class title, instructor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-slate-500 font-medium">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-semibold text-slate-700 outline-none"
          >
            <option value="all">All Sessions</option>
            <option value="scheduled">Scheduled</option>
            <option value="live">Live Now</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Session Topic</th>
                <th className="px-6 py-3.5">Host Instructor</th>
                <th className="px-6 py-3.5">Scheduled Time</th>
                <th className="px-6 py-3.5">Provider</th>
                <th className="px-6 py-3.5">Attendees</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-900">{item.title}</p>
                    <p className="text-[11px] text-slate-400 font-normal mt-0.5">{item.course_title}</p>
                  </td>

                  <td className="px-6 py-4 font-bold text-slate-800">
                    {item.instructor_name}
                  </td>

                  <td className="px-6 py-4 text-slate-600">
                    <p className="font-semibold text-slate-900">
                      {new Date(item.scheduled_start).toLocaleDateString()}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(item.scheduled_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </td>

                  <td className="px-6 py-4">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold uppercase text-[10px]">
                      {item.meeting_provider}
                    </span>
                  </td>

                  <td className="px-6 py-4 font-bold text-slate-900">
                    {item.participants_count} students
                  </td>

                  <td className="px-6 py-4">
                    {item.status === 'live' && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 font-bold border border-rose-200">
                        <Radio className="w-3.5 h-3.5 animate-pulse text-rose-600" />
                        <span>LIVE NOW</span>
                      </span>
                    )}
                    {item.status === 'scheduled' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-bold border border-indigo-200">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Scheduled</span>
                      </span>
                    )}
                    {item.status === 'completed' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-bold">
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Ended</span>
                      </span>
                    )}
                    {item.status === 'cancelled' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 font-bold">
                        <span>Cancelled</span>
                      </span>
                    )}
                  </td>

                  <td className="px-6 py-4 text-right space-x-2">
                    <a
                      href={item.meeting_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold inline-flex items-center gap-1 transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Join</span>
                    </a>
                    {item.status === 'scheduled' && (
                      <button
                        onClick={() => handleCancel(item.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Schedule Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Broadcast New Live Class</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Launch a live interactive video session on the platform calendar.
            </p>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Session Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Masterclass: Real-time Distributed Systems"
                  value={newClass.title}
                  onChange={(e) => setNewClass({ ...newClass, title: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Host Faculty</label>
                <input
                  type="text"
                  value={newClass.instructor_name}
                  onChange={(e) => setNewClass({ ...newClass, instructor_name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Provider</label>
                  <select
                    value={newClass.meeting_provider}
                    onChange={(e) => setNewClass({ ...newClass, meeting_provider: e.target.value as LiveClass['meeting_provider'] })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-semibold text-slate-700"
                  >
                    <option value="builtin">Built-in WebRTC</option>
                    <option value="zoom">Zoom Video</option>
                    <option value="google_meet">Google Meet</option>
                    <option value="teams">MS Teams</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Start Time</label>
                  <input
                    type="datetime-local"
                    value={newClass.scheduled_start}
                    onChange={(e) => setNewClass({ ...newClass, scheduled_start: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-200 cursor-pointer"
                >
                  Publish Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
