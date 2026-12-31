import React, { useCallback, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Video,
  Calendar,
  Clock,
  Plus,
  Users,
  ExternalLink,
  CheckCircle,
  Sparkles,
  Play,
  FileText,
  RefreshCw,
  X,
  KeyRound,
  ShieldCheck,
  AlertCircle,
  PlayCircle,
  Lock,
} from 'lucide-react';
import { api } from '../../services/api';
import { LiveClass, Course, LiveClassParticipant, ZoomIntegrationStatus } from '../../types';
import { useAuth } from '../../context/AuthContext';

export const StaffLiveClasses: React.FC = () => {
  const { user, role } = useAuth();
  const isAdmin = role === 'admin' || Boolean(user?.is_superuser);
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [zoomStatus, setZoomStatus] = useState<ZoomIntegrationStatus | null>(null);

  // Schedule form state
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState<number>(0);
  const [provider, setProvider] = useState<'zoom' | 'google_meet' | 'teams'>('zoom');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [description, setDescription] = useState('');
  const [waitingRoom, setWaitingRoom] = useState(true);
  const [autoRecording, setAutoRecording] = useState<'cloud' | 'local' | 'none'>('cloud');
  const [autoCreateZoom, setAutoCreateZoom] = useState(true);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // Modals for Participants, Staff Report & Recording
  const [selectedClass, setSelectedClass] = useState<LiveClass | null>(null);
  const [participants, setParticipants] = useState<LiveClassParticipant[]>([]);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [reportClass, setReportClass] = useState<LiveClass | null>(null);
  const [reportText, setReportText] = useState('');
  const [savingReport, setSavingReport] = useState(false);
  const [startingId, setStartingId] = useState<number | null>(null);
  const [syncingRecId, setSyncingRecId] = useState<number | null>(null);

  const notify = (type: 'success' | 'error' | 'info', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [lcList, cList, zStatus] = await Promise.all([
        api.getLiveClasses(undefined, { throwOnError: true }),
        api.getCourses(),
        api.getZoomIntegrationStatus(),
      ]);
      setClasses(lcList);
      setCourses(cList);
      setZoomStatus(zStatus);
      if (zStatus && !zStatus.configured) {
        setAutoCreateZoom(false);
      }
      if (zStatus?.default_timezone) {
        setTimezone(zStatus.default_timezone);
      }
      if (cList.length > 0) {
        setCourseId(cList[0].id);
      }
    } catch (err) {
      console.error('Failed to load live classes:', err);
      setLoadError('Could not load live classes. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Refresh attendee counts while staff keep the live-session page open.
  useEffect(() => {
    const intervalId = window.setInterval(async () => {
      try {
        const latest = await api.getLiveClasses(undefined, { throwOnError: true });
        setClasses(latest);
      } catch (err) {
        console.error('Failed to refresh live session attendance:', err);
      }
    }, 15000);
    return () => window.clearInterval(intervalId);
  }, []);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);

    const matchedCourse = courses.find(c => c.id === Number(courseId)) || courses[0];
    const startObj = dateTime ? new Date(dateTime) : new Date();
    const scheduledStart = startObj.toISOString();
    const scheduledEnd = new Date(startObj.getTime() + durationMinutes * 60000).toISOString();

    const shouldAutoZoom = provider === 'zoom' && autoCreateZoom && Boolean(zoomStatus?.configured);

    try {
      const created = await api.createLiveClass({
        course_id: matchedCourse?.id,
        title: title.trim(),
        description: description.trim() || 'Live interactive session with open QA and training review.',
        meeting_provider: provider,
        meeting_url: shouldAutoZoom ? '' : meetingUrl.trim(),
        scheduled_start: scheduledStart,
        scheduled_end: scheduledEnd,
        duration_minutes: durationMinutes,
        timezone,
        waiting_room: waitingRoom,
        auto_recording: autoRecording,
        auto_create_zoom: shouldAutoZoom,
        status: 'scheduled',
      });

      if (created) {
        setClasses([created, ...classes]);
        setTitle('');
        setMeetingUrl('');
        setDateTime('');
        setDescription('');
        const baseMsg = created.zoom_synced
          ? `Zoom meeting created (ID: ${created.zoom_meeting_id}) and announced!`
          : created.zoom_message || `Session "${created.title}" scheduled!`;
        const emailCount = created.email_sent_count ?? 0;
        const emailSuffix = created.email_error
          ? ' (Email delivery failed — verify mail server is running.)'
          : emailCount > 0
            ? created.email_queued
              ? ` Sending meeting link email to ${emailCount} student(s).`
              : ` Meeting link emailed to ${emailCount} student(s).`
            : '';
        notify('success', `${baseMsg}${emailSuffix}`);
      }
    } catch (err: any) {
      notify('error', err?.message || 'Failed to schedule live session.');
    } finally {
      setCreating(false);
    }
  };

  const handleStartHostMeeting = async (liveClass: LiveClass) => {
    setStartingId(liveClass.id);
    try {
      const res = await api.startLiveClass(liveClass.id, true);
      if (res?.start_url) {
        setClasses(prev => prev.map(c => (c.id === liveClass.id ? { ...c, status: 'live' } : c)));
        window.open(res.start_url, '_blank', 'noopener,noreferrer');
        notify('success', 'Host session started! Opening Zoom host link.');
      } else if (liveClass.meeting_url) {
        window.open(liveClass.meeting_url, '_blank', 'noopener,noreferrer');
      } else {
        notify('error', 'Unable to retrieve host start link.');
      }
    } catch (err) {
      console.error('Failed to start host meeting:', err);
      notify('error', 'Failed to start live session. Please try again.');
    } finally {
      setStartingId(null);
    }
  };

  const handleEndLiveSession = async (liveClass: LiveClass) => {
    setStartingId(liveClass.id);
    try {
      const res = await api.endLiveClass(liveClass.id);
      if (res) {
        setClasses(prev => prev.map(c => (c.id === liveClass.id ? { ...c, ...res, status: 'completed' } : c)));
        notify(
          'success',
          res.zoom_ended
            ? `Live session "${liveClass.title}" ended on Zoom and closed.`
            : res.zoom_message || `Session "${liveClass.title}" marked as completed.`
        );
      } else {
        notify('error', 'Failed to end live session.');
      }
    } catch (err) {
      console.error('Failed to end live session:', err);
      notify('error', 'Failed to end live session. Please try again.');
    } finally {
      setStartingId(null);
    }
  };

  const handleOpenParticipants = async (liveClass: LiveClass, sync = false) => {
    setSelectedClass(liveClass);
    setLoadingParticipants(true);
    try {
      if (sync) {
        const res = await api.syncLiveClassParticipants(liveClass.id);
        setParticipants(res.results);
        setClasses(prev =>
          prev.map(c =>
            c.id === liveClass.id
              ? { ...c, attended_count: res.attended_count, participants_count: res.registered_count }
              : c
          )
        );
        if (res.sync_error) {
          notify('info', res.sync_error);
        } else {
          notify('success', `Synced Zoom attendance (${res.attended_count} attended).`);
        }
      } else {
        const list = await api.getLiveClassParticipants(liveClass.id, false);
        setParticipants(list);
      }
    } catch (err) {
      console.error('Failed to load participants:', err);
      notify('error', sync ? 'Failed to sync Zoom attendance. Please try again.' : 'Failed to load participants.');
    } finally {
      setLoadingParticipants(false);
    }
  };

  const handleSyncRecording = async (liveClass: LiveClass) => {
    setSyncingRecId(liveClass.id);
    try {
      const res = await api.getLiveClassRecordings(liveClass.id, true);
      if (res?.recording_url) {
        setClasses(prev =>
          prev.map(c =>
            c.id === liveClass.id ? { ...c, recording_url: res.recording_url, recordings: res.recordings } : c
          )
        );
        notify('success', 'Cloud recording synced from Zoom!');
      } else {
        notify('info', res?.sync_error || 'No cloud recording available on Zoom yet.');
      }
    } catch (err) {
      console.error('Failed to sync recording:', err);
      notify('error', 'Failed to sync cloud recording from Zoom.');
    } finally {
      setSyncingRecId(null);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportClass || !reportText.trim()) return;
    setSavingReport(true);
    try {
      const updated = await api.submitLiveClassReport(reportClass.id, reportText.trim());
      if (updated) {
        setClasses(prev => prev.map(c => (c.id === reportClass.id ? updated : c)));
        setReportClass(null);
        setReportText('');
        notify('success', 'Meeting report submitted.');
      } else {
        notify('error', 'Failed to save meeting report.');
      }
    } catch (err) {
      console.error('Failed to submit meeting report:', err);
      notify('error', 'Failed to save meeting report. Please try again.');
    } finally {
      setSavingReport(false);
    }
  };

  const upcomingClasses = classes.filter(
    liveClass => liveClass.status === 'live' || new Date(liveClass.scheduled_start).getTime() >= Date.now()
  );
  const learnerCount = classes.reduce((total, liveClass) => total + (liveClass.participants_count || 0), 0);
  const zoomApiActive = Boolean(zoomStatus?.configured);

  return (
    <div className=" space-y-6 pb-12">
      <section className="relative isolate overflow-hidden rounded-[30px] bg-[#102e24] px-5 py-6 text-white shadow-xl shadow-emerald-950/10 sm:px-8 sm:py-8">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_84%_12%,rgba(74,222,128,0.22),transparent_38%),radial-gradient(ellipse_at_8%_100%,rgba(132,204,22,0.12),transparent_34%)]" />
        <div className="absolute -right-10 top-1/2 hidden h-64 w-64 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />
        <div className="absolute -right-1 top-1/2 hidden h-44 w-44 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-100/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-100">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime-300 shadow-[0_0_10px_rgba(190,242,100,0.9)]" />
                Live learning studio
              </div>
              <div
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold ${
                  zoomApiActive
                    ? 'border-emerald-300/30 bg-emerald-500/20 text-emerald-100'
                    : 'border-amber-300/30 bg-amber-500/20 text-amber-100'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {zoomApiActive ? 'Zoom S2S OAuth Connected' : 'Zoom Manual Link Mode'}
              </div>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight">
              Bring your classroom<br className="hidden sm:block" /> together.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50/70">
              {isAdmin
                ? 'Schedule Zoom meetings for courses, launch as host, track learner attendance, and submit post-session reports.'
                : 'Launch available meetings and view scheduled sessions. Participant tracking, session reports and recording sync are currently unavailable for staff.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            {!isAdmin && (
              <div className="inline-flex h-11 items-center gap-2 rounded-xl border border-amber-300/30 bg-amber-500/15 px-4 text-xs font-bold text-amber-100">
                <Lock className="h-3.5 w-3.5 text-amber-300" />
                View & Host Only • Admin Manages Schedules
              </div>
            )}
            <Link
              to="/staff/attendance"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-bold text-white transition hover:bg-white/10"
            >
              <Users className="h-4 w-4 text-emerald-200" />
              Attendance records
              <ExternalLink className="ml-1 h-3.5 w-3.5 text-emerald-100/60" />
            </Link>
          </div>
        </div>
      </section>

      {loadError && (
        <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center justify-between rounded-2xl border p-4 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="cursor-pointer p-1 hover:opacity-70">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {[
          { label: 'Total sessions', value: classes.length, icon: Video, green: false },
          { label: 'Coming up', value: upcomingClasses.length, icon: Calendar, green: true },
          { label: 'Learners registered', value: learnerCount, icon: Users, green: false },
        ].map(metric => {
          const Icon = metric.icon;
          return (
            <div
              key={metric.label}
              className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${
                metric.green ? 'border-emerald-200 bg-emerald-50/70' : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-[10px] font-black uppercase tracking-[0.14em] ${
                    metric.green ? 'text-emerald-800/60' : 'text-slate-400'
                  }`}
                >
                  {metric.label}
                </span>
                <Icon className={`h-4 w-4 ${metric.green ? 'text-emerald-700' : 'text-emerald-600'}`} />
              </div>
              <p className={`mt-3 text-3xl font-black tracking-tight ${metric.green ? 'text-emerald-800' : 'text-slate-900'}`}>
                {metric.value}
              </p>
            </div>
          );
        })}
      </section>

      <div className={isAdmin ? 'grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.15fr)]' : 'space-y-4'}>
        {isAdmin && (
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="relative isolate overflow-hidden bg-[#123b2b] px-5 py-5 text-white sm:px-6">
            <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_100%_0%,rgba(190,242,100,0.16),transparent_40%)]" />
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-lime-200">
                <Plus className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-100/60">Plan a session</p>
                <h2 className="mt-0.5 text-base font-black">Schedule a live class</h2>
              </div>
            </div>
          </div>

          <form onSubmit={handleSchedule} className="space-y-4 p-5 sm:p-6">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Session title</label>
              <input
                type="text"
                placeholder="e.g. Trading Strategy Live Review"
                value={title}
                onChange={e => setTitle(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Course</label>
              <select
                value={courseId}
                onChange={e => setCourseId(Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none transition focus:border-emerald-500 focus:bg-white"
              >
                {courses.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Meeting platform</label>
                <select
                  value={provider}
                  onChange={e => setProvider(e.target.value as 'zoom' | 'google_meet' | 'teams')}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm capitalize outline-none transition focus:border-emerald-500 focus:bg-white"
                >
                  <option value="zoom">Zoom</option>
                  <option value="google_meet">Google Meet</option>
                  <option value="teams">Microsoft Teams</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Date & time</label>
                <input
                  type="datetime-local"
                  value={dateTime}
                  onChange={e => setDateTime(e.target.value)}
                  required
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none transition focus:border-emerald-500 focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Duration (mins)</label>
                <select
                  value={durationMinutes}
                  onChange={e => setDurationMinutes(Number(e.target.value))}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-emerald-500 focus:bg-white"
                >
                  <option value={30}>30 minutes</option>
                  <option value={45}>45 minutes</option>
                  <option value={60}>60 minutes</option>
                  <option value={90}>90 minutes</option>
                  <option value={120}>120 minutes</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Timezone</label>
                <select
                  value={timezone}
                  onChange={e => setTimezone(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none focus:border-emerald-500 focus:bg-white"
                >
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York</option>
                  <option value="Europe/London">Europe/London</option>
                </select>
              </div>
            </div>

            {provider === 'zoom' && (
              <div className="space-y-2 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-900">
                    Zoom Meeting Options
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoCreateZoom && zoomApiActive}
                      disabled={!zoomApiActive}
                      onChange={e => setAutoCreateZoom(e.target.checked)}
                      className="rounded accent-emerald-700"
                    />
                    Auto-create via Zoom API
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={waitingRoom}
                      onChange={e => setWaitingRoom(e.target.checked)}
                      className="rounded accent-emerald-700"
                    />
                    Waiting room
                  </label>
                  <select
                    value={autoRecording}
                    onChange={e => setAutoRecording(e.target.value as 'cloud' | 'local' | 'none')}
                    className="rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px] font-bold outline-none"
                  >
                    <option value="cloud">Auto Record: Cloud</option>
                    <option value="local">Auto Record: Local</option>
                    <option value="none">Auto Record: Off</option>
                  </select>
                </div>
              </div>
            )}

            {!(provider === 'zoom' && autoCreateZoom && zoomApiActive) && (
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Meeting room link</label>
                <input
                  type="url"
                  value={meetingUrl}
                  onChange={e => setMeetingUrl(e.target.value)}
                  placeholder="Enter your meeting join URL"
                  required
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-xs outline-none transition placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Agenda / Training notes</label>
              <textarea
                rows={2}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Topics to cover during this session..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white"
              />
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-[11px] leading-5 text-emerald-900/70">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
              Learners enrolled in the course receive the student join link while your host start link stays private.
            </div>

            <button
              type="submit"
              disabled={creating || courses.length === 0}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-xs font-black text-white shadow-lg shadow-emerald-950/10 transition hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {creating ? <Clock className="h-4 w-4 animate-pulse" /> : <CheckCircle className="h-4 w-4" />}
              {creating ? 'Scheduling session...' : 'Schedule & announce'}
            </button>
          </form>
        </section>
        )}

        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3 px-1">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-700">Your calendar</p>
              <h2 className="mt-1 text-xl font-black tracking-tight text-slate-900">Scheduled sessions</h2>
            </div>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-bold text-slate-500 shadow-sm">
              {classes.length} total
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(item => (
                <div key={item} className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="h-4 w-28 rounded bg-slate-100" />
                  <div className="mt-5 h-5 w-2/3 rounded bg-slate-100" />
                  <div className="mt-3 h-3 w-1/2 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : classes.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-emerald-200 bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <Calendar className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-sm font-black text-slate-900">Your calendar is open</h3>
              <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-slate-500">
                Schedule a live class and it will appear here for you and your learners.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {classes.map(liveClass => {
                const sessionDate = new Date(liveClass.scheduled_start);
                const isLive = liveClass.status === 'live';
                const isUpcoming = isLive || (liveClass.status === 'scheduled' && sessionDate.getTime() >= Date.now());
                return (
                  <article
                    key={liveClass.id}
                    className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-200 hover:shadow-lg hover:shadow-emerald-950/5 sm:p-5"
                  >
                    <span
                      className={`absolute bottom-0 left-0 top-0 w-1 ${
                        isLive
                          ? 'bg-rose-500'
                          : isUpcoming
                          ? 'bg-gradient-to-b from-lime-300 to-emerald-700'
                          : 'bg-slate-200'
                      }`}
                    />
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <div className="flex shrink-0 items-center gap-3 sm:w-24 sm:flex-col sm:items-start sm:gap-0 sm:rounded-xl sm:bg-emerald-50 sm:p-3">
                        <Calendar className="h-4 w-4 text-emerald-700 sm:mb-2" />
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-wider text-emerald-800/60">
                            {sessionDate.toLocaleDateString(undefined, { month: 'short' })}
                          </p>
                          <p className="text-lg font-black leading-none text-emerald-900">
                            {sessionDate.toLocaleDateString(undefined, { day: '2-digit' })}
                          </p>
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wide text-emerald-800">
                            {liveClass.meeting_provider.replace('_', ' ')}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 text-[10px] font-bold ${
                              isLive ? 'text-rose-600' : isUpcoming ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isLive ? 'bg-rose-500 animate-pulse' : isUpcoming ? 'bg-emerald-500' : 'bg-slate-300'
                              }`}
                            />
                            {isLive ? 'Live Now' : liveClass.status === 'cancelled' ? 'Cancelled' : isUpcoming ? 'Upcoming' : 'Completed'}
                          </span>
                          {liveClass.zoom_meeting_id && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                              ID: {liveClass.zoom_meeting_id}
                            </span>
                          )}
                          {liveClass.meeting_password && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
                              <KeyRound className="h-3 w-3" />
                              {liveClass.meeting_password}
                            </span>
                          )}
                        </div>
                        <h3 className="truncate text-sm font-black text-slate-900 transition-colors group-hover:text-emerald-800">
                          {liveClass.title}
                        </h3>
                        <p className="mt-1 truncate text-xs text-slate-500">{liveClass.course_title || 'General course'}</p>
                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-semibold text-slate-400">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5" />
                            {sessionDate.toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-emerald-700">
                            <Users className="h-3.5 w-3.5" />
                            {liveClass.watching_count || 0} watching now · {liveClass.attended_count || 0} attended · {liveClass.participants_count || 0} registered
                          </span>
                          {liveClass.staff_report && (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <FileText className="h-3 w-3" />
                              Report submitted
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {liveClass.status !== 'completed' && liveClass.status !== 'cancelled' && (
                          <button
                            type="button"
                            disabled={startingId === liveClass.id}
                            onClick={() => handleStartHostMeeting(liveClass)}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 text-xs font-bold text-white transition hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            {startingId === liveClass.id ? 'Starting...' : isLive ? 'Join Host' : 'Start Meeting'}
                          </button>
                        )}
                        {isLive && (
                          <button
                            type="button"
                            disabled={startingId === liveClass.id}
                            onClick={() => handleEndLiveSession(liveClass)}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 transition hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                          >
                            End Session
                          </button>
                        )}
                        <button
                          type="button"
                          disabled
                          title="Participant tracking is unavailable through the staff API"
                          onClick={() => handleOpenParticipants(liveClass, false)}
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                        >
                          <Users className="h-3.5 w-3.5 text-emerald-700" />
                          Participants unavailable
                        </button>
                        <button
                          type="button"
                          disabled
                          title="Session reports are unavailable through the staff API"
                          onClick={() => {
                            setReportClass(liveClass);
                            setReportText(liveClass.staff_report || '');
                          }}
                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5 text-indigo-600" />
                          Report unavailable
                        </button>
                        {liveClass.zoom_meeting_id && (
                          <button
                            type="button"
                            disabled
                            onClick={() => handleSyncRecording(liveClass)}
                            title="Recording sync is unavailable through the staff API"
                            className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
                          >
                            <RefreshCw className={`h-3.5 w-3.5 ${syncingRecId === liveClass.id ? 'animate-spin' : ''}`} />
                          </button>
                        )}
                        {liveClass.recording_url &&
                          !liveClass.recording_url.toLowerCase().includes('zoom.us/j/') &&
                          !liveClass.recording_url.toLowerCase().includes('zoom.us/s/') && (
                          <a
                            href={liveClass.recording_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-9 items-center gap-1 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700"
                          >
                            <PlayCircle className="h-3.5 w-3.5" />
                            Recording
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Participants Modal */}
      {selectedClass && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#102e24] px-6 py-4 text-white">
              <div>
                <h3 className="text-sm font-black">{selectedClass.title} — Participants</h3>
                <p className="text-[11px] text-emerald-100/70">
                  {participants.filter(p => p.status === 'attended').length} attended · {participants.length} total records
                </p>
              </div>
              <div className="flex items-center gap-2">
                {selectedClass.zoom_meeting_id && (
                  <button
                    type="button"
                    onClick={() => handleOpenParticipants(selectedClass, true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold hover:bg-white/20 cursor-pointer"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingParticipants ? 'animate-spin' : ''}`} />
                    Sync Zoom
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedClass(null)}
                  className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto p-5">
              {loadingParticipants ? (
                <p className="py-8 text-center text-xs text-slate-500">Loading participants...</p>
              ) : participants.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">No participants recorded yet.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 text-[10px] font-black uppercase text-slate-400">
                    <tr>
                      <th className="pb-2">Attendee</th>
                      <th className="pb-2">Status</th>
                      <th className="pb-2">Joined / Left</th>
                      <th className="pb-2 text-right">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {participants.map(p => (
                      <tr key={p.id}>
                        <td className="py-2.5">
                          <p className="font-bold text-slate-900">{p.student_name || p.participant_name || 'Zoom Attendee'}</p>
                          <p className="font-mono text-[10px] text-slate-400">{p.student_email || p.participant_email || '—'}</p>
                        </td>
                        <td className="py-2.5">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            p.status === 'attended' ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700'
                          }`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-[10px] text-slate-500">
                          {p.joined_at ? new Date(p.joined_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                          {p.left_at ? ` – ${new Date(p.left_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                        </td>
                        <td className="py-2.5 text-right font-semibold text-slate-600">
                          {p.attendance_minutes ? `${p.attendance_minutes}m` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Submit Meeting Report Modal */}
      {reportClass && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#102e24] px-6 py-4 text-white">
              <div>
                <h3 className="text-sm font-black">Submit Meeting Report</h3>
                <p className="text-[11px] text-emerald-100/70">{reportClass.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setReportClass(null)}
                className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitReport} className="space-y-4 p-6">
              <textarea
                rows={5}
                required
                value={reportText}
                onChange={e => setReportText(e.target.value)}
                placeholder="Summarize session outcomes, student engagement, follow-up actions, or technical notes..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-emerald-500 focus:bg-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportClass(null)}
                  className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingReport}
                  className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {savingReport ? 'Saving...' : 'Save Meeting Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
