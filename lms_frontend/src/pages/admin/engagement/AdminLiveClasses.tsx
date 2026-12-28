import React, { useState, useEffect, useMemo } from 'react';
import { 
  Video, 
  Search, 
  Plus, 
  Calendar, 
  Clock, 
  Users, 
  ExternalLink, 
  Play, 
  CheckCircle2, 
  XCircle, 
  Radio,
  RefreshCw,
  Download,
  Filter,
  Copy,
  Check,
  Edit3,
  Trash2,
  Eye,
  AlertCircle,
  X,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  User as UserIcon,
  Monitor,
  GraduationCap,
  FileText,
  BarChart2,
  Mail,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Info,
  ShieldCheck,
  Share2,
  Zap,
  PlayCircle,
  KeyRound,
  UserPlus
} from 'lucide-react';
import { api } from '../../../services/api';
import { LiveClass, LiveClassesPageStats, Course, User as UserType, LiveClassParticipant, ZoomIntegrationStatus, ZoomWebhookLog, ZoomRecording } from '../../../types';
import { useAuth } from '../../../context/AuthContext';
import { AdminSectionHeader } from '../../../components/admin';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { useFocusTrap } from '../../../hooks/useFocusTrap';

const mapLiveClassItem = (c: any): LiveClass => ({
  ...c,
  id: c.id,
  course_id: c.course?.id || c.course_id || 0,
  course_title: c.course?.title || c.course_title || 'Untitled Course',
  instructor_id: c.instructor?.id || c.instructor_id || 0,
  instructor_name: c.instructor_name || c.instructor?.email || 'Instructor',
  instructor_email: c.instructor_email || c.instructor?.email || '',
  title: c.title,
  description: c.description || '',
  meeting_provider: c.meeting_provider || 'zoom',
  meeting_url: c.meeting_url || '',
  scheduled_start: c.scheduled_start || new Date().toISOString(),
  scheduled_end: c.scheduled_end || new Date().toISOString(),
  recording_url: c.recording_url || '',
  status: c.status || 'scheduled',
  participants_count: c.participants_count || (c.participants ? c.participants.length : 0),
  is_registered: !!c.is_registered,
});

// Helper to convert ISO string to YYYY-MM-DDTHH:mm for datetime-local input
const toDatetimeLocal = (isoStr?: string): string => {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

// Default start: today + 1 hour, rounded to next 30 min
const getDefaultStart = (): string => {
  const d = new Date();
  d.setHours(d.getHours() + 1);
  d.setMinutes(d.getMinutes() > 30 ? 60 : 30, 0, 0);
  return toDatetimeLocal(d.toISOString());
};

// Default end: start + 60 minutes
const getDefaultEnd = (startLocal?: string): string => {
  const d = startLocal ? new Date(startLocal) : new Date();
  if (isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setHours(fallback.getHours() + 2);
    return toDatetimeLocal(fallback.toISOString());
  }
  d.setMinutes(d.getMinutes() + 60);
  return toDatetimeLocal(d.toISOString());
};

// Formatter for MM/DD/YYYY
const formatDateSlash = (dateStr?: string): string => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const year = d.getFullYear();
  return `${month}/${day}/${year}`;
};

// Formatter for 12-hour AM/PM time
const formatTimeAmPm = (dateStr?: string): string => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
};

