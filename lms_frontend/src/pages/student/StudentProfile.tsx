import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  User as UserIcon, 
  Mail, 
  MapPin, 
  Globe, 
  Calendar, 
  Award, 
  BookOpen, 
  Edit3,
  CheckCircle2,
  Sparkles,
  Clock,
  Target,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  Play,
  Copy,
  Check,
  ExternalLink,
  Share2,
  Flame,
  GraduationCap,
  Search,
  FileText,
  Phone,
  Layers,
  ChevronRight,
  Camera,
  Loader2,
  X,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { Enrollment, Certificate, StudentDashboardData } from '../../types';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

export const StudentProfile: React.FC = () => {
  const { user, updateUser } = useAuth();
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageToast, setImageToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [dashboardData, setDashboardData] = useState<StudentDashboardData | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [studyHours, setStudyHours] = useState<number>(0);
  const [completedLessonsCount, setCompletedLessonsCount] = useState<number>(0);
  const [streakDays, setStreakDays] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<'overview' | 'courses' | 'certificates' | 'about'>('overview');
  const [courseSearch, setCourseSearch] = useState('');
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const requestIdRef = React.useRef(0);

  const shareModalRef = useFocusTrap<HTMLDivElement>(shareModalOpen);
  useEscapeKey(shareModalOpen, () => setShareModalOpen(false));

  const loadProfileData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    try {
      setLoading(true);
      setLoadError(null);
      const dash = await api.getStudentDashboard();

      if (reqId !== requestIdRef.current) return;

      if (dash) {
        setDashboardData(dash);
        if (dash.user && typeof dash.user.is_verified === 'boolean') {
          updateUser({ is_verified: dash.user.is_verified });
        }
        setEnrollments(dash.enrollments || []);
        const validCerts = (dash.certificates || []).filter(
          (c) => c.status === 'approved' || c.status === 'issued'
        );
        setCertificates(validCerts);
        if (dash.stats) {
          setStudyHours(dash.stats.study_hours || 0);
          setCompletedLessonsCount(dash.stats.completed_lessons_count || 0);
          setStreakDays(dash.stats.streak_days || 0);
        }
      }
    } catch (err: any) {
      if (reqId === requestIdRef.current) {
        setLoadError(
          err?.response?.data?.detail ||
            err?.response?.data?.error ||
            'Failed to load profile summary. Please try again.'
        );
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  const isVerified = Boolean(dashboardData?.user?.is_verified ?? user?.is_verified);

  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    : '—';

  const userBio =
    user?.profile?.bio ||
    (user as any)?.bio ||
    '';

  const userAddress =
    user?.profile?.address ||
    user?.profile?.city ||
    user?.profile?.country ||
    (user as any)?.address ||
    (user as any)?.city ||
    (user as any)?.country ||
    '';
  const userWebsite =
    user?.profile?.website ||
    user?.profile?.github_url ||
    (user as any)?.website ||
    (user as any)?.github;
  const userPhone = user?.phone || (user as any)?.phone;
  const studentIdNumber = user?.student_code || (user?.id ? `MKE-${String(user.id).padStart(5, '0')}` : '—');

  const completedCoursesCount = enrollments.filter(e => (Number(e.progress_percentage) || 0) >= 100 || e.status === 'completed').length;
  const inProgressCoursesCount = enrollments.length - completedCoursesCount;
  const avgProgress = enrollments.length > 0
    ? Math.round(enrollments.reduce((acc, curr) => {
        const p = curr.status === 'completed' || (Number(curr.progress_percentage) || 0) >= 100
          ? 100
          : Math.min(100, Math.round(Number(curr.progress_percentage) || 0));
        return acc + p;
      }, 0) / enrollments.length)
    : 0;

  const filteredEnrollments = enrollments.filter(e => {
    const title = e.course?.title || '';
    const cat = e.course?.category?.name || '';
    return title.toLowerCase().includes(courseSearch.toLowerCase()) || 
           cat.toLowerCase().includes(courseSearch.toLowerCase());
  });

  const profileShareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const displayName = `${user?.first_name || user?.username || 'Student'}${user?.last_name ? ` ${user.last_name}` : ''}`.trim();
  const profileShareSummary = [
    `${displayName} (@${user?.username || 'student'})`,
    `Student ID: ${studentIdNumber} | Status: ${isVerified ? 'Verified Scholar' : 'Unverified'}`,
    `Enrolled Courses: ${enrollments.length} | Completed: ${completedCoursesCount} | Certificates: ${certificates.length} | Study Time: ${studyHours}h`,
    `Profile: ${profileShareUrl}`,
  ].join('\n');

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyProfileLink = async () => {
    const ok = await copyTextToClipboard(profileShareUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleCopyProfileSummary = async () => {
    const ok = await copyTextToClipboard(profileShareSummary);
    if (ok) {
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${displayName} — Academic Profile`,
          text: profileShareSummary,
          url: profileShareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    setShareModalOpen(true);
  };

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setImageToast({ message: 'Please select a valid image file (PNG, JPG, WEBP, GIF)', type: 'error' });
      setTimeout(() => setImageToast(null), 3500);
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setImageToast({ message: 'File size exceeds 5MB limit. Please choose a smaller image.', type: 'error' });
      setTimeout(() => setImageToast(null), 3500);
      return;
    }

    setIsUploadingImage(true);
    setImageToast(null);

    try {
      const res = await api.uploadAvatar(file);
      if (res?.profile_image) {
        updateUser({ profile_image: res.profile_image });
        setImageToast({ message: 'Profile photo updated successfully!', type: 'success' });
      } else {
        setImageToast({ message: 'Failed to upload photo. Please try again.', type: 'error' });
      }
    } catch (err: any) {
      setImageToast({
        message: err?.response?.data?.detail || 'Failed to upload photo. Please try again.',
        type: 'error',
      });
    } finally {
      setIsUploadingImage(false);
      setTimeout(() => setImageToast(null), 4000);
      if (e.target) e.target.value = '';
    }
  };

  return (
    <div className="w-full max-w-[1400px] mx-auto space-y-6 sm:space-y-8 pb-10 sm:pb-16 font-sans min-w-0">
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
            onClick={loadProfileData}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition-colors shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}
      
      {/* 1. Header Hero Card with Brand Gradient & Ambient Glows */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 shadow-sm transition-all">
        
        {/* Cover Banner with Brand Emerald Horizon */}
        <div className="relative h-36 sm:h-56 bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-900 overflow-hidden">
          {/* Subtle Ambient Decorative Glows */}
          <div className="absolute -top-16 -right-16 w-80 h-80 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 left-1/4 w-72 h-72 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />
          
          {/* Subtle Geometric Overlay */}
          <div className="absolute inset-0 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:24px_24px] opacity-10" />

          {/* Top Status Strip */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 p-3.5 sm:p-6 text-[11px] sm:text-xs text-emerald-200/90">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 backdrop-blur-md font-semibold text-emerald-300">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Accredited Student Academic Profile</span>
            </div>

            <div className="hidden sm:flex items-center gap-2 bg-black/30 backdrop-blur-md px-3 py-1 rounded-full border border-white/10 text-slate-300">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>ID: {studentIdNumber}</span>
            </div>
          </div>
        </div>

        {/* Profile Identity & Action Bar */}
        <div className="relative px-4 sm:px-10 pb-6 sm:pb-8 pt-0">
          {imageToast && (
            <div
              role={imageToast.type === 'error' ? 'alert' : 'status'}
              className={`mb-4 mt-2 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between border transition-all lms-fade-in ${
              imageToast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              <div className="flex items-center gap-2 min-w-0">
                {imageToast.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                <span className="break-words">{imageToast.message}</span>
              </div>
              <button 
                onClick={() => setImageToast(null)} 
                className="text-slate-400 hover:text-slate-600 ml-3 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 sm:gap-6 -mt-12 sm:-mt-20 mb-5 sm:mb-6">
            
            {/* Avatar & Key Persona Details */}
            <div className="flex flex-col sm:flex-row sm:items-end gap-3.5 sm:gap-5 min-w-0">
              <div className="relative shrink-0 self-start group">
                {/* Hidden File Input for Avatar Upload */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={handleImageFileChange}
                />

                {/* Avatar Display Container */}
                <div 
                  onClick={() => !isUploadingImage && fileInputRef.current?.click()}
                  className="relative w-24 h-24 sm:w-36 sm:h-36 rounded-2xl sm:rounded-3xl overflow-hidden ring-4 ring-white shadow-xl bg-slate-100 cursor-pointer"
                  title="Click to change profile photo"
                >
                  {user?.profile_image ? (
                    <img
                      src={user.profile_image}
                      alt={user.first_name || user.username}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-black text-3xl sm:text-4xl flex items-center justify-center">
                      {(user?.first_name?.[0] || user?.username?.[0] || 'S').toUpperCase()}
                    </div>
                  )}

                  {/* Dark Hover Overlay */}
                  <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white z-10">
                    <Camera className="w-6 h-6 text-white mb-1" />
                    <span className="text-[11px] font-bold text-slate-100">Change Photo</span>
                  </div>

                  {/* Active Uploading Spinner Overlay */}
                  {isUploadingImage && (
                    <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-xs flex flex-col items-center justify-center text-white z-20">
                      <Loader2 className="w-7 h-7 animate-spin text-emerald-400 mb-1" />
                      <span className="text-[10px] font-bold tracking-wide">Uploading...</span>
                    </div>
                  )}
                </div>

                {/* Floating Quick Camera Upload Button */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingImage}
                  className="absolute -bottom-1 -right-1 p-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white ring-4 ring-white shadow-lg transition-transform hover:scale-110 cursor-pointer z-20 flex items-center justify-center"
                  title="Upload new profile photo"
                >
                  {isUploadingImage ? (
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                </button>

                {/* Active Academic Status Indicator */}
                <div 
                  className="absolute top-2 left-2 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center shadow-md z-10"
                  title="Active Academic Status"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                </div>
              </div>

              <div className="space-y-1.5 pt-1 sm:pt-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                  <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight break-words">
                    {user?.first_name || user?.username} {user?.last_name || ''}
                  </h1>
                  {isVerified ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[11px] font-bold whitespace-nowrap">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                      Verified Scholar
                    </span>
                  ) : (
                    <Link
                      to="/student/settings?tab=verification"
                      className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80 hover:bg-amber-100 text-[11px] font-bold whitespace-nowrap transition-colors"
                      title="Identity not verified yet — click to complete KYC verification"
                    >
                      <ShieldAlert className="w-3 h-3 text-amber-600 shrink-0" />
                      Unverified
                    </Link>
                  )}
                </div>

                <p className="text-xs sm:text-sm font-medium text-slate-500 flex flex-wrap items-center gap-x-2.5 sm:gap-x-3 gap-y-1">
                  <span>@{user?.username || 'student'}</span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-slate-600">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    Member since {memberSince}
                  </span>
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 shrink-0 pt-1 lg:pt-0">
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200/90 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs active:scale-95 cursor-pointer"
                title="Share academic profile"
              >
                <Share2 className="w-3.5 h-3.5 text-slate-500" />
                <span>Share Profile</span>
              </button>

              <Link
                to="/student/settings"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/25 active:scale-95"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile Settings</span>
              </Link>
            </div>
          </div>

          {/* Bio Snippet */}
          {userBio && (
            <div className="pt-4 border-t border-slate-100 max-w-3xl">
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                {userBio}
              </p>
            </div>
          )}

          {/* Quick Contact & Telemetry Meta Pills */}
          <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-6 gap-y-2.5 text-xs text-slate-600 pt-4 sm:pt-5 mt-4 sm:mt-5 border-t border-slate-100">
            {user?.email && (
              <div className="flex items-center gap-2 font-medium min-w-0">
                <div className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                  <Mail className="w-3.5 h-3.5" />
                </div>
                <span className="break-all">{user.email}</span>
              </div>
            )}

            {userPhone && (
              <div className="flex items-center gap-2 font-medium">
                <div className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                  <Phone className="w-3.5 h-3.5" />
                </div>
                <span>{userPhone}</span>
              </div>
            )}

            {userAddress && (
              <div className="flex items-center gap-2 font-medium min-w-0">
                <div className="w-6 h-6 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 shrink-0">
                  <MapPin className="w-3.5 h-3.5" />
                </div>
                <span className="break-words">{userAddress}</span>
              </div>
            )}

            {userWebsite && (
              <div className="flex items-center gap-2 font-medium min-w-0">
                <div className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <Globe className="w-3.5 h-3.5" />
                </div>
                <a 
                  href={userWebsite.startsWith('http') ? userWebsite : `https://${userWebsite}`} 
                  target="_blank" 
                  rel="noreferrer" 
                  className="text-emerald-700 hover:text-emerald-800 hover:underline inline-flex items-center gap-1 font-semibold break-all"
                >
                  <span>{userWebsite.replace(/^https?:\/\//, '')}</span>
                  <ExternalLink className="w-3 h-3 text-emerald-600 shrink-0" />
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Executive Academic KPI Metric Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        
        {/* Metric 1: Total Enrolled */}
        <div className="bg-white p-3.5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all group min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider truncate">Curriculums</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-emerald-50 to-emerald-100/70 border border-emerald-200/60 text-emerald-600 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0">
              <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          
          <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {enrollments.length}
            </span>
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase">Enrolled</span>
          </div>

          <div className="mt-1.5 sm:mt-2 text-[10px] sm:text-[11px] text-slate-500 font-medium leading-tight">
            <strong className="text-emerald-700 font-bold">{inProgressCoursesCount}</strong> active, <strong className="text-slate-700">{completedCoursesCount}</strong> completed
          </div>
        </div>

        {/* Metric 2: Study Hours */}
        <div className="bg-white p-3.5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all group min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider truncate">Study Time</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-100/70 border border-teal-200/60 text-teal-700 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0">
              <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          
          <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {studyHours}
            </span>
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase">Hours</span>
          </div>

          <div className="mt-1.5 sm:mt-2 text-[10px] sm:text-[11px] text-slate-500 font-medium leading-tight">
            Across <strong className="text-slate-800 font-bold">{completedLessonsCount}</strong> lectures passed
          </div>
        </div>

        {/* Metric 3: Overall Completion */}
        <div className="bg-white p-3.5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all group min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider truncate">Avg Progress</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-100/70 border border-emerald-200/60 text-emerald-600 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0">
              <Target className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          
          <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {avgProgress}%
            </span>
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase">Overall</span>
          </div>

          <div className="mt-2 w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
            <div 
              className="bg-emerald-600 h-full rounded-full transition-all duration-500" 
              style={{ width: `${Math.min(100, Math.max(0, avgProgress))}%` }}
            />
          </div>
        </div>

        {/* Metric 4: Verified Certifications */}
        <div className="bg-white p-3.5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all group min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider truncate">Certificates</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-amber-50 to-amber-100/70 border border-amber-200/60 text-amber-600 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0">
              <Award className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          
          <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {certificates.length}
            </span>
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase">Earned</span>
          </div>

          <div className="mt-1.5 sm:mt-2 text-[10px] sm:text-[11px] text-emerald-700 font-semibold flex items-center gap-1 leading-tight">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">Verified Credentials</span>
          </div>
        </div>
      </div>

      {/* 3. Tab Workspace Navigation Bar */}
      <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none py-1 w-full">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
              activeTab === 'overview'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Overview & Activity</span>
          </button>

          <button
            onClick={() => setActiveTab('courses')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
              activeTab === 'courses'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Enrolled Programs</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
              activeTab === 'courses' ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
            }`}>
              {enrollments.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('certificates')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
              activeTab === 'certificates'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Certifications & Honors</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
              activeTab === 'certificates' ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-700'
            }`}>
              {certificates.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('about')}
            className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0 ${
              activeTab === 'about'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span>Academic Identity</span>
          </button>
        </div>
      </div>

      {/* 4. Tab Contents */}
      
      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Column (2 spans): Primary Highlights */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Active Streak & Milestone Card */}
            <div className="bg-gradient-to-r from-emerald-900 via-slate-900 to-emerald-950 rounded-2xl sm:rounded-3xl p-4 sm:p-7 text-white relative overflow-hidden shadow-sm">
              <div className="absolute right-0 bottom-0 translate-x-8 translate-y-8 w-60 h-60 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
              
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
                    <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                    <span>Consistent Learning Cadence</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-white tracking-tight">
                    {streakDays > 0 ? `${streakDays}-Day Consecutive Study Streak!` : 'Ready to ignite your learning streak?'}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed max-w-lg">
                    Regular daily lecture consumption and quiz submissions unlock accredited graduation certificates and career milestone badges.
                  </p>
                </div>

                <Link
                  to="/student/my-progress"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold transition-all shadow-md shrink-0 active:scale-95"
                >
                  <span>View Telemetry</span>
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-600" />
                </Link>
              </div>
            </div>

            {/* In-Progress Programs Showcase */}
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-7 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-emerald-600 shrink-0" />
                  <h3 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">Active Curriculums in Progress</h3>
                </div>
                <Link
                  to="/student/my-courses"
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:underline flex items-center gap-1 shrink-0"
                >
                  <span>All Courses</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {enrollments.length === 0 ? (
                <div className="py-10 sm:py-12 text-center">
                  <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">No course enrollments found</h4>
                  <p className="text-xs text-slate-500 mt-1 mb-4">
                    Explore our curriculum catalog to begin your learning journey.
                  </p>
                  <Link
                    to="/student/course-requests"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-500 transition-all shadow-sm"
                  >
                    <span>Browse Catalog</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {enrollments.slice(0, 3).map((item) => {
                    const c = item.course;
                    const isDone = (Number(item.progress_percentage) || 0) >= 100 || item.status === 'completed';
                    const progVal = isDone ? 100 : Math.min(100, Math.round(Number(item.progress_percentage) || 0));
                    const continueUrl = item.last_lesson_id 
                      ? `/learn/${item.course_id}/lesson/${item.last_lesson_id}`
                      : `/student/course/${item.course_id}`;

                    return (
                      <div 
                        key={item.id}
                        className="p-3.5 sm:p-4 rounded-2xl border border-slate-100 hover:border-emerald-200 hover:bg-emerald-50/20 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          {c?.thumbnail ? (
                            <img
                              src={c.thumbnail}
                              alt={c.title}
                              className="w-14 h-11 rounded-xl object-cover shrink-0 border border-slate-200"
                            />
                          ) : (
                            <div className="w-14 h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                              <BookOpen className="w-5 h-5" />
                            </div>
                          )}

                          <div className="space-y-1 min-w-0">
                            <h4 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-1">
                              {c?.title || 'Course Program'}
                            </h4>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                              <span className="font-semibold text-slate-700">{c?.category?.name || 'Curriculum'}</span>
                              <span>•</span>
                              <span>{progVal}% Completed</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                          <div className="flex-1 sm:w-28 sm:flex-initial">
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className="bg-emerald-600 h-full rounded-full"
                                style={{ width: `${progVal}%` }}
                              />
                            </div>
                          </div>

                          <Link
                            to={continueUrl}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white transition-all border border-emerald-200/80 group-hover:border-emerald-600 shrink-0"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>{isDone ? 'Review' : 'Resume'}</span>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column (1 span): Virtual Student ID Card & Credentials */}
          <div className="space-y-5 sm:space-y-6">
            
            {/* Virtual Student Identity Card */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 rounded-2xl sm:rounded-3xl p-5 sm:p-6 text-white border border-slate-700 shadow-md relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-xl pointer-events-none" />
              
              <div className="relative z-10 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                      MONEY KRISHNA EDUCATION
                    </span>
                    <h4 className="text-xs font-bold text-slate-300">Official Student Identity</h4>
                  </div>
                  <ShieldCheck className="w-6 h-6 text-emerald-400" />
                </div>

                <div className="flex items-center gap-3.5 py-1">
                  {user?.profile_image ? (
                    <img
                      src={user.profile_image}
                      alt={user.first_name}
                      className="w-12 h-12 rounded-xl object-cover ring-2 ring-emerald-500/50"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-emerald-700 text-white font-bold flex items-center justify-center ring-2 ring-emerald-500/50">
                      {(user?.first_name?.[0] || 'S').toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <h5 className="text-sm font-bold text-white truncate">
                      {user?.first_name || user?.username} {user?.last_name || ''}
                    </h5>
                    <p className="text-[11px] text-emerald-300 font-mono font-medium">
                      {studentIdNumber}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/10 text-[10px]">
                  <div>
                    <span className="text-slate-400 block font-semibold">STATUS</span>
                    <span className={`font-bold uppercase ${isVerified ? 'text-emerald-400' : 'text-amber-300'}`}>
                      {isVerified ? 'Verified Scholar' : 'Unverified'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold">ROLE</span>
                    <span className="text-white font-bold uppercase">{user?.role || 'Student'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Honors & Certificates Preview */}
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" />
                  <h3 className="text-sm font-bold text-slate-900">Accredited Credentials</h3>
                </div>
                <Link
                  to="/student/certificates"
                  className="text-xs font-bold text-emerald-700 hover:underline"
                >
                  View All
                </Link>
              </div>

              {certificates.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-center space-y-2">
                  <p className="text-xs text-slate-600 font-medium">No certificates awarded yet.</p>
                  <p className="text-[11px] text-slate-400">Complete all curriculum lectures and capstone quizzes to unlock your verified credential.</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {certificates.slice(0, 2).map((cert) => (
                    <div 
                      key={cert.id} 
                      className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200/80 flex items-start gap-3"
                    >
                      <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Award className="w-4 h-4" />
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <h5 className="font-bold text-slate-900 text-xs truncate">{cert.course_title}</h5>
                        <p className="text-[10px] text-slate-500">Issued {cert.issue_date}</p>
                        <span className="text-[10px] font-mono font-bold text-emerald-700 block">
                          {cert.certificate_number}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* TAB 2: ENROLLED COURSES */}
      {activeTab === 'courses' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-8 shadow-2xs space-y-5 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">All Enrolled Curriculums</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Full catalog of courses registered under your academic profile.
              </p>
            </div>

            {/* Course Search */}
            <div className="relative w-full sm:w-auto sm:min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="Filter enrolled courses..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
              />
            </div>
          </div>

          {filteredEnrollments.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-emerald-100">
                <BookOpen className="w-7 h-7" />
              </div>
              <h4 className="text-base font-bold text-slate-900">No courses match your query</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-5">
                Explore our full selection of academic and professional courses.
              </p>
              <Link
                to="/student/course-requests"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-500 transition-all shadow-md shadow-emerald-600/25"
              >
                <span>Browse Catalog</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredEnrollments.map((enr) => {
                const c = enr.course;
                const isCompleted = (Number(enr.progress_percentage) || 0) >= 100 || enr.status === 'completed';
                const progVal = isCompleted ? 100 : Math.min(100, Math.round(Number(enr.progress_percentage) || 0));
                const playUrl = enr.last_lesson_id 
                  ? `/learn/${enr.course_id}/lesson/${enr.last_lesson_id}`
                  : `/student/course/${enr.course_id}`;

                return (
                  <div 
                    key={enr.id}
                    className="bg-white rounded-2xl border border-slate-200/80 hover:border-emerald-300 hover:shadow-md transition-all overflow-hidden flex flex-col group"
                  >
                    {/* Thumbnail */}
                    <div className="relative aspect-video bg-slate-100 overflow-hidden">
                      {c?.thumbnail ? (
                        <img 
                          src={c.thumbnail} 
                          alt={c.title} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-emerald-800 to-teal-900 flex items-center justify-center text-white">
                          <BookOpen className="w-10 h-10 opacity-70" />
                        </div>
                      )}

                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-black/60 text-white backdrop-blur-md">
                        {c?.category?.name || 'Course'}
                      </span>

                      {isCompleted && (
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white flex items-center gap-1 shadow-sm">
                          <CheckCircle2 className="w-3 h-3" />
                          Certified
                        </span>
                      )}
                    </div>

                    {/* Details */}
                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-2">
                          {c?.title || 'Course Title'}
                        </h4>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Enrolled: {enr.enrolled_at ? new Date(enr.enrolled_at).toLocaleDateString() : 'Active'}
                        </p>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-slate-500">Curriculum Progress</span>
                          <span className="text-emerald-700 font-bold">{progVal}%</span>
                        </div>

                        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-emerald-600 h-full rounded-full transition-all"
                            style={{ width: `${progVal}%` }}
                          />
                        </div>

                        <Link
                          to={playUrl}
                          className="w-full mt-3 inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-500 transition-all shadow-sm active:scale-95"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          <span>{isCompleted ? 'Review Lectures' : 'Continue Learning'}</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VERIFIED CERTIFICATES */}
      {activeTab === 'certificates' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-8 shadow-2xs space-y-5 sm:space-y-6">
          <div className="pb-4 border-b border-slate-100">
            <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">Verified Certifications & Credentials</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Accredited certificates awarded for passing all lecture requirements and graduation assessments.
            </p>
          </div>

          {certificates.length === 0 ? (
            <div className="py-12 sm:py-16 text-center">
              <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-amber-200/80">
                <Award className="w-8 h-8" />
              </div>
              <h4 className="text-base font-bold text-slate-900">No certificates awarded yet</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-5">
                Complete 100% of your course modules and pass module tests to earn official verified certificates.
              </p>
              <Link
                to="/student/my-courses"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-500 transition-all shadow-md shadow-emerald-600/25"
              >
                <span>Continue Enrolled Courses</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {certificates.map((cert) => (
                <div 
                  key={cert.id}
                  className="p-4 sm:p-6 rounded-2xl bg-gradient-to-br from-amber-50/50 via-white to-amber-50/30 border border-amber-200 hover:border-amber-300 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                        <Award className="w-5 h-5 sm:w-6 sm:h-6" />
                      </div>
                      <div className="min-w-0">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-100/70 px-2.5 py-0.5 rounded-full border border-amber-200">
                          Accredited Certificate
                        </span>
                        <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-1 break-words">
                          {cert.course_title}
                        </h4>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 py-3 border-y border-amber-100 text-xs text-slate-600">
                    <div>
                      <span className="text-[10px] text-slate-400 block font-semibold">ISSUE DATE</span>
                      <span className="font-bold text-slate-800">{cert.issue_date}</span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block font-semibold">CREDENTIAL ID</span>
                      <span className="font-mono font-bold text-emerald-700 truncate block">
                        {cert.certificate_number}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Verified & Valid</span>
                    </div>

                    <Link
                      to="/student/certificates"
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white transition-all shadow-sm active:scale-95"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>View Credential</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ACADEMIC IDENTITY & BIO */}
      {activeTab === 'about' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-8 shadow-2xs space-y-5 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">Academic Identity & Details</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Official student record information registered on the learning platform.
              </p>
            </div>

            <Link
              to="/student/settings"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5 text-slate-500" />
              <span>Update Profile</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 text-xs">
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 border border-slate-100 space-y-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Primary Account Information
              </span>
              
              <div className="space-y-2.5">
                <div className="flex justify-between gap-3 py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium shrink-0">Full Name</span>
                  <span className="text-slate-900 font-bold text-right break-words">{user?.first_name || user?.username} {user?.last_name || ''}</span>
                </div>
                <div className="flex justify-between gap-3 py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium shrink-0">Username</span>
                  <span className="text-slate-900 font-bold text-right break-all">@{user?.username}</span>
                </div>
                <div className="flex justify-between gap-3 py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium shrink-0">Email Address</span>
                  <span className="text-slate-900 font-bold text-right break-all">{user?.email || 'N/A'}</span>
                </div>
                <div className="flex justify-between gap-3 py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium shrink-0">Student ID Number</span>
                  <span className="text-emerald-700 font-mono font-bold text-right">{studentIdNumber}</span>
                </div>
                <div className="flex justify-between gap-3 py-1">
                  <span className="text-slate-500 font-medium shrink-0">Registration Date</span>
                  <span className="text-slate-900 font-bold text-right">{memberSince}</span>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 border border-slate-100 space-y-3">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Contact & Regional Metadata
              </span>

              <div className="space-y-2.5">
                <div className="flex justify-between gap-3 py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium shrink-0">Contact Phone</span>
                  <span className="text-slate-900 font-bold text-right">{userPhone || 'Not specified'}</span>
                </div>
                <div className="flex justify-between gap-3 py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium shrink-0">Location</span>
                  <span className="text-slate-900 font-bold text-right break-words">{userAddress || 'Not specified'}</span>
                </div>
                <div className="flex justify-between gap-3 py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium shrink-0">System Role</span>
                  <span className="text-emerald-700 font-bold uppercase text-right">{user?.role || 'Student'}</span>
                </div>
                <div className="flex justify-between gap-3 py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 font-medium shrink-0">Account Status</span>
                  <span className={`font-bold text-right ${isVerified ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {isVerified ? 'Active & Verified' : 'Active (Unverified)'}
                  </span>
                </div>
                <div className="flex justify-between gap-3 py-1">
                  <span className="text-slate-500 font-medium shrink-0">Portfolio / Website</span>
                  <span className="text-slate-900 font-bold text-right truncate max-w-[180px]">{userWebsite || 'None'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/50 border border-emerald-100/80 space-y-2">
            <h4 className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Academic Integrity & Verification Standards</span>
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              All credentials and progress telemetry associated with ID <strong className="font-mono text-emerald-800">{studentIdNumber}</strong> are cryptographically verified through our academic learning registry. Certificates issued can be verified online by employers and educational institutions.
            </p>
          </div>
        </div>
      )}

      {/* Share Profile Modal */}
      {shareModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShareModalOpen(false)}
        >
          <div
            ref={shareModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Share academic profile"
            className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-emerald-900 via-slate-900 to-emerald-950 px-5 py-4 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                  <Share2 className="w-4 h-4 text-emerald-300" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-white truncate">Share Academic Profile</h3>
                  <p className="text-[11px] text-emerald-200/80 truncate">{displayName} • {studentIdNumber}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                aria-label="Close share modal"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Profile Summary Preview */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 truncate">{displayName}</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      isVerified
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {isVerified ? <CheckCircle2 className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
                    {isVerified ? 'Verified Scholar' : 'Unverified'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="p-2 rounded-xl bg-white border border-slate-200/70">
                    <span className="block font-black text-slate-900 text-sm">{enrollments.length}</span>
                    <span className="text-[10px] text-slate-500">Courses</span>
                  </div>
                  <div className="p-2 rounded-xl bg-white border border-slate-200/70">
                    <span className="block font-black text-slate-900 text-sm">{certificates.length}</span>
                    <span className="text-[10px] text-slate-500">Certificates</span>
                  </div>
                  <div className="p-2 rounded-xl bg-white border border-slate-200/70">
                    <span className="block font-black text-slate-900 text-sm">{studyHours}h</span>
                    <span className="text-[10px] text-slate-500">Study Time</span>
                  </div>
                </div>
              </div>

              {/* Profile Link Copy Row */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block text-[11px]">Profile Link</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={profileShareUrl}
                    onFocus={(e) => e.target.select()}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[11px] outline-none min-w-0"
                  />
                  <button
                    type="button"
                    onClick={handleCopyProfileLink}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Share Channels */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleCopyProfileSummary}
                  className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <FileText className="w-3.5 h-3.5 text-slate-600" />}
                  <span>{copiedSummary ? 'Summary Copied!' : 'Copy Summary'}</span>
                </button>

                <a
                  href={`mailto:?subject=${encodeURIComponent(`${displayName} — Academic Profile`)}&body=${encodeURIComponent(profileShareSummary)}`}
                  className="px-3 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </a>

                <a
                  href={`https://wa.me/?text=${encodeURIComponent(profileShareSummary)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>

                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="px-3 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>More Options</span>
                  </button>
                ) : (
                  <a
                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(profileShareUrl)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>LinkedIn</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
