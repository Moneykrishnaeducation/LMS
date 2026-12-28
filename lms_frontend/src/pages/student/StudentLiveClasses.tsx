import React, { useCallback, useEffect, useState } from 'react';
import {
  Video,
  Calendar,
  Clock,
  Users,
  ExternalLink,
  CheckCircle2,
  PlayCircle,
  Bell,
  Lock,
  KeyRound,
  AlertCircle,
  BookOpen,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { LiveClass } from '../../types';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

const isValidRecordingUrl = (url?: string | null): boolean => {
  if (!url) return false;
  const clean = url.trim().toLowerCase();
  if (!clean) return false;
  if (clean.includes('zoom.us/j/') || clean.includes('zoom.us/s/') || clean.includes('zoom.us/w/')) {
    return false;
  }
  return true;
};

const isDirectVideoFile = (url: string): boolean => {
  const clean = url.split('?')[0].toLowerCase();
  return (
    clean.endsWith('.mp4') ||
    clean.endsWith('.webm') ||
    clean.endsWith('.ogg') ||
    clean.endsWith('.mov') ||
    clean.includes('/media/')
  );
};

const getEmbedUrl = (url: string): string | null => {
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  return null;
};

export const StudentLiveClasses: React.FC = () => {
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'recordings' | 'all'>('upcoming');
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [registeringId, setRegisteringId] = useState<number | null>(null);
  const [watchingClass, setWatchingClass] = useState<{ item: LiveClass; url: string } | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'info' | 'success'; message: string } | null>(null);

  const recordingModalRef = useFocusTrap<HTMLDivElement>(Boolean(watchingClass));
  useEscapeKey(Boolean(watchingClass), () => setWatchingClass(null));

  const loadClasses = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const data = await api.getLiveClasses(undefined, { throwOnError: true });
      setClasses(data);
    } catch (err: any) {
      setLoadError(
        err?.response?.data?.detail ||
          err?.response?.data?.error ||
          'Failed to load live classes. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const showToast = (type: 'error' | 'info' | 'success', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4500);
  };

  const handleToggleRegister = async (id: number) => {
    setRegisteringId(id);
    try {
      const updated = await api.toggleRegisterLiveClass(id);
      if (updated) {
        setClasses(prev => prev.map(c => (c.id === id ? updated : c)));
        showToast(
          'success',
          updated.is_registered ? 'You are registered for this live class.' : 'Registration cancelled.'
        );
      } else {
        showToast('error', 'Unable to update registration. Please try again.');
      }
    } catch (err: any) {
      showToast(
        'error',
        err?.response?.data?.detail || err?.response?.data?.error || 'Unable to update registration. Please try again.'
      );
    } finally {
      setRegisteringId(null);
    }
  };

  const handleJoinMeeting = async (item: LiveClass) => {
    setJoiningId(item.id);
    try {
      const res = await api.joinLiveClass(item.id);
      if (res?.join_url) {
        window.open(res.join_url, '_blank', 'noopener,noreferrer');
        const refreshed = await api.getLiveClasses();
        setClasses(refreshed);
      } else if (item.meeting_url) {
        window.open(item.meeting_url, '_blank', 'noopener,noreferrer');
      } else {
        showToast('error', 'Meeting join link is not available yet.');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.detail || item.join_policy_message || 'Unable to join meeting right now.';
      showToast('error', msg);
    } finally {
      setJoiningId(null);
    }
  };

  const getPrimaryRecordingUrl = (item: LiveClass): string => {
    const candidates = [
      item.recording_url,
      item.recordings?.[0]?.play_url,
      item.recordings?.[0]?.download_url,
    ];
    return candidates.find(url => isValidRecordingUrl(url)) || '';
  };

  const handleWatchRecording = (item: LiveClass) => {
    const url = getPrimaryRecordingUrl(item);
    if (!url) {
      showToast('info', 'No valid session recording is available yet.');
      return;
    }
    setWatchingClass({ item, url });
  };

  const nowMs = Date.now();
  const upcomingClasses = classes.filter(
    c => c.status === 'live' || (c.status === 'scheduled' && new Date(c.scheduled_end).getTime() >= nowMs)
  );
  const recordedOrCompleted = classes.filter(
    c => c.status === 'completed' || Boolean(getPrimaryRecordingUrl(c))
  );

  const soonReminder = upcomingClasses.find(c => {
    const diff = new Date(c.scheduled_start).getTime() - nowMs;
    return c.is_registered && (c.status === 'live' || (diff > 0 && diff <= 24 * 60 * 60 * 1000));
  });

  const displayedClasses =
    activeTab === 'upcoming' ? upcomingClasses : activeTab === 'recordings' ? recordedOrCompleted : classes;

  return (
    <div className="space-y-5 sm:space-y-6 min-w-0">
      <div className="pb-4 sm:pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold mb-2">
            <Video className="w-3.5 h-3.5 shrink-0" />
            <span>Interactive Live Classes & Zoom Webinars</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Live Classes & Workshops
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            View upcoming Zoom sessions, join live classes according to schedule, and replay cloud recordings.
          </p>
        </div>

        <div className="flex flex-wrap sm:inline-flex items-center gap-1 bg-slate-100 p-1 rounded-2xl text-xs font-bold w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('upcoming')}
            className={`flex-1 sm:flex-initial text-center whitespace-nowrap px-3 sm:px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeTab === 'upcoming' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Upcoming ({upcomingClasses.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('recordings')}
            className={`flex-1 sm:flex-initial text-center whitespace-nowrap px-3 sm:px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeTab === 'recordings' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Recordings ({recordedOrCompleted.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`flex-1 sm:flex-initial text-center whitespace-nowrap px-3 sm:px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
              activeTab === 'all' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({classes.length})
          </button>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-800"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadClasses}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition-colors shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-xs font-semibold ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{feedback.message}</span>
        </div>
      )}

      {soonReminder && (
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50/70 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
                {soonReminder.status === 'live' ? 'Live Class In Progress' : 'Upcoming Live Class Reminder'}
              </p>
              <p className="text-xs font-bold text-slate-900 mt-0.5 break-words">
                {soonReminder.title} —{' '}
                {new Date(soonReminder.scheduled_start).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </p>
            </div>
          </div>
          {soonReminder.can_join && (
            <button
              type="button"
              onClick={() => handleJoinMeeting(soonReminder)}
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Join Zoom Meeting</span>
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {[1, 2].map(i => (
            <div key={i} className="h-64 bg-slate-200 rounded-2xl sm:rounded-3xl animate-pulse" />
          ))}
        </div>
      ) : displayedClasses.length === 0 ? (
        <div className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-12 text-center border border-slate-200 space-y-3">
          <Video className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">
            {activeTab === 'recordings' ? 'No Recordings Available Yet' : 'No Scheduled Live Classes'}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {activeTab === 'recordings'
              ? 'Session recordings will appear here once uploaded or synced after a live class concludes.'
              : 'Upcoming interactive webinars and live Q&A workshops will be announced here.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {displayedClasses.map(item => {
            const isLive = item.status === 'live';
            const isCompleted = item.status === 'completed';
            const isCancelled = item.status === 'cancelled';
            const canJoinNow = Boolean(item.can_join) && !isCompleted && !isCancelled;
            const primaryRecordingUrl = getPrimaryRecordingUrl(item);
            const showRecordingButton =
              Boolean(primaryRecordingUrl) && (isCompleted || (item.recordings && item.recordings.length > 0));

            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl sm:rounded-3xl border p-4 sm:p-8 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-5 sm:space-y-6 min-w-0 ${
                  isLive ? 'border-rose-200 ring-1 ring-rose-100' : 'border-slate-200'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                        {item.meeting_provider.replace('_', ' ')}
                      </span>
                      <span
                        className={`px-2.5 py-1 text-[10px] font-extrabold rounded-full uppercase tracking-wider inline-flex items-center gap-1 ${
                          isLive
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : isCompleted
                            ? 'bg-slate-100 text-slate-600'
                            : isCancelled
                            ? 'bg-slate-100 text-slate-400'
                            : 'bg-teal-50 text-teal-800 border border-teal-200'
                        }`}
                      >
                        {isLive && <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />}
                        {isLive ? 'Live Now' : item.status}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 font-medium">
                      {item.participants_count || 0} registered
                    </span>
                  </div>

                  <div>
                    {item.course_title && (
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 mb-1">
                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{item.course_title}</span>
                      </div>
                    )}
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">{item.title}</h3>
                  </div>

                  {item.description && <p className="text-xs text-slate-500 leading-relaxed">{item.description}</p>}

                  <div className="pt-2 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                    <div className="flex items-start gap-2">
                      <Calendar className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>
                        {new Date(item.scheduled_start).toLocaleDateString('en-US', {
                          weekday: 'long',
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>
                        {new Date(item.scheduled_start).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        –{' '}
                        {new Date(item.scheduled_end).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {item.timezone ? ` (${item.timezone})` : ''}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Users className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>
                        Trainer: <strong className="text-slate-800">{item.instructor_name || 'Assigned Staff'}</strong>
                      </span>
                    </div>
                    {item.is_registered && (item.zoom_meeting_id || item.meeting_password) && (
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-slate-600">
                        {item.zoom_meeting_id && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 break-all">
                            Meeting ID: {item.zoom_meeting_id}
                          </span>
                        )}
                        {item.meeting_password && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 break-all">
                            <KeyRound className="w-3 h-3 text-slate-500 shrink-0" />
                            Passcode: {item.meeting_password}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5 pt-4 border-t border-slate-100">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 flex-wrap">
                    {!isCompleted && !isCancelled && (
                      <button
                        type="button"
                        disabled={registeringId === item.id}
                        onClick={() => handleToggleRegister(item.id)}
                        className={`w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50 inline-flex items-center justify-center ${
                          item.is_registered
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                        }`}
                      >
                        {item.is_registered ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Registered
                          </span>
                        ) : (
                          'Register for Session'
                        )}
                      </button>
                    )}

                    {item.is_registered && !isCompleted && !isCancelled && (
                      <button
                        type="button"
                        disabled={!canJoinNow || joiningId === item.id}
                        onClick={() => handleJoinMeeting(item)}
                        title={canJoinNow ? 'Join Zoom Meeting' : item.join_policy_message}
                        className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-colors ${
                          canJoinNow
                            ? 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer'
                            : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                        }`}
                      >
                        {canJoinNow ? <ExternalLink className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                        <span>
                          {joiningId === item.id
                            ? 'Connecting...'
                            : item.meeting_provider === 'zoom'
                            ? 'Join Zoom Meeting'
                            : 'Join Room'}
                        </span>
                      </button>
                    )}

                    {showRecordingButton && (
                      <button
                        type="button"
                        onClick={() => handleWatchRecording(item)}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                      >
                        <PlayCircle className="w-4 h-4" />
                        <span>Watch Recording</span>
                      </button>
                    )}
                  </div>

                  {item.is_registered && !canJoinNow && !isCompleted && !isCancelled && item.join_policy_message && (
                    <p className="text-[11px] text-amber-700 bg-amber-50/70 border border-amber-100 rounded-xl px-3 py-2">
                      {item.join_policy_message}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recording Player Modal */}
      {watchingClass && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div
            ref={recordingModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Session recording player"
            className="bg-white rounded-2xl sm:rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl outline-none"
          >
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  Session Recording
                </p>
                <h3 className="text-sm font-black truncate">{watchingClass.item.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setWatchingClass(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              {isDirectVideoFile(watchingClass.url) ? (
                <video
                  src={watchingClass.url}
                  controls
                  autoPlay
                  className="w-full rounded-2xl bg-black max-h-[460px]"
                />
              ) : getEmbedUrl(watchingClass.url) ? (
                <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
                  <iframe
                    src={getEmbedUrl(watchingClass.url)!}
                    title={watchingClass.item.title}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center space-y-3">
                  <PlayCircle className="w-10 h-10 text-teal-700 mx-auto" />
                  <p className="text-sm font-bold text-slate-900">External Cloud Recording</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    This session recording is hosted externally. Click below to open the replay in a new tab.
                  </p>
                  <a
                    href={watchingClass.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open Cloud Recording</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
