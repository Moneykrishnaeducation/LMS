import React, { useState, useEffect } from 'react';
import { Plus, ExternalLink, Lock, Play } from 'lucide-react';
import { api } from '../../services/api';
import { LiveClass, Course } from '../../types';
import { useAuth } from '../../context/AuthContext';

export const LiveClassScheduler: React.FC = () => {
  const { user, role } = useAuth();
  const isAdmin = role === 'admin' || Boolean(user?.is_superuser);
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState<number>(0);
  const [provider, setProvider] = useState<'zoom' | 'google_meet' | 'teams'>('zoom');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const load = async () => {
      const [lcList, cList] = await Promise.all([
        api.getLiveClasses(),
        api.getCourses(),
      ]);
      setClasses(lcList);
      setCourses(cList);
      if (cList.length > 0) {
        setCourseId(cList[0].id);
      }
      setLoading(false);
    };
    load();
  }, []);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !title.trim()) return;
    setCreating(true);
    try {
      const matchedCourse = courses.find(c => c.id === Number(courseId)) || courses[0];
      const scheduledStart = dateTime ? new Date(dateTime).toISOString() : new Date().toISOString();
      const scheduledEnd = dateTime
        ? new Date(new Date(dateTime).getTime() + 90 * 60000).toISOString()
        : new Date(Date.now() + 90 * 60000).toISOString();

      const created = await api.createLiveClass({
        course_id: matchedCourse?.id,
        title: title.trim(),
        description: 'Interactive live session with open QA and training review.',
        meeting_provider: provider,
        meeting_url: meetingUrl.trim(),
        scheduled_start: scheduledStart,
        scheduled_end: scheduledEnd,
        status: 'scheduled',
      });
      if (created) {
        setClasses([created, ...classes]);
        setTitle('');
        setMeetingUrl('');
        setDateTime('');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleHostLaunch = async (c: LiveClass) => {
    const res = await api.startLiveClass(c.id, true);
    const url = res?.start_url || c.meeting_url;
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {isAdmin ? 'Live Classes & Webinar Scheduler' : 'Live Classes & Assigned Sessions'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isAdmin
              ? 'Schedule and manage interactive workshops, coaching hours, and live mentoring for enrolled students.'
              : 'View and host scheduled live sessions. Only Administrators can create or edit live classes.'}
          </p>
        </div>
        {!isAdmin && (
          <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold self-start sm:self-auto">
            <Lock className="w-3.5 h-3.5 text-amber-600" />
            <span>View & Host Only • Admin Manages Schedules</span>
          </div>
        )}
      </div>

      <div className={isAdmin ? 'grid grid-cols-1 lg:grid-cols-3 gap-8' : 'space-y-4'}>
        {isAdmin && (
          <div className="lg:col-span-1 bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Plus className="w-4 h-4 text-indigo-600" />
              <h3 className="font-bold text-slate-900 text-sm">Schedule New Session</h3>
            </div>

            <form onSubmit={handleSchedule} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Session Title</label>
                <input
                  type="text"
                  placeholder="e.g. Live Q&A: Trading Session"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Assign to Course</label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
                >
                  {courses.map(c => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Meeting Platform</label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none capitalize"
                >
                  <option value="zoom">Zoom Video</option>
                  <option value="google_meet">Google Meet</option>
                  <option value="teams">Microsoft Teams</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Join Link URL</label>
                <input
                  type="url"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none font-mono text-[11px]"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Scheduled Date & Time</label>
                <input
                  type="datetime-local"
                  value={dateTime}
                  onChange={(e) => setDateTime(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-200 transition-all cursor-pointer"
              >
                {creating ? 'Scheduling...' : 'Confirm & Announce Session'}
              </button>
            </form>
          </div>
        )}

        <div className={isAdmin ? 'lg:col-span-2 space-y-4' : 'space-y-4'}>
          <h3 className="text-base font-bold text-slate-900">Your Scheduled Webinars</h3>

          {loading ? (
            <div className="h-48 bg-slate-200 rounded-2xl animate-pulse"></div>
          ) : classes.length === 0 ? (
            <p className="text-xs text-slate-500">No scheduled sessions yet.</p>
          ) : (
            <div className="space-y-3">
              {classes.map((c) => (
                <div
                  key={c.id}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 text-[10px] font-bold uppercase">
                        {c.meeting_provider}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {c.attended_count || 0} attended · {c.participants_count || 0} registered
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900 text-sm">{c.title}</h4>
                    <p className="text-xs text-slate-500">{c.course_title}</p>
                    <div className="flex items-center gap-3 text-[11px] text-slate-400 pt-1">
                      <span>{new Date(c.scheduled_start).toLocaleString()}</span>
                    </div>
                  </div>

                  {c.status !== 'completed' && c.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => handleHostLaunch(c)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Host Room</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
