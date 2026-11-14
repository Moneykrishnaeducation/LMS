import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Video, Calendar, Clock, Plus, Users, ExternalLink, CheckCircle } from 'lucide-react';
import { api } from '../../services/api';
import { LiveClass, Course } from '../../types';
import { useAuth } from '../../context/AuthContext';

export const StaffLiveClasses: React.FC = () => {
  const { user } = useAuth();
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

  const handleSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);

    const matchedCourse = courses.find(c => c.id === Number(courseId)) || courses[0];

    const instructorName = user?.first_name 
      ? `${user.first_name} ${user.last_name || ''}`.trim() 
      : (user?.username || 'Instructor');

    const newClass: LiveClass = {
      id: Date.now(),
      course_id: matchedCourse?.id || 0,
      course_title: matchedCourse?.title || 'Course',
      instructor_id: user?.id || 0,
      instructor_name: instructorName,
      title,
      description: 'Live interactive session with open QA and architecture review.',
      meeting_provider: provider,
      meeting_url: meetingUrl,
      scheduled_start: dateTime ? new Date(dateTime).toISOString() : new Date().toISOString(),
      scheduled_end: dateTime 
        ? new Date(new Date(dateTime).getTime() + 90 * 60000).toISOString() 
        : new Date(Date.now() + 90 * 60000).toISOString(),
      status: 'scheduled',
      participants_count: 0,
      is_registered: true,
    };

    setClasses([newClass, ...classes]);
    setTitle('');
    setCreating(false);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-semibold mb-2">
            <Video className="w-3.5 h-3.5" />
            <span>Webinar Broadcast Center</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Live Classes & Session Scheduler
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Host live mentoring calls, live code reviews, and track student attendance logs.
          </p>
        </div>

        <Link
          to="/staff/attendance"
          className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-2xs flex items-center gap-2 self-start sm:self-auto"
        >
          <Users className="w-4 h-4 text-indigo-600" />
          <span>View Attendance Logs</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Scheduler Form */}
        <div className="lg:col-span-1 bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Plus className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-sm">Schedule Live Session</h3>
          </div>

          <form onSubmit={handleSchedule} className="space-y-4 text-xs">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Workshop Title</label>
              <input
                type="text"
                placeholder="e.g. Real-Time WebSockets with Django Channels"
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
              <label className="font-bold text-slate-700">Provider</label>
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
              <label className="font-bold text-slate-700">Room URL</label>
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
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-200 transition-all"
            >
              Confirm & Announce Workshop
            </button>
          </form>
        </div>

        {/* Scheduled List */}
        <div className="lg:col-span-2 space-y-4">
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
                        {c.participants_count} Registered Learners
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900 text-sm">{c.title}</h4>
                    <p className="text-xs text-slate-500">{c.course_title}</p>
                    <div className="flex items-center gap-3 text-[11px] text-slate-400 pt-1">
                      <span>{new Date(c.scheduled_start).toLocaleString()}</span>
                    </div>
                  </div>

                  <a
                    href={c.meeting_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Host Room</span>
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
