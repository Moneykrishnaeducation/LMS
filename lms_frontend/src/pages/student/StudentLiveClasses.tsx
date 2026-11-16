import React, { useEffect, useState } from 'react';
import { Video, Calendar, Clock, Users, ExternalLink, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';
import { LiveClass } from '../../types';

export const StudentLiveClasses: React.FC = () => {
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await api.getLiveClasses();
      setClasses(data);
      setLoading(false);
    };
    load();
  }, []);

  const handleToggleRegister = async (id: number) => {
    const updated = await api.toggleRegisterLiveClass(id);
    if (updated) {
      setClasses(prev => prev.map(c => c.id === id ? updated : c));
    }
  };

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-slate-200">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold mb-2">
          <Video className="w-3.5 h-3.5" />
          <span>Interactive Webinars</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Live Classes & Workshops
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Join live code reviews, architecture discussions, and ask questions directly to lead instructors.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map(i => <div key={i} className="h-64 bg-slate-200 rounded-3xl animate-pulse"></div>)}
        </div>
      ) : classes.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-3">
          <Video className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No Scheduled Live Classes</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Upcoming interactive webinars and live Q&A workshops will be announced here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {classes.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                    {item.meeting_provider}
                  </span>
                  <span className="text-xs text-slate-400 font-medium">
                    {item.participants_count || 0} registered learners
                  </span>
                </div>

                <h3 className="text-xl font-bold text-slate-900 leading-snug">{item.title}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{item.description}</p>

                <div className="pt-2 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    <span>{new Date(item.scheduled_start).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>
                      {new Date(item.scheduled_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(item.scheduled_end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-slate-400" />
                    <span>Hosted by <strong className="text-slate-800">{item.instructor_name || 'Staff Instructor'}</strong></span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  onClick={() => handleToggleRegister(item.id)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    item.is_registered
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                  }`}
                >
                  {item.is_registered ? '✓ Registered' : 'Register for Session'}
                </button>

                {item.is_registered && (
                  <a
                    href={item.meeting_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Join Room</span>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
