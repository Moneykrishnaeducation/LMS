import React, { useCallback, useEffect, useState } from 'react';
import { Video, Calendar, Clock, Users, AlertCircle, RotateCw, X } from 'lucide-react';
import { api } from '../../services/api';
import { LiveClass } from '../../types';

export const LiveClassesCatalog: React.FC = () => {
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getLiveClasses(undefined, { throwOnError: true });
      setClasses(data);
    } catch {
      setError('Unable to load live classes right now. Please try again.');
      setClasses([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleRegister = async (id: number) => {
    setActionError(null);
    setBusyId(id);
    try {
      const updated = await api.toggleRegisterLiveClass(id);
      if (updated) {
        setClasses(prev => prev.map(c => c.id === id ? updated : c));
      } else {
        setActionError('Could not update your session registration. Please sign in and try again.');
      }
    } catch {
      setActionError('Could not update your session registration. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const handleJoinMeeting = async (item: LiveClass) => {
    setActionError(null);
    try {
      const res = await api.joinLiveClass(item.id);
      const url = res?.join_url || item.meeting_url;
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        setActionError('No meeting link is available for this session yet.');
      }
    } catch {
      if (item.meeting_url) {
        window.open(item.meeting_url, '_blank', 'noopener,noreferrer');
      } else {
        setActionError('Unable to join this live session right now. Please try again.');
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-semibold mb-2">
          <Video className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Live Interactive Sessions</span>
        </div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">
          Upcoming Webinars & Workshops
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Join lead instructors for real-time code reviews, Q&A sessions, and live architectural deep dives.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="lms-slide-in flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-xs text-rose-800 shadow-2xs"
        >
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span className="font-semibold">{error}</span>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors cursor-pointer shrink-0"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="lms-slide-in flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 shadow-2xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            <span className="font-semibold">{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="p-1 rounded-lg text-amber-700 hover:bg-amber-100 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map(i => <div key={i} className="h-64 bg-slate-200 rounded-3xl animate-pulse"></div>)}
        </div>
      ) : error ? null : classes.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-3">
          <Video className="w-10 h-10 text-slate-300 mx-auto" aria-hidden="true" />
          <h3 className="text-base font-bold text-slate-800">No Live Classes Scheduled</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Upcoming interactive workshops and live sessions will be listed here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {classes.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-8 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-6 min-w-0"
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-50 text-indigo-700 uppercase tracking-wider">
                    {item.meeting_provider}
                  </span>
                  <span className="text-xs text-slate-400 font-medium">
                    {item.participants_count || 0} attendees
                  </span>
                </div>

                <h3 className="text-xl font-bold text-slate-900 leading-snug">
                  {item.title}
                </h3>

                <p className="text-xs text-slate-500 leading-relaxed">
                  {item.description}
                </p>

                <div className="pt-2 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>{new Date(item.scheduled_start).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>
                      {new Date(item.scheduled_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(item.scheduled_end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>Hosted by <strong className="text-slate-800">{item.instructor_name || 'Staff Instructor'}</strong></span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={busyId === item.id}
                  aria-pressed={Boolean(item.is_registered)}
                  onClick={() => handleToggleRegister(item.id)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                    item.is_registered
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
                  }`}
                >
                  {busyId === item.id
                    ? 'Updating...'
                    : item.is_registered
                      ? '✓ Registered'
                      : 'Register for Session'}
                </button>

                {item.is_registered && (
                  <button
                    type="button"
                    onClick={() => handleJoinMeeting(item)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    <Video className="w-4 h-4" aria-hidden="true" />
                    <span>Join Meeting</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