// Duration calculation formatter
const formatDurationSimple = (startStr?: string, endStr?: string): string => {
  if (!startStr || !endStr) return '1 hr';
  const start = new Date(startStr).getTime();
  const end = new Date(endStr).getTime();
  if (isNaN(start) || isNaN(end) || end <= start) return '1 hr';
  const mins = Math.round((end - start) / 60000);
  if (mins === 60) return '1 hr';
  if (mins < 60) return `${mins} mins`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs} hr ${remMins} min` : `${hrs} hr${hrs > 1 ? 's' : ''}`;
};

export const AdminLiveClasses: React.FC = () => {
  const { user: currentUser } = useAuth();

  // Primary Data
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [instructors, setInstructors] = useState<UserType[]>([]);
  const [students, setStudents] = useState<UserType[]>([]);
  const [zoomStatus, setZoomStatus] = useState<ZoomIntegrationStatus | null>(null);
  const [webhookLogs, setWebhookLogs] = useState<ZoomWebhookLog[]>([]);
  const [showZoomModal, setShowZoomModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters, Sorting & Backend Pagination
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'scheduled' | 'live' | 'completed' | 'cancelled'>('all');
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'start_asc' | 'start_desc' | 'attendees_desc' | 'title_asc'>('start_asc');

  // Pagination & Stats
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [totalFilteredCount, setTotalFilteredCount] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [stats, setStats] = useState<LiveClassesPageStats>({
    total_count: 0,
    live_count: 0,
    upcoming_count: 0,
    completed_count: 0,
    cancelled_count: 0,
    total_attendees: 0,
    completion_rate: 100,
  });

  // Feedback & Copy tooltips
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingClass, setEditingClass] = useState<LiveClass | null>(null);
  const [viewingClass, setViewingClass] = useState<LiveClass | null>(null);
  const [deletingClass, setDeletingClass] = useState<LiveClass | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Agenda Accordion toggle inside View Modal
  const [agendaExpanded, setAgendaExpanded] = useState(false);

  // Participant Roster & Zoom Sync inside Viewing Modal
  const [participants, setParticipants] = useState<LiveClassParticipant[]>([]);
  const [loadingParticipants, setLoadingParticipants] = useState(false);
  const [rosterSearch, setRosterSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<number>(0);
  const [syncingZoomData, setSyncingZoomData] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [uploadingRecording, setUploadingRecording] = useState(false);
  const [recordings, setRecordings] = useState<ZoomRecording[]>([]);

  // Form State: Create
  const [createForm, setCreateForm] = useState({
    title: '',
    course_id: 0,
    instructor_id: 0,
    meeting_provider: 'zoom' as LiveClass['meeting_provider'],
    meeting_url: '',
    scheduled_start: getDefaultStart(),
    scheduled_end: getDefaultEnd(getDefaultStart()),
    timezone: 'Asia/Kolkata',
    auto_recording: 'cloud' as 'cloud' | 'local' | 'none',
    waiting_room: true,
    join_before_host: false,
    mute_upon_entry: true,
    registration_required: false,
    auto_create_zoom: true,
    description: '',
    recording_url: ''
  });

  // Form State: Edit
  const [editForm, setEditForm] = useState({
    title: '',
    course_id: 0,
    instructor_id: 0,
    meeting_provider: 'zoom' as LiveClass['meeting_provider'],
    meeting_url: '',
    scheduled_start: '',
    scheduled_end: '',
    timezone: 'Asia/Kolkata',
    auto_recording: 'cloud' as 'cloud' | 'local' | 'none',
    waiting_room: true,
    join_before_host: false,
    mute_upon_entry: true,
    registration_required: false,
    description: '',
    recording_url: '',
    status: 'scheduled' as LiveClass['status']
  });

  const showNotification = (type: 'success' | 'error' | 'info', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4500);
  };

  useEscapeKey(Boolean(showCreateModal || editingClass || viewingClass || deletingClass || showZoomModal), () => {
    if (submitting) return;
    setShowCreateModal(false);
    setEditingClass(null);
    setViewingClass(null);
    setDeletingClass(null);
    setShowZoomModal(false);
  });

  const viewModalRef = useFocusTrap<HTMLDivElement>(Boolean(viewingClass));
  const createModalRef = useFocusTrap<HTMLDivElement>(showCreateModal);
  const editModalRef = useFocusTrap<HTMLDivElement>(Boolean(editingClass));
  const deleteModalRef = useFocusTrap<HTMLDivElement>(Boolean(deletingClass));
  const zoomModalRef = useFocusTrap<HTMLDivElement>(showZoomModal);

  // Load Reference Data (Courses, Hosts, Students, Zoom Config)
  const loadReferenceData = async () => {
    try {
      const [coursesPage, usersPage, zStatus] = await Promise.all([
        api.getCoursesPaginated({ page: 1, page_size: 100 }).catch(() => ({ results: [] as Course[] })),
        api.getUsersPaginated({ page: 1, page_size: 100 }).catch(() => ({ results: [] as UserType[] })),
        api.getZoomIntegrationStatus().catch(() => null),
      ]);
      const cData = coursesPage.results || [];
      const uData = usersPage.results || [];

      setZoomStatus(zStatus);
      if (zStatus && !zStatus.configured) {
        setCreateForm(prev => ({ ...prev, auto_create_zoom: false }));
      }
      if (zStatus?.default_timezone) {
        setCreateForm(prev => ({ ...prev, timezone: zStatus.default_timezone }));
      }

      setCourses(cData);

      const eligibleHosts = uData.filter(
        (u: UserType) => u.role === 'instructor' || u.role === 'staff' || u.role === 'admin' || u.is_staff
      );
      setInstructors(eligibleHosts.length > 0 ? eligibleHosts : uData);

      const studentUsers = uData.filter((u: UserType) => u.role === 'student' || (!u.is_staff && !u.is_superuser));
      setStudents(studentUsers);
      if (studentUsers.length > 0 && !selectedStudentId) {
        setSelectedStudentId(studentUsers[0].id);
      }

      if (cData.length > 0 && !createForm.course_id) {
        setCreateForm(prev => ({
          ...prev,
          course_id: cData[0].id
        }));
      }
      if (currentUser && !createForm.instructor_id) {
        setCreateForm(prev => ({
          ...prev,
          instructor_id: currentUser.id
        }));
      }
    } catch (err) {
      console.error('Failed to load live class reference data', err);
    }
  };

  const loadAll = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    await loadReferenceData();
    setReloadKey((k) => k + 1);
    if (isRefresh) {
      showNotification('success', 'Live sessions and rosters reloaded.');
    }
  };

  useEffect(() => {
    loadReferenceData();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const loadLiveClassesPage = async () => {
      setLoading(true);
      try {
        const data = await api.getLiveClassesPaginated({
          page: currentPage,
          page_size: pageSize,
          status: statusFilter,
          provider: providerFilter,
          course: courseFilter,
          search: debouncedSearch,
          sort_by: sortBy,
          include_stats: true,
        });
        if (!active) return;
        const nextTotalPages = Math.max(1, Math.ceil(data.count / pageSize));
        if (currentPage > nextTotalPages && data.count > 0) {
          setCurrentPage(nextTotalPages);
          return;
        }
        setClasses((data.results || []).map(mapLiveClassItem));
        setTotalFilteredCount(data.count);
        if (data.stats) {
          setStats(data.stats);
        }
      } catch (err) {
        if (!active) return;
        console.error('Failed to load live classes', err);
        setClasses([]);
        setTotalFilteredCount(0);
        showNotification('error', 'Unable to retrieve live class records.');
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };
    loadLiveClassesPage();
    return () => {
      active = false;
    };
  }, [currentPage, pageSize, debouncedSearch, statusFilter, providerFilter, courseFilter, sortBy, reloadKey]);

  // Fetch participants & recordings when viewing a class
  const handleOpenDetails = async (item: LiveClass) => {
    setViewingClass(item);
    setAgendaExpanded(false);
    setRosterSearch('');
    setSyncNotice(null);
    setLoadingParticipants(true);
    setParticipants([]);
    setRecordings(item.recordings || []);
    try {
      const [list, recRes] = await Promise.all([
        api.getLiveClassParticipants(item.id),
        api.getLiveClassRecordings(item.id, false).catch(() => null),
      ]);
      setParticipants(list);
      if (recRes?.recordings) {
        setRecordings(recRes.recordings);
      }
    } catch (err) {
      console.error('Failed to fetch participants', err);
    } finally {
      setLoadingParticipants(false);
    }
  };

  const handleStartAsHost = async (item: LiveClass) => {
    try {
      const res = await api.startLiveClass(item.id, true);
      if (res?.start_url) {
        setClasses(prev => prev.map(c => (c.id === item.id ? { ...c, status: 'live' } : c)));
        if (viewingClass?.id === item.id) {
          setViewingClass(prev => (prev ? { ...prev, status: 'live' } : null));
        }
        window.open(res.start_url, '_blank', 'noopener,noreferrer');
        showNotification('success', 'Host session started! Launching Zoom host link.');
      } else if (item.meeting_url) {
        window.open(item.meeting_url, '_blank', 'noopener,noreferrer');
      } else {
        showNotification('error', 'No host start link available for this session.');
      }
    } catch {
      showNotification('error', 'Failed to start host meeting.');
    }
  };

  const handleSyncZoomParticipants = async (item: LiveClass) => {
    setSyncingZoomData(true);
    setSyncNotice(null);
    try {
      const res = await api.syncLiveClassParticipants(item.id);
      setParticipants(res.results);
      setClasses(prev =>
        prev.map(c =>
          c.id === item.id
            ? { ...c, attended_count: res.attended_count, participants_count: res.registered_count }
            : c
        )
      );
      if (viewingClass?.id === item.id) {
        setViewingClass(prev =>
          prev ? { ...prev, attended_count: res.attended_count, participants_count: res.registered_count } : null
        );
      }
      if (res.sync_error) {
        setSyncNotice(res.sync_error);
        showNotification('info', res.sync_error);
      } else {
        showNotification('success', `Synced Zoom attendance (${res.attended_count} attended).`);
      }
    } catch {
      showNotification('error', 'Could not sync participants from Zoom.');
    } finally {
      setSyncingZoomData(false);
    }
  };

  const handleMarkAttended = async (item: LiveClass, p: LiveClassParticipant) => {
    const res = await api.markLiveClassAttended(item.id, {
      student_id: (p.student_id || p.student) ?? undefined,
      participant_name: p.student_name || p.participant_name,
      participant_email: p.student_email || p.participant_email,
    });
    if (res) {
      const list = await api.getLiveClassParticipants(item.id);
      setParticipants(list);
      setClasses(prev =>
        prev.map(c => (c.id === item.id ? { ...c, attended_count: res.attended_count } : c))
      );
      if (viewingClass?.id === item.id) {
        setViewingClass(prev => (prev ? { ...prev, attended_count: res.attended_count } : null));
      }
      showNotification('success', `Marked ${res.participant.student_name || 'attendee'} as attended.`);
    } else {
      showNotification('error', 'Could not mark attendee.');
    }
  };

  const handleSyncZoomRecordings = async (item: LiveClass) => {
    setSyncingZoomData(true);
    try {
      const res = await api.getLiveClassRecordings(item.id, true);
      if (res) {
        setRecordings(res.recordings || []);
        if (res.recording_url) {
          setClasses(prev => prev.map(c => (c.id === item.id ? { ...c, recording_url: res.recording_url, recordings: res.recordings } : c)));
          if (viewingClass?.id === item.id) {
            setViewingClass(prev => (prev ? { ...prev, recording_url: res.recording_url, recordings: res.recordings } : null));
          }
          showNotification('success', 'Cloud recording synced from Zoom!');
        } else {
          showNotification('info', res.sync_error || 'No cloud recording files found on Zoom yet.');
        }
      }
    } finally {
      setSyncingZoomData(false);
    }
  };

  const handleAssignStudent = async (item: LiveClass) => {
    if (!selectedStudentId) return;
    const updated = await api.toggleRegisterLiveClass(item.id, selectedStudentId);
    if (updated) {
      setClasses(prev => prev.map(c => (c.id === item.id ? { ...c, ...updated } : c)));
      if (viewingClass?.id === item.id) {
        setViewingClass(prev => (prev ? { ...prev, ...updated } : null));
      }
      const list = await api.getLiveClassParticipants(item.id);
      setParticipants(list);
      showNotification('success', 'Student assigned to live meeting.');
    } else {
      showNotification('error', 'Failed to assign student to meeting.');
    }
  };

  const handleRemoveRegistrant = async (item: LiveClass, userId: number) => {
    const ok = await api.removeLiveClassRegistrant(item.id, userId);
    if (ok) {
      const list = await api.getLiveClassParticipants(item.id);
      setParticipants(list);
      setClasses(prev =>
        prev.map(c => (c.id === item.id ? { ...c, participants_count: Math.max(0, (c.participants_count || 1) - 1) } : c))
      );
      showNotification('success', 'Student removed from meeting.');
    } else {
      showNotification('error', 'Failed to remove registrant.');
    }
  };

  const handleOpenZoomSetup = async () => {
    setShowZoomModal(true);
    const logs = await api.getZoomWebhookLogs();
    setWebhookLogs(logs);
  };

  const handleUploadRecording = async (file: File, isEdit = false) => {
    setUploadingRecording(true);
    try {
      const res = await api.uploadFile(file, 'recordings');
      const uploadedUrl = res?.full_url || res?.url || '';
      if (uploadedUrl) {
        if (isEdit) {
          setEditForm(prev => ({ ...prev, recording_url: uploadedUrl }));
        } else {
          setCreateForm(prev => ({ ...prev, recording_url: uploadedUrl }));
        }
        showNotification('success', 'Recording video uploaded successfully.');
      } else {
        showNotification('error', 'Failed to upload recording file.');
      }
    } catch {
      showNotification('error', 'Error uploading recording video.');
    } finally {
      setUploadingRecording(false);
    }
  };

  // Open Edit Modal with Pre-populated data
  const handleOpenEdit = (item: LiveClass) => {
    setEditingClass(item);
    setEditForm({
      title: item.title || '',
      course_id: item.course_id || (courses.length > 0 ? courses[0].id : 0),
      instructor_id: item.instructor_id || (instructors.length > 0 ? instructors[0].id : 0),
      meeting_provider: item.meeting_provider || 'zoom',
      meeting_url: item.meeting_url || '',
      scheduled_start: toDatetimeLocal(item.scheduled_start),
      scheduled_end: toDatetimeLocal(item.scheduled_end),
      timezone: item.timezone || zoomStatus?.default_timezone || 'Asia/Kolkata',
      auto_recording: item.auto_recording || 'cloud',
      waiting_room: item.waiting_room ?? true,
      join_before_host: item.join_before_host ?? false,
      mute_upon_entry: item.mute_upon_entry ?? true,
      registration_required: item.registration_required ?? false,
      description: item.description || '',
      recording_url: item.recording_url || '',
      status: item.status || 'scheduled'
    });
  };

  // Add Duration Helper (+45m, +60m, +90m, +120m)
  const handleAdjustDuration = (mins: number, isEdit = false) => {
    if (isEdit) {
      const base = editForm.scheduled_start ? new Date(editForm.scheduled_start) : new Date();
      if (!isNaN(base.getTime())) {
        base.setMinutes(base.getMinutes() + mins);
        setEditForm(prev => ({ ...prev, scheduled_end: toDatetimeLocal(base.toISOString()) }));
      }
    } else {
      const base = createForm.scheduled_start ? new Date(createForm.scheduled_start) : new Date();
      if (!isNaN(base.getTime())) {
        base.setMinutes(base.getMinutes() + mins);
        setCreateForm(prev => ({ ...prev, scheduled_end: toDatetimeLocal(base.toISOString()) }));
      }
    }
  };

  // Copy Meeting Link to Clipboard
  const handleCopyLink = async (url: string, id: number) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      showNotification('success', 'Meeting link copied to clipboard.');
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      showNotification('error', 'Unable to copy link to clipboard.');
    }
  };

  // Handle Create Live Class
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.title.trim()) {
      showNotification('error', 'Please provide a valid session topic/title.');
      return;
    }

    const targetCourseId = createForm.course_id || (courses.length > 0 ? courses[0].id : 0);
    if (!targetCourseId) {
      showNotification('error', 'Please select a parent course for this session.');
      return;
    }

    if (!createForm.scheduled_start || !createForm.scheduled_end) {
      showNotification('error', 'Please specify both start and end times.');
      return;
    }

    const startDate = new Date(createForm.scheduled_start);
    const endDate = new Date(createForm.scheduled_end);

    if (endDate <= startDate) {
      showNotification('error', 'Session end time must be after the start time.');
      return;
    }

    const shouldAutoZoom =
      createForm.meeting_provider === 'zoom' &&
      createForm.auto_create_zoom &&
      Boolean(zoomStatus?.configured);

    if (!shouldAutoZoom && !createForm.meeting_url.trim()) {
      showNotification('error', 'Please enter a valid meeting URL or enable Auto-create via Zoom API.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        course_id: targetCourseId,
        course: targetCourseId,
        instructor_id: createForm.instructor_id || currentUser?.id,
        instructor: createForm.instructor_id || currentUser?.id,
        title: createForm.title.trim(),
        description: createForm.description.trim(),
        meeting_provider: createForm.meeting_provider,
        meeting_url: shouldAutoZoom ? '' : createForm.meeting_url.trim(),
        scheduled_start: startDate.toISOString(),
        scheduled_end: endDate.toISOString(),
        timezone: createForm.timezone,
        auto_recording: createForm.auto_recording,
        waiting_room: createForm.waiting_room,
        join_before_host: createForm.join_before_host,
        mute_upon_entry: createForm.mute_upon_entry,
        registration_required: createForm.registration_required,
        auto_create_zoom: shouldAutoZoom,
        recording_url: createForm.recording_url.trim() || undefined,
        status: 'scheduled'
      };

      const created = await api.createLiveClass(payload);
      if (created) {
        const matchedCourse = courses.find(c => c.id === targetCourseId);
        const matchedHost = instructors.find(i => i.id === payload.instructor);
        const enriched: LiveClass = {
          ...created,
          course_id: targetCourseId,
          course_title: matchedCourse?.title || created.course_title || 'Course',
          instructor_id: payload.instructor,
          instructor_name: matchedHost ? `${matchedHost.first_name} ${matchedHost.last_name}`.trim() || matchedHost.username : created.instructor_name,
          instructor_email: matchedHost?.email || created.instructor_email,
          participants_count: 0
        };

        setClasses(prev => [enriched, ...prev]);
        setShowCreateModal(false);
        setReloadKey((k) => k + 1);
        setCreateForm({
          title: '',
          course_id: courses.length > 0 ? courses[0].id : 0,
          instructor_id: currentUser ? currentUser.id : 0,
          meeting_provider: 'zoom',
          meeting_url: '',
          scheduled_start: getDefaultStart(),
          scheduled_end: getDefaultEnd(getDefaultStart()),
          timezone: zoomStatus?.default_timezone || 'Asia/Kolkata',
          auto_recording: 'cloud',
          waiting_room: true,
          join_before_host: false,
          mute_upon_entry: true,
          registration_required: false,
          auto_create_zoom: Boolean(zoomStatus?.configured),
          description: '',
          recording_url: ''
        });
        const baseMsg = created.zoom_synced
          ? `Zoom meeting "${enriched.title}" created (ID: ${created.zoom_meeting_id})!`
          : created.zoom_message || `Live stream "${enriched.title}" successfully scheduled!`;
        const emailCount = created.email_sent_count ?? 0;
        const emailSuffix = created.email_error
          ? ' (Email delivery failed — verify mail server is running.)'
          : emailCount > 0
            ? created.email_queued
              ? ` Sending meeting link email to ${emailCount} student(s).`
              : ` Meeting link emailed to ${emailCount} student(s).`
            : '';
        showNotification('success', `${baseMsg}${emailSuffix}`);
      } else {
        showNotification('error', 'Failed to schedule live stream. Please check server logs.');
      }
    } catch (err: any) {
      console.error('Error creating live class', err);
      showNotification('error', err?.message || 'Server error while creating live class.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Edit Live Class
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClass || !editForm.title.trim()) return;

    const startDate = new Date(editForm.scheduled_start);
    const endDate = new Date(editForm.scheduled_end);

    if (endDate <= startDate) {
      showNotification('error', 'Session end time must be after the start time.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        course_id: editForm.course_id,
        course: editForm.course_id,
        instructor_id: editForm.instructor_id,
        instructor: editForm.instructor_id,
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        meeting_provider: editForm.meeting_provider,
        meeting_url: editForm.meeting_url.trim(),
        scheduled_start: startDate.toISOString(),
        scheduled_end: endDate.toISOString(),
        timezone: editForm.timezone,
        auto_recording: editForm.auto_recording,
        waiting_room: editForm.waiting_room,
        join_before_host: editForm.join_before_host,
        mute_upon_entry: editForm.mute_upon_entry,
        registration_required: editForm.registration_required,
        recording_url: editForm.recording_url.trim() || undefined,
        status: editForm.status
      };

      const updated = await api.updateLiveClass(editingClass.id, payload);
      if (updated) {
        const matchedCourse = courses.find(c => c.id === editForm.course_id);
        const matchedHost = instructors.find(i => i.id === editForm.instructor_id);

        const enriched: LiveClass = {
          ...editingClass,
          ...updated,
          course_id: editForm.course_id,
          course_title: matchedCourse?.title || editingClass.course_title,
          instructor_id: editForm.instructor_id,
          instructor_name: matchedHost ? `${matchedHost.first_name} ${matchedHost.last_name}`.trim() || matchedHost.username : editingClass.instructor_name,
          instructor_email: matchedHost?.email || editingClass.instructor_email,
          status: editForm.status
        };

        setClasses(prev => prev.map(c => c.id === editingClass.id ? enriched : c));
        if (viewingClass?.id === editingClass.id) {
          setViewingClass(enriched);
        }
        setEditingClass(null);
        setReloadKey((k) => k + 1);
        showNotification('success', `Session "${enriched.title}" updated successfully.`);
      } else {
        showNotification('error', 'Failed to update live class details.');
      }
    } catch (err) {
      console.error('Error updating live class', err);
      showNotification('error', 'An error occurred while updating the live class.');
    } finally {
      setSubmitting(false);
    }
  };

  // Quick Status Transition (e.g. Go Live, End/Complete, Cancel, Reschedule)
  const handleQuickStatus = async (item: LiveClass, newStatus: LiveClass['status'], closeDetailsModal = false) => {
    // Optimistic update
    setClasses(prev => prev.map(c => c.id === item.id ? { ...c, status: newStatus } : c));
    if (viewingClass?.id === item.id) {
      if (closeDetailsModal && newStatus === 'completed') {
        setViewingClass(null);
      } else {
        setViewingClass(prev => prev ? { ...prev, status: newStatus } : null);
      }
    }

    try {
      if (newStatus === 'completed') {
        const res = await api.endLiveClass(item.id);
        if (res) {
          setClasses(prev => prev.map(c => c.id === item.id ? { ...c, ...res, status: 'completed' } : c));
          setReloadKey((k) => k + 1);
          showNotification(
            'success',
            res.zoom_ended
              ? `Live session "${item.title}" ended on Zoom (${res.attended_count ?? 0} attended) and closed.`
              : res.zoom_message || `Live session "${item.title}" marked as completed (${res.attended_count ?? 0} attended).`
          );
          return;
        }
      }

      const res = await api.updateLiveClass(item.id, { status: newStatus });
      if (res) {
        setReloadKey((k) => k + 1);
        showNotification('success', `Session status changed to "${newStatus.toUpperCase()}".`);
      } else {
        if (newStatus === 'cancelled') {
          await api.cancelLiveClass(item.id);
          setReloadKey((k) => k + 1);
          showNotification('success', 'Session marked as cancelled.');
        } else {
          loadAll();
          showNotification('info', `Status updated to ${newStatus}.`);
        }
      }
    } catch (err) {
      console.error('Error updating status', err);
      showNotification('error', 'Could not update session status.');
      loadAll();
    }
  };

  // Handle Delete Confirmation
  const handleConfirmDelete = async () => {
    if (!deletingClass) return;
    setSubmitting(true);
    try {
      const ok = await api.deleteLiveClass(deletingClass.id);
      if (ok) {
        setClasses(prev => prev.filter(c => c.id !== deletingClass.id));
        if (viewingClass?.id === deletingClass.id) {
          setViewingClass(null);
        }
        showNotification('success', `Session "${deletingClass.title}" has been deleted.`);
        setDeletingClass(null);
        setReloadKey((k) => k + 1);
      } else {
        showNotification('error', 'Failed to delete live class session.');
      }
    } catch (err) {
      console.error('Error deleting live class', err);
      showNotification('error', 'Server error while deleting session.');
    } finally {
      setSubmitting(false);
    }
  };

  // Export Filtered Table Data to CSV
  const handleExportCSV = () => {
    if (classes.length === 0) {
      showNotification('info', 'No live class records available to export.');
      return;
    }

    const headers = ['ID', 'Topic', 'Course', 'Instructor Name', 'Instructor Email', 'Provider', 'Meeting URL', 'Start Time', 'End Time', 'Status', 'Attended Users', 'Registered Seats'];
    const rows = classes.map(c => [
      c.id,
      `"${(c.title || '').replace(/"/g, '""')}"`,
      `"${(c.course_title || '').replace(/"/g, '""')}"`,
      `"${(c.instructor_name || '').replace(/"/g, '""')}"`,
      `"${(c.instructor_email || '').replace(/"/g, '""')}"`,
      c.meeting_provider,
      `"${(c.meeting_url || '').replace(/"/g, '""')}"`,
      new Date(c.scheduled_start).toISOString(),
      new Date(c.scheduled_end).toISOString(),
      c.status,
      c.attended_count || 0,
      c.participants_count || 0
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `lms_live_classes_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification('success', `Exported ${classes.length} live classes to CSV.`);
  };

  // Dynamic KPI Metrics (from backend stats)
  const totalCount = stats.total_count;
  const liveCount = stats.live_count;
  const upcomingCount = stats.upcoming_count;
  const completedCount = stats.completed_count;
  const cancelledCount = stats.cancelled_count;
  const totalAttendees = stats.total_attendees;
  const completionRate = stats.completion_rate;

  // Backend Pagination Bounds
  const totalPages = Math.max(1, Math.ceil(totalFilteredCount / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startItem = totalFilteredCount === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
  const endItem = Math.min((safeCurrentPage - 1) * pageSize + classes.length, totalFilteredCount);

  // Filtered Roster inside the viewing modal
  const filteredParticipants = useMemo(() => {
    if (!rosterSearch.trim()) return participants;
    const q = rosterSearch.toLowerCase();
    return participants.filter(p => 
      (p.student_name || '').toLowerCase().includes(q) ||
      (p.student_email || '').toLowerCase().includes(q)
    );
  }, [participants, rosterSearch]);

  // Relative Time Display helper for table
  const getRelativeTimeBadge = (startStr: string, endStr: string, status: LiveClass['status']) => {
    const now = Date.now();
    const start = new Date(startStr).getTime();
    const end = new Date(endStr).getTime();

    if (status === 'live') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
          <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden="true"></span>
          Live Streaming
        </span>
      );
    }
    if (status === 'completed') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          Finished
        </span>
      );
    }
    if (status === 'cancelled') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
          <XCircle className="w-3 h-3 text-slate-400" />
          Cancelled
        </span>
      );
    }

    const diffMs = start - now;
    const diffMinutes = Math.round(diffMs / 60000);
    const diffHours = Math.round(diffMs / 3600000);
    const diffDays = Math.round(diffMs / 86400000);

    if (diffMinutes < 0) {
      if (end > now) {
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3 h-3 text-amber-600" />
            In Progress
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-500 border border-slate-200">
          Ended
        </span>
      );
    }
    if (diffMinutes <= 60) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 animate-pulse">
          <Clock className="w-3 h-3 text-amber-600" />
          Starts in {diffMinutes}m
        </span>
      );
    }
    if (diffHours < 24) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
          <Clock className="w-3 h-3 text-emerald-600" />
          Starts in {diffHours}h
        </span>
      );
    }
    if (diffDays === 1) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
          Tomorrow
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-50 text-slate-600 border border-slate-200">
        In {diffDays} days
      </span>
    );
  };

  // Provider Badge & Logo Formatter for Table
  const getProviderBadge = (provider: LiveClass['meeting_provider']) => {
    switch (provider) {
      case 'zoom':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-extrabold text-[10px] uppercase tracking-wider shadow-2xs">
            <Video className="w-3 h-3 text-emerald-600 fill-emerald-600" />
            Zoom Video
          </span>
        );
      case 'google_meet':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 font-extrabold text-[10px] uppercase tracking-wider shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>
            Google Meet
          </span>
        );
      case 'teams':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 font-extrabold text-[10px] uppercase tracking-wider shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
            MS Teams
          </span>
        );
      case 'builtin':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-extrabold text-[10px] uppercase tracking-wider shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            WebRTC Builtin
          </span>
        );
    }
  };

  // Provider Label for the Modal Pill Badge
  const getProviderDisplayLabel = (provider?: LiveClass['meeting_provider']) => {
    switch (provider) {
      case 'zoom': return 'ZOOM VIDEO';
      case 'google_meet': return 'GOOGLE MEET';
      case 'teams': return 'MS TEAMS';
      case 'builtin': return 'BUILTIN WEBRTC';
      default: return 'LIVE STREAM';
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Alert Notification */}
      {feedback && (
        <div 
          className={`p-4 rounded-2xl border flex items-center justify-between shadow-xl transition-all lms-slide-in ${
            feedback.type === 'success' 
              ? 'bg-emerald-50/95 border-emerald-200 text-emerald-900 backdrop-blur-md' 
              : feedback.type === 'error'
              ? 'bg-rose-50/95 border-rose-200 text-rose-900 backdrop-blur-md'
              : 'bg-teal-50/95 border-teal-200 text-teal-900 backdrop-blur-md'
          }`}
        >
          <div className="flex items-center gap-3">
            {feedback.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
            {feedback.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />}
            {feedback.type === 'info' && <Info className="w-5 h-5 text-teal-700 shrink-0" />}
            <span className="text-xs font-semibold">{feedback.message}</span>
          </div>
          <button 
            onClick={() => setFeedback(null)} 
            className="p-1 hover:bg-black/5 rounded-lg text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <AdminSectionHeader
        eyebrow="Live broadcasting"
        title="Live classes & webinars"
        description="Schedule sessions, manage meeting links, assign hosts, and monitor attendance."
        actions={
          <>
            <button
              type="button"
              onClick={handleOpenZoomSetup}
              title="View Zoom Server-to-Server OAuth status & webhook logs"
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold shadow-2xs transition-colors ${
                zoomStatus?.configured
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{zoomStatus?.configured ? 'Zoom connected' : 'Zoom setup'}</span>
            </button>

            <button
              type="button"
              onClick={() => loadAll(true)}
              disabled={refreshing || loading}
              title="Refresh live class schedules"
              aria-label="Refresh live classes"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-teal-700' : ''}`} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              title="Export live sessions to CSV"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
            >
              <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Schedule session</span>
            </button>
          </>
        }
      />

      {/* Dynamic KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Sessions */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-sm transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Sessions</span>
            <Video className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-1">{totalCount}</p>
          <span className="text-[11px] text-slate-400 font-semibold mt-1 block">
            {completedCount} completed · {upcomingCount} planned
          </span>
        </div>

        {/* Live Streaming Now */}
        <div className={`p-4 rounded-2xl border transition-all ${
          liveCount > 0 
            ? 'bg-rose-50/80 border-rose-200 shadow-sm shadow-rose-100' 
            : 'bg-white border-slate-200 shadow-2xs'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${liveCount > 0 ? 'text-rose-700' : 'text-slate-500'}`}>
              Streaming Now
            </span>
            <span className={`w-2.5 h-2.5 rounded-full ${liveCount > 0 ? 'bg-rose-600' : 'bg-slate-300'}`} aria-hidden="true"></span>
          </div>
          <p className={`text-2xl font-black mt-1 flex items-center gap-2 ${liveCount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
            {liveCount}
            {liveCount > 0 && (
              <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-rose-600 text-white">
                Live
              </span>
            )}
          </p>
          <span className="text-[11px] text-slate-400 font-medium mt-1 block">
            {liveCount > 0 ? 'Active broadcasts in session' : 'No active streams right now'}
          </span>
        </div>

        {/* Upcoming Scheduled */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-sm transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Scheduled Ahead</span>
            <Calendar className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-700 mt-1">{upcomingCount}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            Awaiting session start
          </span>
        </div>

        {/* Total Seat Reservations */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-sm transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Registered Students</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-600 mt-1">{totalAttendees}</p>
          <span className="text-[11px] text-slate-400 font-semibold mt-1 block">
            {totalCount > 0 ? `~${Math.round(totalAttendees / totalCount)} per session` : '0 per session'}
          </span>
        </div>

        {/* Program Reliability */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-sm transition-all col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Completion Rate</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-1">{completionRate}%</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            Reliable delivery rate
          </span>
        </div>
      </div>

      {/* Search, Filter & Toolbar */}
      <div className="flex flex-col gap-3 bg-white p-4 rounded-3xl border border-slate-200 shadow-2xs">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Bar */}
          <div className="w-full lg:w-96 relative">
            <input
              type="text"
              placeholder="Search by topic, instructor, course, or provider..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none transition-all"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            {search && (
              <button 
                onClick={() => {
                  setSearch('');
                  setCurrentPage(1);
                }}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
            <button
              onClick={() => {
                setStatusFilter('all');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === 'all' 
                  ? 'bg-white text-emerald-800 shadow-xs' 
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({totalCount})
            </button>
            <button
              onClick={() => {
                setStatusFilter('scheduled');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === 'scheduled' 
                  ? 'bg-white text-emerald-800 shadow-xs' 
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Scheduled ({upcomingCount})
            </button>
            <button
              onClick={() => {
                setStatusFilter('live');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                statusFilter === 'live' 
                  ? 'bg-white text-rose-600 shadow-xs' 
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {liveCount > 0 && <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>}
              Live Now ({liveCount})
            </button>
            <button
              onClick={() => {
                setStatusFilter('completed');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === 'completed' 
                  ? 'bg-white text-emerald-800 shadow-xs' 
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Completed ({completedCount})
            </button>
            <button
              onClick={() => {
                setStatusFilter('cancelled');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === 'cancelled' 
                  ? 'bg-white text-slate-800 shadow-xs' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Cancelled ({cancelledCount})
            </button>
          </div>
        </div>

        {/* Secondary Filter Row: Provider, Course, Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {/* Provider Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-semibold">Platform:</span>
              <select
                value={providerFilter}
                onChange={(e) => {
                  setProviderFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-bold text-slate-700 outline-none focus:border-emerald-500 cursor-pointer"
              >
                <option value="all">All Providers</option>
                <option value="builtin">Builtin WebRTC</option>
                <option value="zoom">Zoom Video</option>
                <option value="google_meet">Google Meet</option>
                <option value="teams">Microsoft Teams</option>
              </select>
            </div>

            {/* Course Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-semibold">Course:</span>
              <select
                value={courseFilter}
                onChange={(e) => {
                  setCourseFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-bold text-slate-700 outline-none focus:border-emerald-500 max-w-[200px] truncate cursor-pointer"
              >
                <option value="all">All Courses</option>
                {courses.map(course => (
                  <option key={course.id} value={String(course.id)}>{course.title}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Sort By */}
          <div className="flex items-center gap-2 ml-auto">
            <span className="text-slate-400 font-semibold flex items-center gap-1">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Sort:
            </span>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as any);
                setCurrentPage(1);
              }}
              className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 font-bold text-slate-700 outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="start_asc">Schedule (Earliest First)</option>
              <option value="start_desc">Schedule (Latest First)</option>
              <option value="attendees_desc">Most Attendees</option>
              <option value="title_asc">Title (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Table / Mobile Cards */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="px-6 py-16 text-center text-slate-400" role="status">
            <div className="flex flex-col items-center justify-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-teal-700" aria-hidden="true" />
              <span className="font-semibold text-xs text-slate-600">Retrieving live classes from database...</span>
            </div>
          </div>
        ) : classes.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-400">
            <div className="flex flex-col items-center justify-center gap-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 text-lg">
                <Video className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-slate-700">No live classes match your query</p>
              <p className="text-xs text-slate-400 max-w-sm">
                {search || statusFilter !== 'all' || providerFilter !== 'all' || courseFilter !== 'all'
                  ? 'Try resetting your search query or filter options to view other sessions.'
                  : 'No live class sessions are scheduled yet. Click "Schedule session" to create one.'}
              </p>
              {(search || statusFilter !== 'all' || providerFilter !== 'all' || courseFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('all');
                    setProviderFilter('all');
                    setCourseFilter('all');
                    setCurrentPage(1);
                  }}
                  className="mt-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div>
            {/* Mobile & Tablet Cards */}
            <div className="space-y-3 p-3 lg:hidden">
              {classes.map((item) => {
                const isLive = item.status === 'live';
                const isScheduled = item.status === 'scheduled';
                const isCompleted = item.status === 'completed';

                const hostInitials = (item.instructor_name || 'IN')
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map(part => part[0].toUpperCase())
                  .join('');

                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border p-4 shadow-2xs space-y-3 ${
                      isLive ? 'border-rose-200 bg-rose-50/20' : 'border-slate-200 bg-white'
                    }`}
                  >
                    {/* Header: Session + Status */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <div className={`mt-0.5 shrink-0 rounded-xl p-2 ${isLive ? 'bg-rose-100 text-rose-700' : 'bg-teal-50 text-teal-700'}`}>
                          <Video className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(item)}
                            className="text-left text-sm font-extrabold leading-snug text-slate-900 hover:text-teal-700 focus-visible:outline-none focus-visible:underline"
                          >
                            {item.title}
                          </button>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                            <BookOpen className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                            <span className="truncate font-semibold text-teal-800">{item.course_title}</span>
                          </div>
                          {item.description && (
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">{item.description}</p>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {isLive && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-black text-rose-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-600" aria-hidden="true" />
                            LIVE
                          </span>
                        )}
                        {isScheduled && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            <Calendar className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                            Scheduled
                          </span>
                        )}
                        {isCompleted && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                            Completed
                          </span>
                        )}
                        {item.status === 'cancelled' && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                            <XCircle className="h-3 w-3 text-slate-400" aria-hidden="true" />
                            Cancelled
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Host & Timing */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          aria-hidden="true"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[11px] font-bold text-white"
                        >
                          {hostInitials || 'IN'}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-900">{item.instructor_name || 'Unassigned'}</p>
                          {item.instructor_email && (
                            <p className="truncate font-mono text-[10px] text-slate-500">{item.instructor_email}</p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-slate-900">
                          <Calendar className="h-3 w-3 text-slate-400" aria-hidden="true" />
                          <span>{new Date(item.scheduled_start).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1 text-[11px] font-semibold text-slate-500">
                          <Clock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                          <span>
                            {formatTimeAmPm(item.scheduled_start)} - {formatTimeAmPm(item.scheduled_end)}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-600">{formatDurationSimple(item.scheduled_start, item.scheduled_end)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Provider, Link & Attendees */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        {getProviderBadge(item.meeting_provider)}
                        {getRelativeTimeBadge(item.scheduled_start, item.scheduled_end, item.status)}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenDetails(item)}
                        aria-label={`View attendance roster for ${item.title}`}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        <Users className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span>{item.attended_count || 0} attended</span>
                        <span className="text-emerald-600/80">· {item.participants_count || 0} reg</span>
                      </button>
                    </div>

                    {(item.zoom_meeting_id || item.meeting_url) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {item.zoom_meeting_id && (
                          <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                            ID: {item.zoom_meeting_id}
                          </span>
                        )}
                        {item.meeting_password && (
                          <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                            <KeyRound className="h-2.5 w-2.5" aria-hidden="true" />
                            {item.meeting_password}
                          </span>
                        )}
                        {item.meeting_url && (
                          <button
                            type="button"
                            onClick={() => handleCopyLink(item.meeting_url, item.id)}
                            aria-label={`Copy meeting link for ${item.title}`}
                            className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-slate-100 px-2.5 font-mono text-[10px] text-slate-700 hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                          >
                            {copiedId === item.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                                <span className="font-bold text-emerald-700">Copied!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3 text-slate-500" aria-hidden="true" />
                                <span className="max-w-[160px] truncate">{item.meeting_url.replace(/^https?:\/\//, '')}</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      {item.status !== 'completed' && item.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => handleStartAsHost(item)}
                          className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold shadow-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-1 ${
                            isLive
                              ? 'bg-rose-600 text-white hover:bg-rose-700'
                              : 'bg-teal-700 text-white hover:bg-teal-800'
                          }`}
                        >
                          <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                          <span>{isLive ? 'Join Host' : 'Start Host'}</span>
                        </button>
                      )}

                      {isScheduled && (
                        <button
                          type="button"
                          onClick={() => handleQuickStatus(item, 'live')}
                          className="inline-flex min-h-9 items-center rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                        >
                          Go Live
                        </button>
                      )}

                      {isLive && (
                        <button
                          type="button"
                          onClick={() => handleQuickStatus(item, 'completed')}
                          className="inline-flex min-h-9 items-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                        >
                          End
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleOpenDetails(item)}
                        aria-label={`View details for ${item.title}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenEdit(item)}
                        aria-label={`Edit ${item.title}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-teal-50 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        <Edit3 className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingClass(item)}
                        aria-label={`Delete ${item.title}`}
                        className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4">Session & Parent Course</th>
                    <th className="px-6 py-4">Host Instructor</th>
                    <th className="px-6 py-4">Broadcast Timing</th>
                    <th className="px-6 py-4">Provider & Bridge</th>
                    <th className="px-6 py-4">Attendees</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {classes.map((item) => {
                    const isLive = item.status === 'live';
                    const isScheduled = item.status === 'scheduled';
                    const isCompleted = item.status === 'completed';

                    // Host Initials
                    const hostInitials = (item.instructor_name || 'IN')
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map(part => part[0].toUpperCase())
                      .join('');

                    return (
                      <tr 
                        key={item.id} 
                        className={`transition-colors ${
                          isLive ? 'bg-rose-50/20 hover:bg-rose-50/40' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        {/* Column 1: Session & Course */}
                        <td className="px-6 py-4 max-w-xs">
                          <div className="flex items-start gap-3">
                            <div className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                              isLive 
                                ? 'bg-rose-100 text-rose-700' 
                                : 'bg-emerald-50 text-emerald-700'
                            }`}>
                              <Video className="w-4 h-4" />
                            </div>
                            <div>
                              <button
                                type="button"
                                onClick={() => handleOpenDetails(item)}
                                className="font-extrabold text-slate-900 text-sm leading-snug line-clamp-1 hover:text-emerald-700 transition-colors text-left cursor-pointer"
                                title="Click to view details"
                              >
                                {item.title}
                              </button>
                              <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-500">
                                <BookOpen className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="truncate font-semibold text-emerald-800" title={item.course_title}>
                                  {item.course_title}
                                </span>
                              </div>
                              {item.description && (
                                <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5" title={item.description}>
                                  {item.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Column 2: Host Instructor */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                              {hostInitials || 'IN'}
                            </div>
                            <div>
                              <p className="font-bold text-slate-900 leading-tight">
                                {item.instructor_name || 'Unassigned'}
                              </p>
                              {item.instructor_email && (
                                <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                                  {item.instructor_email}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Column 3: Timing & Relative Status */}
                        <td className="px-6 py-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 font-bold text-slate-900">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              <span>{new Date(item.scheduled_start).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-semibold">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              <span>
                                {formatTimeAmPm(item.scheduled_start)}
                                {' - '}
                                {formatTimeAmPm(item.scheduled_end)}
                              </span>
                              <span className="text-slate-300">·</span>
                              <span className="text-slate-600">{formatDurationSimple(item.scheduled_start, item.scheduled_end)}</span>
                            </div>
                            <div className="pt-0.5">
                              {getRelativeTimeBadge(item.scheduled_start, item.scheduled_end, item.status)}
                            </div>
                          </div>
                        </td>

                        {/* Column 4: Provider & Bridge Link */}
                        <td className="px-6 py-4">
                          <div className="space-y-1.5">
                            <div>
                              {getProviderBadge(item.meeting_provider)}
                            </div>
                            {item.zoom_meeting_id && (
                              <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-600">
                                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                                  ID: {item.zoom_meeting_id}
                                </span>
                                {item.meeting_password && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                    <KeyRound className="w-2.5 h-2.5" />
                                    {item.meeting_password}
                                  </span>
                                )}
                              </div>
                            )}
                            {item.meeting_url ? (
                              <button
                                type="button"
                                onClick={() => handleCopyLink(item.meeting_url, item.id)}
                                aria-label={`Copy meeting link for ${item.title}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-mono transition-colors cursor-pointer shadow-2xs"
                                title="Click to copy meeting link"
                              >
                                {copiedId === item.id ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-600" />
                                    <span className="text-emerald-700 font-bold">Copied!</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3 text-slate-500" />
                                    <span className="truncate max-w-[130px]">{item.meeting_url.replace(/^https?:\/\//, '')}</span>
                                  </>
                                )}
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">No link set</span>
                            )}
                          </div>
                        </td>

                        {/* Column 5: Attendees */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col items-start gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(item)}
                              aria-label={`View attendance roster for ${item.title}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-extrabold transition-colors cursor-pointer shadow-2xs"
                              title="View live attended users & registered roster"
                            >
                              <Users className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{item.attended_count || 0}</span>
                              <span className="text-[10px] font-bold text-emerald-700">attended</span>
                            </button>
                            <span className="text-[10px] font-semibold text-slate-400 pl-1">
                              {item.participants_count || 0} registered
                            </span>
                          </div>
                        </td>

                        {/* Column 6: Status */}
                        <td className="px-6 py-4">
                          {isLive && (
                            <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 font-black text-[10px] border border-rose-200 inline-flex items-center gap-1.5 shadow-2xs">
                              <span className="w-2 h-2 rounded-full bg-rose-600" aria-hidden="true"></span>
                              LIVE NOW
                            </span>
                          )}
                          {isScheduled && (
                            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 font-bold text-[10px] border border-emerald-200 inline-flex items-center gap-1 shadow-2xs">
                              <Calendar className="w-3 h-3 text-emerald-600" />
                              Scheduled
                            </span>
                          )}
                          {isCompleted && (
                            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] border border-slate-200 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Completed
                            </span>
                          )}
                          {item.status === 'cancelled' && (
                            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 font-bold text-[10px] border border-slate-200 inline-flex items-center gap-1">
                              <XCircle className="w-3 h-3 text-slate-400" />
                              Cancelled
                            </span>
                          )}
                        </td>

                        {/* Column 7: Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                            {/* Host Start Meeting Button */}
                            {item.status !== 'completed' && item.status !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => handleStartAsHost(item)}
                                className={`px-3 py-1.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 shadow-xs transition-all cursor-pointer ${
                                  isLive 
                                    ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-200 animate-pulse' 
                                    : 'bg-[#00966d] hover:bg-[#00805d] text-white shadow-emerald-100'
                                }`}
                                title="Start meeting as Host (uses secure start_url)"
                              >
                                <Play className="w-3 h-3 fill-current" />
                                <span>{isLive ? 'Join Host' : 'Start Host'}</span>
                              </button>
                            )}

                            {/* Quick Go Live / End Button */}
                            {isScheduled && (
                              <button
                                type="button"
                                onClick={() => handleQuickStatus(item, 'live')}
                                className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs border border-rose-200 transition-colors cursor-pointer"
                                title="Start session now (Set status to Live)"
                              >
                                Go Live
                              </button>
                            )}
                            {isLive && (
                              <button
                                type="button"
                                onClick={() => handleQuickStatus(item, 'completed')}
                                className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs border border-emerald-200 transition-colors cursor-pointer"
                                title="End live Zoom meeting and close session"
                              >
                                End
                              </button>
                            )}

                            {/* Inspect Modal Trigger */}
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(item)}
                              aria-label={`View details for ${item.title}`}
                              className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer shadow-2xs"
                              title="View session popup modal"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {/* Edit Session */}
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              aria-label={`Edit ${item.title}`}
                              className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:text-emerald-700 text-slate-600 transition-colors cursor-pointer shadow-2xs"
                              title="Edit live session details"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>

                            {/* Delete Session */}
                            <button
                              type="button"
                              onClick={() => setDeletingClass(item)}
                              aria-label={`Delete ${item.title}`}
                              className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 text-slate-400 transition-colors cursor-pointer shadow-2xs"
                              title="Delete live class session"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pagination Bar */}
        {!loading && totalFilteredCount > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 py-4 bg-slate-50/70 border-t border-slate-100 text-xs text-slate-600">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 font-medium">
              <span>Show</span>
              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-white border border-slate-200 rounded-lg px-2 py-1 font-bold text-slate-700 outline-none text-xs"
              >
                <option value={5}>5</option>
                <option value={8}>8</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
              <span>rows per page</span>
              <span className="text-slate-300">|</span>
              <span>
                Showing <span className="font-bold text-slate-900">{startItem}-{endItem}</span> of{' '}
                <span className="font-bold text-slate-900">{totalFilteredCount}</span> sessions
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(Math.max(1, safeCurrentPage - 1))}
                disabled={safeCurrentPage <= 1}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 disabled:opacity-40 disabled:hover:bg-white disabled:cursor-not-allowed text-xs font-bold text-slate-700 flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              <div className="flex items-center gap-1 font-bold px-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const startPage = totalPages > 5
                    ? Math.max(1, Math.min(safeCurrentPage - 2, totalPages - 4))
                    : 1;
                  const page = startPage + i;
                  return (
                    <button
                      type="button"
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        safeCurrentPage === page
                          ? 'bg-[#00966d] text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-emerald-50'
                      }`}
                    >
                      {page}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setCurrentPage(Math.min(totalPages, safeCurrentPage + 1))}
                disabled={safeCurrentPage >= totalPages}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 disabled:opacity-40 disabled:hover:bg-white disabled:cursor-not-allowed text-xs font-bold text-slate-700 flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          POPUP MODAL: ENHANCED ULTRA-PREMIUM DESIGN BASED ON image.png
          ========================================================================= */}
      {viewingClass && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto lms-fade-in"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !submitting) setViewingClass(null);
          }}
        >
          <div ref={viewModalRef} role="dialog" aria-modal="true" aria-label="Live class details" tabIndex={-1} className="bg-white rounded-[32px] max-w-4xl w-full shadow-[0_25px_70px_rgba(0,0,0,0.35)] border border-white/20 overflow-hidden my-6 relative lms-scale-in">
            
            {/* 1. TOP HERO HEADER (DEEP FOREST GREEN WITH CANDLESTICK LAPTOP GRAPHIC) */}
            <div className="relative isolate overflow-hidden bg-gradient-to-br from-[#012d1f] via-[#044431] to-[#012217] text-white px-6 sm:px-9 pt-8 pb-14 shadow-inner">
              
              {/* Dynamic Aura Glows & Diagonal Tech Grid */}
              <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_80%_25%,rgba(0,230,118,0.28),transparent_55%)] pointer-events-none" />
              <div className="absolute -top-20 -right-20 w-96 h-96 rounded-full bg-emerald-400/15 blur-3xl pointer-events-none" />
              <div className="absolute bottom-0 left-1/4 w-[500px] h-32 bg-emerald-300/10 blur-2xl pointer-events-none" />
              
              {/* Diagonal Light Streak cutting across the top */}
              <div className="absolute -top-10 left-1/4 w-[600px] h-[2px] bg-gradient-to-r from-transparent via-emerald-400/40 to-transparent rotate-[-25deg] pointer-events-none" />

              {/* Close Button (Top-Right Glass Circle with hover rotation) */}
              <button
                type="button"
                aria-label="Close live class details"
                onClick={() => setViewingClass(null)}
                className="absolute top-5 right-5 z-20 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center transition-all cursor-pointer backdrop-blur-sm hover:rotate-90 active:scale-95"
                title="Close modal"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Right Side: World Map & Candlestick Laptop Graphic */}
              <div className="hidden md:block absolute right-7 top-1/2 -translate-y-1/2 pointer-events-none select-none w-[360px] h-[240px] z-0">
                {/* Subtle World Map Silhouette */}
                <svg className="absolute inset-0 w-full h-full opacity-20 text-emerald-200" viewBox="0 0 1000 500" fill="currentColor">
                  <path d="M150,120 Q180,90 220,110 T300,100 T360,160 T310,240 T220,260 T140,210 Z M600,100 Q650,80 720,110 T850,120 T920,200 T860,280 T750,260 T620,180 Z M380,300 Q420,280 460,330 T430,420 T360,400 Z M700,320 Q750,300 800,330 T810,400 T720,410 Z" />
                </svg>

                {/* Perspective 3D Laptop with Candlestick Chart */}
                <svg className="w-full h-full drop-shadow-[0_20px_35px_rgba(0,0,0,0.6)]" viewBox="0 0 400 260" fill="none">
                  {/* Laptop Base Glow & Ambient Shadow */}
                  <ellipse cx="205" cy="235" rx="145" ry="14" fill="rgba(0,0,0,0.45)" filter="blur(8px)" />
                  <ellipse cx="205" cy="230" rx="100" ry="8" fill="rgba(0,230,118,0.18)" filter="blur(10px)" />
                  
                  {/* Base Body in Perspective */}
                  <path d="M 80 215 L 320 215 L 350 230 L 50 230 Z" fill="#cfd8dc" stroke="#90a4ae" strokeWidth="1.5" />
                  <path d="M 50 230 L 350 230 L 340 237 L 60 237 Z" fill="#eceff1" />
                  
                  {/* Trackpad & Notch */}
                  <rect x="175" y="219" width="52" height="7" rx="2" fill="#b0bec5" />
                  <path d="M 195 230 L 205 230 L 203 232 L 197 232 Z" fill="#78909c" />
                  
                  {/* Screen Bezel in Perspective */}
                  <path d="M 100 55 L 300 55 L 315 210 L 85 210 Z" fill="#18251e" stroke="#78909c" strokeWidth="2" />
                  
                  {/* Screen Display Canvas (Dark Obsidian Green) */}
                  <path d="M 105 61 L 295 61 L 309 204 L 91 204 Z" fill="#021c13" />
                  
                  {/* Screen Content: Financial Candlestick Trading Chart */}
                  <g opacity="0.95">
                    {/* Horizontal Grid lines */}
                    <line x1="102" y1="95" x2="298" y2="95" stroke="#004d40" strokeWidth="0.8" strokeDasharray="3 3" opacity="0.6" />
                    <line x1="99" y1="130" x2="301" y2="130" stroke="#004d40" strokeWidth="0.8" strokeDasharray="3 3" opacity="0.6" />
                    <line x1="96" y1="165" x2="304" y2="165" stroke="#004d40" strokeWidth="0.8" strokeDasharray="3 3" opacity="0.6" />
                    
                    {/* Candlestick Bars & Wicks */}
                    {/* Bar 1 */}
                    <line x1="125" y1="140" x2="125" y2="185" stroke="#00e676" strokeWidth="1.2" />
                    <rect x="121" y="150" width="8" height="24" rx="1" fill="#00e676" />
                    
                    {/* Bar 2 */}
                    <line x1="145" y1="130" x2="145" y2="175" stroke="#00e676" strokeWidth="1.2" />
                    <rect x="141" y="138" width="8" height="26" rx="1" fill="#00c853" />
                    
                    {/* Bar 3 */}
                    <line x1="165" y1="115" x2="165" y2="160" stroke="#00e676" strokeWidth="1.2" />
                    <rect x="161" y="122" width="8" height="28" rx="1" fill="#69f0ae" />
                    
                    {/* Bar 4 (Red Candle Dip) */}
                    <line x1="185" y1="125" x2="185" y2="170" stroke="#ff5252" strokeWidth="1.2" />
                    <rect x="181" y="132" width="8" height="22" rx="1" fill="#ff5252" />
                    
                    {/* Bar 5 */}
                    <line x1="205" y1="98" x2="205" y2="150" stroke="#00e676" strokeWidth="1.2" />
                    <rect x="201" y="106" width="8" height="34" rx="1" fill="#00e676" />
                    
                    {/* Bar 6 */}
                    <line x1="225" y1="85" x2="225" y2="140" stroke="#00e676" strokeWidth="1.2" />
                    <rect x="221" y="92" width="8" height="38" rx="1" fill="#69f0ae" />
                    
                    {/* Bar 7 */}
                    <line x1="245" y1="75" x2="245" y2="130" stroke="#00e676" strokeWidth="1.2" />
                    <rect x="241" y="82" width="8" height="40" rx="1" fill="#00e676" />
                    
                    {/* Bar 8 */}
                    <line x1="265" y1="68" x2="265" y2="120" stroke="#00e676" strokeWidth="1.2" />
                    <rect x="261" y="73" width="8" height="37" rx="1" fill="#00c853" />

                    {/* Chart Glowing Trend Curve */}
                    <path 
                      d="M 115 178 Q 170 148 205 118 T 275 73" 
                      fill="none" 
                      stroke="#ffffff" 
                      strokeWidth="2.5" 
                      strokeLinecap="round" 
                      opacity="0.95"
                    />
                    
                    {/* Small Live Tag on Screen */}
                    <rect x="110" y="70" width="38" height="9" rx="4.5" fill="#00c853" />
                    <text x="115" y="77" fill="#ffffff" fontSize="6" fontWeight="bold">LIVE QA</text>
                  </g>
                </svg>
              </div>

              {/* Top Provider Pill Badge (White Pill exactly like image.png) */}
              <div className="relative z-10 mb-4">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-emerald-950 font-black text-[11px] tracking-wider uppercase shadow-sm">
                  <Video className="w-3.5 h-3.5 fill-emerald-600 text-emerald-600" />
                  <span>{getProviderDisplayLabel(viewingClass.meeting_provider)}</span>
                </span>
              </div>

              {/* Title & Avatar Info */}
              <div className="relative z-10 flex items-center gap-4 max-w-lg mb-7">
                {/* Circular Glowing Emblem Icon */}
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#00c853] via-[#00966d] to-[#044d36] border-2 border-emerald-300/40 shadow-lg shadow-emerald-950/40 flex items-center justify-center text-white shrink-0 ring-4 ring-emerald-500/10">
                  <Users className="w-8 h-8 text-white" />
                </div>

                {/* Session Title & Course Subtitle */}
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
                    {viewingClass.title}
                  </h2>
                  <div className="flex items-center gap-2 text-xs text-emerald-100/90 font-medium mt-1">
                    <Monitor className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span className="truncate">{viewingClass.course_title}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons in Banner */}
              <div className="relative z-10 flex items-center gap-3 flex-wrap">
                {/* Launch Host Start URL (Vibrant Green Button) */}
                <button
                  type="button"
                  onClick={() => handleStartAsHost(viewingClass)}
                  className="px-5 py-2.5 rounded-full bg-[#00c853] hover:bg-[#00b248] text-white font-extrabold text-xs shadow-lg shadow-emerald-950/40 flex items-center gap-2 cursor-pointer transition-all active:scale-98"
                >
                  <Play className="w-3 h-3 fill-white text-white" />
                  <span>Start Meeting (Host)</span>
                  <ExternalLink className="w-3.5 h-3.5 text-white/90" />
                </button>

                {/* Copy Invite Link (Frosted Glass Pill) */}
                {viewingClass.meeting_url && (
                  <button
                    onClick={() => handleCopyLink(viewingClass.meeting_url, viewingClass.id)}
                    className="px-4 py-2.5 rounded-full bg-black/25 hover:bg-black/35 border border-white/20 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors backdrop-blur-md shadow-sm"
                  >
                    {copiedId === viewingClass.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                        <span className="text-emerald-200">Link Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-white/90" />
                        <span>Copy Student Join Link</span>
                      </>
                    )}
                  </button>
                )}

                {viewingClass.zoom_meeting_id && (
                  <span className="px-3.5 py-2 rounded-full bg-white/10 border border-white/20 text-white font-mono text-[11px] font-bold backdrop-blur-md">
                    Zoom ID: {viewingClass.zoom_meeting_id}
                    {viewingClass.meeting_password ? ` · PW: ${viewingClass.meeting_password}` : ''}
                  </span>
                )}
              </div>
            </div>

            {/* Seamless Downward Curved Wave Transition */}
            <div className="w-full h-7 -mt-7 relative z-10 overflow-hidden pointer-events-none select-none">
              <svg viewBox="0 0 1000 70" preserveAspectRatio="none" className="w-full h-full fill-white drop-shadow-[0_-2px_4px_rgba(0,0,0,0.06)]">
                <path d="M0,0 Q500,55 1000,0 L1000,70 L0,70 Z" />
              </svg>
            </div>

            {/* 2. BODY CONTENT (WHITE BACKGROUND WITH ELEVATED CARDS) */}
            <div className="px-6 sm:px-8 pb-6 space-y-4">
              
              {/* Row of 4 KPI Metric Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                {/* Card 1: HOST INSTRUCTOR */}
                <div className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-md hover:-translate-y-0.5 transition-all flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#e6f7f0] text-[#00966d] flex items-center justify-center shrink-0 shadow-2xs">
                    <GraduationCap className="w-6 h-6 text-[#00966d]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                      HOST INSTRUCTOR
                    </span>
                    <p className="font-bold text-slate-900 text-xs sm:text-sm mt-0.5 truncate">
                      {viewingClass.instructor_name || 'Unassigned'}
                    </p>
                    {viewingClass.instructor_email && (
                      <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate flex items-center gap-1">
                        <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{viewingClass.instructor_email}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Card 2: SCHEDULED START */}
                <div className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-md hover:-translate-y-0.5 transition-all flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#e6f7f0] text-[#00966d] flex items-center justify-center shrink-0 shadow-2xs">
                    <Calendar className="w-5 h-5 text-[#00966d]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                      SCHEDULED START
                    </span>
                    <p className="font-extrabold text-slate-900 text-sm mt-0.5">
                      {formatDateSlash(viewingClass.scheduled_start)}
                    </p>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                      {formatTimeAmPm(viewingClass.scheduled_start)}
                    </p>
                  </div>
                </div>

                {/* Card 3: DURATION */}
                <div className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-md hover:-translate-y-0.5 transition-all flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#e6f7f0] text-[#00966d] flex items-center justify-center shrink-0 shadow-2xs">
                    <Clock className="w-5 h-5 text-[#00966d]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                      DURATION
                    </span>
                    <p className="font-extrabold text-slate-900 text-sm mt-0.5">
                      {formatDurationSimple(viewingClass.scheduled_start, viewingClass.scheduled_end)}
                    </p>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                      Until {formatTimeAmPm(viewingClass.scheduled_end)}
                    </p>
                  </div>
                </div>

                {/* Card 4: LIVE ATTENDANCE & SEATS */}
                <div className="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-[0_2px_12px_rgba(0,0,0,0.03)] hover:shadow-md hover:-translate-y-0.5 transition-all flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#e6f7f0] text-[#00966d] flex items-center justify-center shrink-0 shadow-2xs">
                    <Users className="w-5 h-5 text-[#00966d]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                      LIVE ATTENDANCE
                    </span>
                    <p className="font-extrabold text-[#00966d] text-sm mt-0.5">
                      {Math.max(
                        participants.filter(p => p.status === 'attended').length,
                        viewingClass.attended_count || 0
                      )} attended
                    </p>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                      {participants.filter(p => p.status !== 'cancelled').length || viewingClass.participants_count || 0} registered seats
                    </p>
                  </div>
                </div>
              </div>

              {/* Accordion Box: AGENDA & SYLLABUS OUTLINE */}
              <div 
                onClick={() => setAgendaExpanded(!agendaExpanded)}
                className="bg-gradient-to-r from-[#ecfaf3] to-[#f3fcf7] rounded-2xl p-3.5 border border-[#c6f0db] flex items-center justify-between relative overflow-hidden cursor-pointer hover:border-emerald-300 transition-all shadow-2xs group"
              >
                {/* Left Green Accent Stripe */}
                <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#00a86b]" />

                <div className="flex items-center gap-3 pl-1">
                  {/* Green Document Icon */}
                  <div className="w-8 h-8 rounded-xl bg-[#007a50] text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[11px] font-black uppercase tracking-wider text-[#006944] block">
                      AGENDA & SYLLABUS OUTLINE
                    </span>
                    <p className="text-slate-800 text-xs font-semibold mt-0.5 line-clamp-1">
                      {viewingClass.description || 'No session outline provided.'}
                    </p>
                  </div>
                </div>

                <div className="text-[#006944] p-1.5 rounded-lg group-hover:bg-emerald-100/50 transition-colors">
                  {agendaExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </div>
              </div>

              {/* Expanded Agenda details if user toggles */}
              {agendaExpanded && viewingClass.description && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed lms-fade-in">
                  <h5 className="font-bold text-slate-900 mb-1 text-[11px] uppercase tracking-wider">Detailed Session Outline:</h5>
                  <p className="whitespace-pre-wrap font-medium text-slate-800">{viewingClass.description}</p>
                </div>
              )}

              {/* REGISTERED STUDENT ROSTER SECTION */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-2xs">
                {/* Section Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-100 bg-white">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-teal-50 flex items-center justify-center text-teal-700">
                      <Users className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-black uppercase tracking-wider text-slate-900">
                      REGISTERED STUDENT ROSTER ({participants.length || viewingClass.participants_count || 0})
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {students.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <select
                          value={selectedStudentId}
                          onChange={(e) => setSelectedStudentId(Number(e.target.value))}
                          className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-700 max-w-[160px]"
                        >
                          {students.map(st => (
                            <option key={st.id} value={st.id}>
                              {st.first_name ? `${st.first_name} ${st.last_name}`.trim() : st.email}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleAssignStudent(viewingClass)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserPlus className="w-3 h-3" />
                          Assign
                        </button>
                      </div>
                    )}
                    {viewingClass.zoom_meeting_id && (
                      <button
                        type="button"
                        disabled={syncingZoomData}
                        onClick={() => handleSyncZoomParticipants(viewingClass)}
                        className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${syncingZoomData ? 'animate-spin' : ''}`} />
                        Sync Zoom Attendance
                      </button>
                    )}
                  </div>
                </div>

                {/* Section Content */}
                {syncNotice && (
                  <div className="mx-5 mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] font-semibold text-amber-800 flex items-center gap-2">
                    <Info className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>{syncNotice}</span>
                  </div>
                )}
                {loadingParticipants ? (
                  <div className="p-8 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
                    <RefreshCw className="w-5 h-5 animate-spin text-[#00966d]" />
                    <span className="text-xs font-semibold text-slate-500">Checking attendance logs...</span>
                  </div>
                ) : participants.length === 0 ? (
                  /* EMPTY STATE EXACT MATCH TO image.png WITH ENHANCED SHADOWS & ACCENTS */
                  <div className="p-8 flex flex-col sm:flex-row items-center justify-center gap-7 text-center sm:text-left">
                    {/* Illustration on left */}
                    <div className="relative shrink-0 flex items-center justify-center w-24 h-24">
                      {/* Mint Circular Glow Halo */}
                      <div className="absolute inset-0 bg-[#e0f7ed] rounded-full blur-sm" />
                      
                      {/* Document Outline SVG */}
                      <svg className="w-16 h-16 relative z-10 drop-shadow-md" viewBox="0 0 64 64" fill="none">
                        {/* White Document Card */}
                        <rect x="12" y="8" width="36" height="46" rx="5" fill="#ffffff" stroke="#86efac" strokeWidth="1.5" />
                        
                        {/* Top Line */}
                        <rect x="16" y="14" width="22" height="3" rx="1.5" fill="#34d399" />
                        
                        {/* Check line 1 */}
                        <circle cx="19" cy="24" r="2.2" fill="#10b981" />
                        <line x1="25" y1="24" x2="40" y2="24" stroke="#a7f3d0" strokeWidth="2" strokeLinecap="round" />
                        
                        {/* Check line 2 */}
                        <circle cx="19" cy="32" r="2.2" fill="#10b981" />
                        <line x1="25" y1="32" x2="36" y2="32" stroke="#a7f3d0" strokeWidth="2" strokeLinecap="round" />
                        
                        {/* Check line 3 */}
                        <circle cx="19" cy="40" r="2.2" fill="#10b981" />
                        <line x1="25" y1="40" x2="32" y2="40" stroke="#a7f3d0" strokeWidth="2" strokeLinecap="round" />

                        {/* Overlapping User Badge Circle on Bottom Right */}
                        <circle cx="44" cy="46" r="10.5" fill="#00966d" />
                        <circle cx="44" cy="43" r="3.2" fill="#ffffff" />
                        <path d="M 38 52 C 38 47.5, 50 47.5, 50 52 Z" fill="#ffffff" />
                      </svg>
                    </div>

                    {/* Text on right */}
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        No student registrations recorded yet.
                      </h4>
                      <p className="text-xs text-slate-400 mt-1 max-w-sm">
                        Students enrolled in the parent course can register for this session.
                      </p>
                      {viewingClass.meeting_url && (
                        <button
                          onClick={() => handleCopyLink(viewingClass.meeting_url, viewingClass.id)}
                          className="mt-3 px-3.5 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer border border-emerald-200"
                        >
                          <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copy Invite Link for Students</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Filled Roster Table with Search */
                  <div>
                    {participants.length > 5 && (
                      <div className="p-3 border-b border-slate-100 bg-slate-50/50">
                        <input
                          type="text"
                          placeholder="Search attendees by name or email..."
                          value={rosterSearch}
                          onChange={(e) => setRosterSearch(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-emerald-500"
                        />
                      </div>
                    )}
                    <div className="max-h-56 overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100 sticky top-0">
                          <tr>
                            <th className="px-5 py-2.5">Attendee Name</th>
                            <th className="px-5 py-2.5">Email</th>
                            <th className="px-5 py-2.5">Status</th>
                            <th className="px-5 py-2.5">Joined / Left</th>
                            <th className="px-5 py-2.5 text-right">Duration</th>
                            <th className="px-5 py-2.5 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                          {filteredParticipants.map((p) => (
                            <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="px-5 py-2.5 font-bold text-slate-900">
                                <div className="flex items-center gap-2">
                                  <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] flex items-center justify-center shrink-0">
                                    {(p.student_name || p.participant_name || 'G')[0].toUpperCase()}
                                  </div>
                                  <div>
                                    <span>{p.student_name || p.participant_name || 'Zoom Attendee'}</span>
                                    {p.zoom_participant_id && (
                                      <span className="block font-mono text-[10px] text-slate-400">
                                        Zoom ID: {p.zoom_participant_id}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-2.5 font-mono text-slate-500 text-[11px]">
                                {p.student_email || p.participant_email || '—'}
                              </td>
                              <td className="px-5 py-2.5">
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  p.status === 'attended'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : p.status === 'registered'
                                    ? 'bg-teal-50 text-teal-800 border border-teal-200'
                                    : 'bg-slate-100 text-slate-500'
                                }`}>
                                  {p.status}
                                </span>
                              </td>
                              <td className="px-5 py-2.5 text-[11px] text-slate-500">
                                {p.joined_at ? (
                                  <div>
                                    <span>In: {formatTimeAmPm(p.joined_at)}</span>
                                    {p.left_at && <span className="block">Out: {formatTimeAmPm(p.left_at)}</span>}
                                  </div>
                                ) : '—'}
                              </td>
                              <td className="px-5 py-2.5 text-right font-semibold text-slate-700">
                                {p.attendance_minutes ? `${p.attendance_minutes} mins` : '—'}
                              </td>
                              <td className="px-5 py-2.5 text-right space-x-2 whitespace-nowrap">
                                {p.status !== 'attended' && (
                                  <button
                                    type="button"
                                    onClick={() => handleMarkAttended(viewingClass, p)}
                                    className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                                  >
                                    Mark Attended
                                  </button>
                                )}
                                {p.status !== 'cancelled' && (p.student_id || p.student) && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveRegistrant(viewingClass, (p.student_id || p.student) as number)}
                                    className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* CLOUD RECORDINGS & STAFF REPORT SECTION */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <PlayCircle className="w-4 h-4 text-teal-700" />
                    <span className="text-xs font-black uppercase tracking-wider text-slate-900">
                      Zoom Cloud Recordings & Session Report
                    </span>
                  </div>
                  {viewingClass.zoom_meeting_id && (
                    <button
                      type="button"
                      disabled={syncingZoomData}
                      onClick={() => handleSyncZoomRecordings(viewingClass)}
                      className="px-3 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${syncingZoomData ? 'animate-spin' : ''}`} />
                      Sync Recordings from Zoom
                    </button>
                  )}
                </div>

                {(viewingClass.recording_url || recordings.length > 0) ? (
                  <div className="flex flex-wrap gap-2">
                    {viewingClass.recording_url && (
                      <a
                        href={viewingClass.recording_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        Open Primary Recording
                      </a>
                    )}
                    {recordings.map(rec => (
                      <a
                        key={rec.id}
                        href={rec.play_url || rec.download_url || '#'}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {rec.recording_type || rec.file_type || 'Recording File'}
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No cloud recordings attached yet.</p>
                )}

                {viewingClass.staff_report && (
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3 text-xs text-slate-700">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 block mb-1">
                      Staff Post-Session Report
                    </span>
                    <p className="whitespace-pre-wrap">{viewingClass.staff_report}</p>
                  </div>
                )}
              </div>

            </div>

            {/* 3. FOOTER BOTTOM BAR (EXACT DESIGN MATCHING image.png) */}
            <div className="px-6 sm:px-8 py-4 bg-white border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
              {/* Left Action: Broadcast Live Now (Crimson Red Pill Button with Live Radar) */}
              <div>
                <button
                  type="button"
                  onClick={() => handleQuickStatus(viewingClass, viewingClass.status === 'live' ? 'completed' : 'live', true)}
                  className={`px-6 py-2.5 rounded-full font-extrabold text-xs shadow-md flex items-center gap-2 cursor-pointer transition-all active:scale-98 ${
                    viewingClass.status === 'live'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-200'
                      : 'bg-[#ff1744] hover:bg-[#e00034] text-white shadow-rose-200'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-white" aria-hidden="true"></span>
                  <span>{viewingClass.status === 'live' ? 'End Broadcast Session' : 'Broadcast Live Now'}</span>
                </button>
              </div>

              {/* Right Actions: Edit Session + Divider + Close */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingClass;
                    setViewingClass(null);
                    handleOpenEdit(target);
                  }}
                  className="px-5 py-2.5 rounded-full border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors shadow-2xs"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#00966d]" />
                  <span>Edit Session</span>
                </button>

                {/* Vertical Divider Line */}
                <div className="h-5 w-px bg-slate-200 mx-1" />

                <button
                  type="button"
                  onClick={() => setViewingClass(null)}
                  className="px-4 py-2.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5 text-slate-500" />
                  <span>Close</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: SCHEDULE LIVE STREAM (CREATE)
          ========================================================================= */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto lms-fade-in"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !submitting) setShowCreateModal(false);
          }}
        >
          <div ref={createModalRef} role="dialog" aria-modal="true" aria-label="Schedule live session" tabIndex={-1} className="bg-white rounded-[32px] max-w-2xl w-full shadow-2xl border border-white/20 overflow-hidden my-8 lms-scale-in">
            {/* Header with Emerald Gradient */}
            <div className="px-6 py-5 bg-gradient-to-r from-[#012d1f] to-[#044431] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center text-emerald-300">
                  <Video className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black tracking-tight">Schedule New Live Stream</h3>
                  <p className="text-xs text-emerald-200/80">Configure conferencing bridge endpoint and session agenda.</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close schedule live session dialog"
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreate} className="p-6 space-y-4 text-xs">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Session Topic / Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Traders"
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-semibold text-slate-900 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                    Parent Course <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={createForm.course_id}
                    onChange={(e) => setCreateForm({ ...createForm, course_id: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-bold text-slate-800 text-xs cursor-pointer"
                  >
                    {courses.length === 0 ? (
                      <option value={0}>No active courses available</option>
                    ) : (
                      courses.map(c => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                    Host Instructor
                  </label>
                  <select
                    value={createForm.instructor_id}
                    onChange={(e) => setCreateForm({ ...createForm, instructor_id: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-bold text-slate-800 text-xs cursor-pointer"
                  >
                    {instructors.map(ins => (
                      <option key={ins.id} value={ins.id}>
                        {ins.first_name ? `${ins.first_name} ${ins.last_name} (${ins.email})` : ins.username || ins.email}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1.5">
                  Conferencing Provider
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'zoom', name: 'Zoom Video', desc: 'Native Zoom Bridge' },
                    { id: 'google_meet', name: 'Google Meet', desc: 'Google Workspace' },
                    { id: 'teams', name: 'MS Teams', desc: 'Enterprise Bridge' },
                    { id: 'builtin', name: 'Builtin WebRTC', desc: 'In-app low latency' }
                  ].map(prov => (
                    <button
                      type="button"
                      key={prov.id}
                      onClick={() => {
                        setCreateForm(prev => ({ ...prev, meeting_provider: prov.id as any, meeting_url: '' }));
                      }}
                      className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        createForm.meeting_provider === prov.id
                          ? 'border-[#00966d] bg-[#e6f7f0] shadow-xs ring-1 ring-[#00966d]'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100 text-slate-700'
                      }`}
                    >
                      <p className="font-extrabold text-slate-900 text-xs">{prov.name}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{prov.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Conferencing Bridge Endpoint / URL {!(createForm.meeting_provider === 'zoom' && createForm.auto_create_zoom && zoomStatus?.configured) && <span className="text-rose-500">*</span>}
                  </label>
                  <div className="flex items-center gap-3">
                    {createForm.meeting_provider === 'zoom' && (
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={createForm.auto_create_zoom && Boolean(zoomStatus?.configured)}
                          disabled={!zoomStatus?.configured}
                          onChange={(e) => setCreateForm({ ...createForm, auto_create_zoom: e.target.checked })}
                          className="rounded accent-emerald-700"
                        />
                        Auto-create via Zoom API
                      </label>
                    )}
                  </div>
                </div>
                {createForm.meeting_provider === 'zoom' && createForm.auto_create_zoom && zoomStatus?.configured ? (
                  <div className="px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-semibold text-xs">
                    Zoom REST API will automatically generate Meeting ID, Join URL, Host Start URL, and Passcode upon scheduling.
                  </div>
                ) : (
                  <input
                    type="url"
                    required
                    placeholder="Enter your meeting join URL"
                    value={createForm.meeting_url}
                    onChange={(e) => setCreateForm({ ...createForm, meeting_url: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-mono text-xs text-slate-900"
                  />
                )}
              </div>

              {createForm.meeting_provider === 'zoom' && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-700">
                      Zoom Meeting Settings & Policy
                    </span>
                    <select
                      value={createForm.timezone}
                      onChange={(e) => setCreateForm({ ...createForm, timezone: e.target.value })}
                      className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-700 outline-none"
                    >
                      <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                      <option value="UTC">UTC</option>
                      <option value="America/New_York">America/New_York</option>
                      <option value="Europe/London">Europe/London</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-semibold text-slate-700">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={createForm.waiting_room}
                        onChange={(e) => setCreateForm({ ...createForm, waiting_room: e.target.checked })}
                        className="rounded accent-emerald-700"
                      />
                      Waiting Room
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={createForm.mute_upon_entry}
                        onChange={(e) => setCreateForm({ ...createForm, mute_upon_entry: e.target.checked })}
                        className="rounded accent-emerald-700"
                      />
                      Mute on Entry
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={createForm.join_before_host}
                        onChange={(e) => setCreateForm({ ...createForm, join_before_host: e.target.checked })}
                        className="rounded accent-emerald-700"
                      />
                      Join Before Host
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={createForm.registration_required}
                        onChange={(e) => setCreateForm({ ...createForm, registration_required: e.target.checked })}
                        className="rounded accent-emerald-700"
                      />
                      Zoom Registration
                    </label>
                    <select
                      value={createForm.auto_recording}
                      onChange={(e) => setCreateForm({ ...createForm, auto_recording: e.target.value as any })}
                      className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-700 outline-none col-span-2 sm:col-span-2"
                    >
                      <option value="cloud">Auto Recording: Cloud</option>
                      <option value="local">Auto Recording: Local</option>
                      <option value="none">Auto Recording: Disabled</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                    Scheduled Start Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={createForm.scheduled_start}
                    onChange={(e) => {
                      const newStart = e.target.value;
                      setCreateForm(prev => ({
                        ...prev,
                        scheduled_start: newStart,
                        scheduled_end: getDefaultEnd(newStart)
                      }));
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-bold text-slate-800 text-xs"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                      Scheduled End Time <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleAdjustDuration(60, false)}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                      >
                        +60m
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustDuration(90, false)}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                      >
                        +90m
                      </button>
                    </div>
                  </div>
                  <input
                    type="datetime-local"
                    required
                    value={createForm.scheduled_end}
                    onChange={(e) => setCreateForm({ ...createForm, scheduled_end: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-bold text-slate-800 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Session Outline & Syllabus Agenda
                </label>
                <textarea
                  rows={3}
                  placeholder="Outline key topics to be covered during this live interactive broadcast..."
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 text-slate-800 text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Recording Video / Replay URL (Optional)
                  </label>
                  <label className="text-[11px] font-bold text-[#00966d] hover:text-emerald-800 cursor-pointer">
                    {uploadingRecording ? 'Uploading...' : 'Upload MP4 Video'}
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      disabled={uploadingRecording}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadRecording(file, false);
                      }}
                    />
                  </label>
                </div>
                <input
                  type="url"
                  placeholder="https://cdn.lmsplatform.com/replays/session.mp4 or /rec/share/..."
                  value={createForm.recording_url}
                  onChange={(e) => setCreateForm({ ...createForm, recording_url: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-mono text-xs text-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-[#00966d] hover:bg-[#00805d] rounded-xl shadow-md shadow-emerald-950/20 flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
                >
                  {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{submitting ? 'Scheduling Stream...' : 'Publish Live Schedule'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: EDIT LIVE SESSION MODAL
          ========================================================================= */}
      {editingClass && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto lms-fade-in"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !submitting) setEditingClass(null);
          }}
        >
          <div ref={editModalRef} role="dialog" aria-modal="true" aria-label="Edit live session" tabIndex={-1} className="bg-white rounded-[32px] max-w-2xl w-full shadow-2xl border border-white/20 overflow-hidden my-8 lms-scale-in">
            {/* Header */}
            <div className="px-6 py-5 bg-gradient-to-r from-[#012d1f] to-[#044431] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center text-emerald-300">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black tracking-tight">Edit Live Session Details</h3>
                  <p className="text-xs text-emerald-200/80">Update broadcast timings, conference link, or host assignment.</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close edit live session dialog"
                onClick={() => setEditingClass(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Session Topic / Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-semibold text-slate-900 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                    Session Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-bold text-slate-800 text-xs cursor-pointer"
                  >
                    <option value="scheduled">Scheduled</option>
                    <option value="live">Live Now (Broadcasting)</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                    Parent Course
                  </label>
                  <select
                    required
                    value={editForm.course_id}
                    onChange={(e) => setEditForm({ ...editForm, course_id: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-bold text-slate-800 text-xs cursor-pointer"
                  >
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                    Host Instructor
                  </label>
                  <select
                    value={editForm.instructor_id}
                    onChange={(e) => setEditForm({ ...editForm, instructor_id: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-bold text-slate-800 text-xs cursor-pointer"
                  >
                    {instructors.map(ins => (
                      <option key={ins.id} value={ins.id}>
                        {ins.first_name ? `${ins.first_name} ${ins.last_name} (${ins.email})` : ins.username || ins.email}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                    Conferencing Provider
                  </label>
                  <select
                    value={editForm.meeting_provider}
                    onChange={(e) => setEditForm({ ...editForm, meeting_provider: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-bold text-slate-800 text-xs cursor-pointer"
                  >
                    <option value="zoom">Zoom Video</option>
                    <option value="google_meet">Google Meet</option>
                    <option value="teams">Microsoft Teams</option>
                    <option value="builtin">Builtin WebRTC</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Conferencing Bridge Endpoint
                  </label>
                </div>
                <input
                  type="url"
                  required
                  value={editForm.meeting_url}
                  onChange={(e) => setEditForm({ ...editForm, meeting_url: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-mono text-xs text-slate-900"
                />
              </div>

              {editForm.meeting_provider === 'zoom' && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-700">
                      Zoom Meeting Settings & Policy
                    </span>
                    <select
                      value={editForm.timezone}
                      onChange={(e) => setEditForm({ ...editForm, timezone: e.target.value })}
                      className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-700 outline-none"
                    >
                      <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                      <option value="UTC">UTC</option>
                      <option value="America/New_York">America/New_York</option>
                      <option value="Europe/London">Europe/London</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] font-semibold text-slate-700">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editForm.waiting_room}
                        onChange={(e) => setEditForm({ ...editForm, waiting_room: e.target.checked })}
                        className="rounded accent-emerald-700"
                      />
                      Waiting Room
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editForm.mute_upon_entry}
                        onChange={(e) => setEditForm({ ...editForm, mute_upon_entry: e.target.checked })}
                        className="rounded accent-emerald-700"
                      />
                      Mute on Entry
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editForm.join_before_host}
                        onChange={(e) => setEditForm({ ...editForm, join_before_host: e.target.checked })}
                        className="rounded accent-emerald-700"
                      />
                      Join Before Host
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editForm.registration_required}
                        onChange={(e) => setEditForm({ ...editForm, registration_required: e.target.checked })}
                        className="rounded accent-emerald-700"
                      />
                      Zoom Registration
                    </label>
                    <select
                      value={editForm.auto_recording}
                      onChange={(e) => setEditForm({ ...editForm, auto_recording: e.target.value as any })}
                      className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-700 outline-none col-span-2"
                    >
                      <option value="cloud">Auto Recording: Cloud</option>
                      <option value="local">Auto Recording: Local</option>
                      <option value="none">Auto Recording: Disabled</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                    Scheduled Start Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={editForm.scheduled_start}
                    onChange={(e) => setEditForm({ ...editForm, scheduled_start: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-bold text-slate-800 text-xs"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                      Scheduled End Time
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleAdjustDuration(60, true)}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                      >
                        +60m
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustDuration(90, true)}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                      >
                        +90m
                      </button>
                    </div>
                  </div>
                  <input
                    type="datetime-local"
                    required
                    value={editForm.scheduled_end}
                    onChange={(e) => setEditForm({ ...editForm, scheduled_end: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-bold text-slate-800 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Session Description & Agenda
                </label>
                <textarea
                  rows={3}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 text-slate-800 text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Recording Video / Replay URL
                  </label>
                  <label className="text-[11px] font-bold text-[#00966d] hover:text-emerald-800 cursor-pointer">
                    {uploadingRecording ? 'Uploading...' : 'Upload MP4 Video'}
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      disabled={uploadingRecording}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadRecording(file, true);
                      }}
                    />
                  </label>
                </div>
                <input
                  type="url"
                  placeholder="https://... or upload an MP4 video"
                  value={editForm.recording_url}
                  onChange={(e) => setEditForm({ ...editForm, recording_url: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-mono text-xs text-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingClass(null)}
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-[#00966d] hover:bg-[#00805d] rounded-xl shadow-md shadow-emerald-950/20 flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
                >
                  {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{submitting ? 'Saving Changes...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 4: CONFIRM DELETE MODAL
          ========================================================================= */}
      {deletingClass && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !submitting) setDeletingClass(null);
          }}
        >
          <div ref={deleteModalRef} role="dialog" aria-modal="true" aria-label="Delete live session" tabIndex={-1} className="bg-white rounded-[32px] max-w-md w-full p-6 sm:p-8 shadow-2xl border border-white/20 text-center lms-scale-in">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 mx-auto mb-4">
              <Trash2 className="w-7 h-7" />
            </div>

            <h3 className="text-lg font-black text-slate-900 tracking-tight">Delete Live Class Session?</h3>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Are you sure you want to delete <span className="font-bold text-slate-800">"{deletingClass.title}"</span>? 
              This will remove the meeting endpoint and invalidate participant schedule entries. This action cannot be undone.
            </p>

            <div className="flex items-center justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={() => setDeletingClass(null)}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer transition-colors"
              >
                Keep Session
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={submitting}
                className="px-5 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md shadow-rose-200 cursor-pointer disabled:opacity-50 transition-all"
              >
                {submitting ? 'Deleting...' : 'Yes, Delete Session'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* =========================================================================
          MODAL 5: ZOOM API & WEBHOOK STATUS MODAL
          ========================================================================= */}
      {showZoomModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !submitting) setShowZoomModal(false);
          }}
        >
          <div ref={zoomModalRef} role="dialog" aria-modal="true" aria-label="Zoom integration setup" tabIndex={-1} className="bg-white rounded-[32px] max-w-2xl w-full shadow-2xl border border-white/20 overflow-hidden my-8 lms-scale-in">
            <div className="px-6 py-5 bg-gradient-to-r from-[#012d1f] to-[#044431] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center text-emerald-300">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black tracking-tight">Zoom Server-to-Server OAuth & Webhooks</h3>
                  <p className="text-xs text-emerald-200/80">Backend credentials, webhook endpoint, and recent Zoom events.</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Zoom integration setup"
                onClick={() => setShowZoomModal(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`p-3.5 rounded-2xl border ${zoomStatus?.configured ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Server-to-Server OAuth</p>
                  <p className={`text-sm font-black mt-1 ${zoomStatus?.configured ? 'text-emerald-800' : 'text-amber-800'}`}>
                    {zoomStatus?.configured ? 'Configured & Ready' : 'Credentials Not Set in .env'}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">Host User: {zoomStatus?.host_user_id || 'me'}</p>
                </div>
                <div className={`p-3.5 rounded-2xl border ${zoomStatus?.webhook_configured ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200'}`}>
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Webhook Verification</p>
                  <p className="text-sm font-black mt-1 text-slate-900">
                    {zoomStatus?.webhook_configured ? 'Secret Token Active' : 'Secret Token Optional'}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 mt-1 truncate">POST /api/webhooks/zoom/</p>
                </div>
              </div>

              {!zoomStatus?.configured && (
                <div className="rounded-2xl bg-slate-900 text-slate-100 p-4 font-mono text-[11px] space-y-1">
                  <p className="text-emerald-300 font-sans font-bold text-xs mb-1">
                    Add these keys to lms_backend/.env to enable live Zoom API creation:
                  </p>
                  <p>ZOOM_ACCOUNT_ID=your_account_id</p>
                  <p>ZOOM_CLIENT_ID=your_client_id</p>
                  <p>ZOOM_CLIENT_SECRET=your_client_secret</p>
                  <p>ZOOM_WEBHOOK_SECRET_TOKEN=your_webhook_secret_token</p>
                </div>
              )}

              <div>
                <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-700 mb-2">
                  Recent Zoom Webhook Events ({webhookLogs.length})
                </h4>
                {webhookLogs.length === 0 ? (
                  <p className="text-slate-400 py-4 text-center border border-dashed border-slate-200 rounded-2xl">
                    No Zoom webhook events received yet.
                  </p>
                ) : (
                  <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-2xl divide-y divide-slate-100">
                    {webhookLogs.slice(0, 20).map(log => (
                      <div key={log.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">{log.event_type}</p>
                          <p className="text-[11px] text-slate-500">
                            Meeting: {log.zoom_meeting_id || 'N/A'} · {log.processing_notes || ''}
                          </p>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {new Date(log.received_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
