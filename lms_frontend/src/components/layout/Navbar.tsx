import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { 
  Search, 
  Bell, 
  User as UserIcon, 
  BookOpen, 
  Video, 
  Award, 
  LayoutDashboard, 
  PlusCircle, 
  ShieldCheck, 
  LogOut, 
  Menu,
  X,
  Users,
  Settings,
  Home,
  CheckCheck,
  Trash2,
  MessageSquare,
  AlertTriangle,
  Info,
  FileCheck2,
  Megaphone,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { UserNotification } from '../../types';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

export interface NavbarProps {
  fluid?: boolean;
  disableRemoteData?: boolean;
  onMobileMenuToggle?: () => void;
  isMobileMenuOpen?: boolean;
  onDesktopMenuToggle?: () => void;
  isDesktopMenuOpen?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  fluid = false,
  disableRemoteData = false,
  onMobileMenuToggle,
  isMobileMenuOpen = false,
  onDesktopMenuToggle,
  isDesktopMenuOpen = true,
}) => {
  const { user, role, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const closeLogoutModal = useCallback(() => {
    setLogoutModalOpen(false);
  }, []);
  const logoutModalRef = useFocusTrap<HTMLDivElement>(logoutModalOpen);
  useEscapeKey(logoutModalOpen, closeLogoutModal);

  const handleConfirmLogout = () => {
    setLogoutModalOpen(false);
    setDropdownOpen(false);
    setNotificationsOpen(false);
    logout();
    navigate('/login');
  };

  const isAdminHeader = role === 'admin' || location.pathname.startsWith('/admin');

  const loadNotifications = useCallback(async (showSpinner = false) => {
    if (disableRemoteData || !isAuthenticated || isAdminHeader) return;
    if (showSpinner) setNotifLoading(true);
    try {
      const [list, count] = await Promise.all([
        api.getMyNotifications(),
        api.getUnreadNotificationCount(),
      ]);
      setNotifications(list);
      setUnreadCount(count);
      setNowMs(Date.now());
    } finally {
      if (showSpinner) setNotifLoading(false);
    }
  }, [disableRemoteData, isAuthenticated, isAdminHeader]);

  useEffect(() => {
    if (disableRemoteData || !isAuthenticated || isAdminHeader) return;
    const initTimer = window.setTimeout(() => {
      loadNotifications(false);
    }, 0);
    const intervalId = window.setInterval(() => {
      loadNotifications(false);
    }, 30000);
    const handleRefresh = () => {
      loadNotifications(false);
    };
    window.addEventListener('notifications:updated', handleRefresh);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(intervalId);
      window.removeEventListener('notifications:updated', handleRefresh);
    };
  }, [disableRemoteData, isAuthenticated, isAdminHeader, loadNotifications]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false);
        setDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const formatNotificationTime = (isoDate: string) => {
    const ts = new Date(isoDate).getTime();
    if (Number.isNaN(ts)) return '';
    const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
    return new Date(isoDate).toLocaleDateString();
  };

  const getNotificationTarget = (item: UserNotification): string | null => {
    const ntype = (item.notification_type || '').toLowerCase();
    const refType = (item.reference_type || '').toLowerCase();
    if (role === 'student') {
      if (ntype === 'assignment' || refType === 'assignment') return '/student/assignments';
      if (ntype === 'live_class' || ntype === 'webinar' || refType === 'live_class') return '/student/live-classes';
      if (ntype === 'community' || refType === 'community_post') return '/student/community';
      if (ntype === 'verification' || ntype === 'security' || refType === 'verification' || refType === 'session') {
        return `/student/settings?tab=${ntype === 'security' ? 'security' : 'verification'}`;
      }
      if (ntype === 'enrollment' || ntype === 'marketing') {
        return item.reference_id ? `/student/course/${item.reference_id}` : '/student/my-courses';
      }
      return '/student/dashboard';
    }
    return '/staff/dashboard';
  };

  const handleNotificationClick = async (item: UserNotification) => {
    if (!item.is_read) {
      setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
      await api.markNotificationRead(item.id);
    }
    setNotificationsOpen(false);
    const target = getNotificationTarget(item);
    if (target) navigate(target);
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    await api.markAllNotificationsRead();
  };

  const handleClearRead = async () => {
    setNotifications((prev) => prev.filter((n) => !n.is_read));
    await api.clearReadNotifications();
  };

  const handleDeleteNotificationItem = async (e: React.MouseEvent, item: UserNotification) => {
    e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== item.id));
    if (!item.is_read) {
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    await api.deleteNotification(item.id);
  };

  const renderNotificationIcon = (notificationType: string) => {
    const t = (notificationType || '').toLowerCase();
    if (t === 'live_class' || t === 'webinar') {
      return (
        <span className="w-8 h-8 rounded-xl bg-blue-50 text-[#0C63E4] flex items-center justify-center shrink-0">
          <Video className="w-4 h-4" />
        </span>
      );
    }
    if (t === 'assignment' || t === 'grading') {
      return (
        <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
          <FileCheck2 className="w-4 h-4" />
        </span>
      );
    }
    if (t === 'community' || t === 'reply' || t === 'mention') {
      return (
        <span className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
          <MessageSquare className="w-4 h-4" />
        </span>
      );
    }
    if (t === 'security' || t === 'warning' || t === 'alert') {
      return (
        <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-4 h-4" />
        </span>
      );
    }
    if (t === 'verification') {
      return (
        <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-4 h-4" />
        </span>
      );
    }
    if (t === 'marketing' || t === 'course_launch') {
      return (
        <span className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
          <Megaphone className="w-4 h-4" />
        </span>
      );
    }
    if (t === 'enrollment') {
      return (
        <span className="w-8 h-8 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
          <BookOpen className="w-4 h-4" aria-hidden="true" />
        </span>
      );
    }
    return (
      <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
        <Info className="w-4 h-4" />
      </span>
    );
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    if (role === 'admin') {
      navigate(`/admin/courses?tab=courses&search=${encodeURIComponent(trimmed)}`);
    } else if (role === 'student') {
      navigate(`/student/course-requests?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate(`/courses?search=${encodeURIComponent(trimmed)}`);
    }
  };

  return (
    <>
    <header
      className={
        fluid
          ? isAdminHeader
            ? 'sticky top-0 z-30 w-full overflow-x-clip border-b border-emerald-200/70 bg-gradient-to-r from-[#f3fbf5] via-[#eefaf2] to-[#dcf5e4] shadow-[0_4px_20px_-8px_rgba(4,80,35,0.12)]'
            : 'sticky top-0 z-30 w-full border-b border-emerald-100/70 bg-white/95 backdrop-blur-md shadow-[0_4px_20px_-8px_rgba(4,80,35,0.08)]'
          : 'sticky top-0 z-40 w-full pt-2.5 px-3 sm:px-5 pointer-events-none'
      }
    >
      {fluid && isAdminHeader && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 72"
          className="pointer-events-none absolute inset-0 h-full w-full"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="adminHdrWave1" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#86efac" stopOpacity="0.0" />
              <stop offset="45%" stopColor="#4ade80" stopOpacity="0.22" />
              <stop offset="80%" stopColor="#16a34a" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#86efac" stopOpacity="0.16" />
            </linearGradient>
            <linearGradient id="adminHdrWave2" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#22c55e" stopOpacity="0.0" />
              <stop offset="55%" stopColor="#16a34a" stopOpacity="0.34" />
              <stop offset="85%" stopColor="#22c55e" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#bbf7d0" stopOpacity="0.0" />
            </linearGradient>
          </defs>
          <path d="M 380 72 C 520 55, 650 18, 860 0 L 1060 0 C 890 22, 760 58, 610 72 Z" fill="url(#adminHdrWave1)" />
          <path d="M 540 72 C 660 40, 790 8, 990 0 L 1140 0 C 990 22, 850 56, 720 72 Z" fill="url(#adminHdrWave2)" />
          <path d="M 760 72 C 880 34, 1020 12, 1200 0 L 1200 72 Z" fill="#4ade80" fillOpacity="0.14" />
          <path d="M 650 72 C 740 48, 860 22, 1010 0" fill="none" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1.5" />
        </svg>
      )}
      {fluid && !isAdminHeader && (
        <svg
          aria-hidden="true"
          viewBox="0 0 110 72"
          className="pointer-events-none hidden md:block absolute left-0 top-0 bottom-0 h-full w-[92px]"
          preserveAspectRatio="none"
        >
          <path d="M 0 0 L 105 0 Q 45 25, 0 72 Z" fill="#16a34a" fillOpacity="0.16" />
          <path d="M 0 0 L 70 0 Q 25 22, 0 60 Z" fill="#058c3a" fillOpacity="0.78" />
          <path d="M 0 0 L 34 0 Q 14 14, 0 36 Z" fill="#035428" fillOpacity="0.85" />
        </svg>
      )}
      <div
        className={
          fluid
            ? isAdminHeader
              ? 'relative w-full px-3 sm:px-5 lg:px-6'
              : `relative w-full px-3 sm:px-5 lg:px-6 ${isDesktopMenuOpen ? 'md:pl-16' : 'md:pl-20'}`
            : 'relative pointer-events-auto w-full lg:w-[96%] max-w-[1600px] mx-auto bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/80 shadow-[0_8px_28px_-6px_rgba(15,45,105,0.12)] px-3.5 sm:px-5 lg:px-6'
        }
      >
        <div className="relative flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-3 xl:gap-4 min-w-0">
          
          {/* Left area: sidebar open/close toggle (desktop workspace) + mobile logo + admin search */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
            {fluid && onDesktopMenuToggle && (
              <button
                type="button"
                onClick={onDesktopMenuToggle}
                aria-label={isDesktopMenuOpen ? 'Close sidebar' : 'Open sidebar'}
                aria-expanded={isDesktopMenuOpen}
                title={isDesktopMenuOpen ? 'Close sidebar' : 'Open sidebar'}
                className={
                  isAdminHeader
                    ? 'hidden md:inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#0d6e2e] hover:bg-[#0a5824] text-white shadow-sm shadow-emerald-950/20 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#057a34] focus-visible:ring-offset-2'
                    : 'hidden md:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-100 bg-white text-[#065f29] hover:bg-[#eefaf2] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#057a34]'
                }
              >
                {isDesktopMenuOpen ? <X className="w-4 h-4 stroke-[2.5]" aria-hidden="true" /> : <Menu className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />}
              </button>
            )}
            <Link
              to="/"
              className={`flex items-center group py-1 shrink-0 ${
                fluid
                  ? isDesktopMenuOpen
                    ? 'md:hidden'
                    : 'md:absolute md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2'
                  : ''
              }`}
            >
              <img 
                src="/logo_of_MKE.webp" 
                alt="Money Krishna Education" 
                width={750}
                height={126}
                className="h-6 sm:h-7 2xl:h-8 w-auto max-w-[145px] sm:max-w-[175px] 2xl:max-w-[195px] object-contain transition-all duration-200 group-hover:opacity-95" 
              />
            </Link>

            {/* {fluid && isAdminHeader && (
              <form onSubmit={handleSearch} className="hidden sm:block relative w-full max-w-[260px] lg:max-w-[320px]" role="search">
                <label htmlFor="admin-navbar-search" className="sr-only">
                  Search admin courses
                </label>
                <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="admin-navbar-search"
                  type="search"
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-10 w-full rounded-full border border-emerald-200/80 bg-white pl-10 pr-4 text-xs font-medium text-slate-800 shadow-[0_2px_10px_-4px_rgba(4,80,35,0.14)] outline-none transition placeholder:text-slate-400 focus:border-[#0d6e2e] focus:ring-2 focus:ring-[#16a34a]/20"
                />
              </form>
            )} */}
          </div>

          {/* Authenticated workspace navigation is provided by the role sidebar. */}
          {!isAuthenticated && <nav aria-label="Primary navigation" className="hidden lg:flex items-center justify-center gap-2.5 lg:gap-3 2xl:gap-5 h-full shrink-0">
            <Link 
              to="/" 
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className={`relative h-full inline-flex items-center gap-1.5 px-1.5 text-[13px] 2xl:text-sm font-medium transition-colors whitespace-nowrap ${
                location.pathname === '/' 
                  ? 'text-[#0C63E4] font-semibold after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-[#0C63E4]' 
                  : 'text-slate-700 hover:text-[#0C63E4]'
              }`}
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>Home</span>
            </Link>
            {isAuthenticated ? (
              <>
                <Link to="/courses" className={`relative h-full inline-flex items-center px-1.5 text-[13px] 2xl:text-sm font-medium transition-colors whitespace-nowrap ${location.pathname.startsWith('/courses') ? 'text-[#0C63E4] font-semibold after:content-[\"\"] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-[#0C63E4]' : 'text-slate-700 hover:text-[#0C63E4]'}`}>
                  Courses
                </Link>
                <Link to="/live-classes" className={`relative h-full inline-flex items-center px-1.5 text-[13px] 2xl:text-sm font-medium transition-colors whitespace-nowrap ${location.pathname === '/live-classes' ? 'text-[#0C63E4] font-semibold after:content-[\"\"] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-[#0C63E4]' : 'text-slate-700 hover:text-[#0C63E4]'}`}>
                  Live Sessions
                </Link>
                <Link to="/reviews" className={`relative h-full inline-flex items-center px-1.5 text-[13px] 2xl:text-sm font-medium transition-colors whitespace-nowrap ${location.pathname === '/reviews' ? 'text-[#0C63E4] font-semibold after:content-[\"\"] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-[#0C63E4]' : 'text-slate-700 hover:text-[#0C63E4]'}`}>
                  Community Reviews
                </Link>
              </>
            ) : (
              <>
                <Link to="/#platform" className="relative h-full inline-flex items-center px-1.5 text-[13px] 2xl:text-sm font-medium text-slate-700 transition-colors hover:text-[#0C63E4]">Platform</Link>
                <Link to="/#how-it-works" className="relative h-full inline-flex items-center px-1.5 text-[13px] 2xl:text-sm font-medium text-slate-700 transition-colors hover:text-[#0C63E4]">How it works</Link>
                <Link to="/#audiences" className="relative h-full inline-flex items-center px-1.5 text-[13px] 2xl:text-sm font-medium text-slate-700 transition-colors hover:text-[#0C63E4]">For teams</Link>
                <Link to="/#faq" className="relative h-full inline-flex items-center px-1.5 text-[13px] 2xl:text-sm font-medium text-slate-700 transition-colors hover:text-[#0C63E4]">FAQs</Link>
              </>
            )}
            {isAuthenticated && (
              <Link 
                to={role === 'admin' ? '/admin/dashboard' : (role === 'instructor' || role === 'staff') ? '/staff/dashboard' : '/student/dashboard'} 
                className={`relative h-full inline-flex items-center px-1.5 text-[13px] 2xl:text-sm font-medium transition-colors whitespace-nowrap ${
                  location.pathname.includes('dashboard') 
                    ? 'text-[#0C63E4] font-semibold after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-[#0C63E4]' 
                    : 'text-slate-700 hover:text-[#0C63E4]'
                }`}
              >
                My Workspace
              </Link>
            )}
          </nav>}

          {/* Right actions (Search + Auth/User) */}
          <div className="flex items-center gap-2 xl:gap-2.5 shrink-0">
            {/* Search bar */}
            {/* {isAuthenticated && <div className="hidden lg:block w-[160px] xl:w-[200px] 2xl:w-[260px]">
              <form onSubmit={handleSearch} className="w-full relative" role="search">
                <label htmlFor="navbar-search-input" className="sr-only">
                  {role === 'admin' ? 'Search admin courses' : 'Search courses, skills, and topics'}
                </label>
                <input
                  id="navbar-search-input"
                  type="search"
                  placeholder={role === 'admin' ? 'Search courses...' : 'Search courses, skills, and topics...'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50/90 border border-slate-200/90 rounded-full shadow-2xs focus:bg-white focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10 transition-all outline-none placeholder:text-slate-400"
                />
                <Search aria-hidden="true" className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
              </form>
            </div>} */}
            
            {/* Quick Action Button for Admin */}
            {role === 'admin' && (
              <Link
                to="/admin/courses?tab=courses&action=create"
                className="hidden lg:inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 bg-[#0d6e2e] hover:bg-[#0a5824] text-white text-xs font-semibold rounded-full shadow-sm shadow-emerald-950/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d6e2e] focus-visible:ring-offset-2"
              >
                <PlusCircle aria-hidden="true" className="w-4 h-4" />
                <span>Create Course</span>
              </Link>
            )}

            {/* Notification Bell & Inbox Dropdown (hidden on Admin panel header) */}
            {/* {isAuthenticated && !isAdminHeader && (
              <div className="static sm:relative" ref={notifRef}>
                <button
                  type="button"
                  aria-label="Notifications"
                  aria-expanded={notificationsOpen}
                  onClick={() => {
                    const next = !notificationsOpen;
                    setNotificationsOpen(next);
                    setDropdownOpen(false);
                    if (next) loadNotifications(notifications.length === 0);
                  }}
                  className="relative p-1.5 sm:p-2 text-slate-600 hover:text-[#0C63E4] hover:bg-blue-50/70 rounded-full transition-colors shrink-0 cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div
                    className={`absolute top-full mt-2 ${
                      fluid ? 'left-3 right-3' : 'left-0 right-0'
                    } sm:left-auto sm:right-0 sm:w-96 rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden z-50 lms-slide-in`}
                  >
                    <div className="px-3.5 sm:px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-extrabold text-slate-900">Notifications</span>
                        {unreadCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold shrink-0">
                            {unreadCount} new
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            <span>Mark all read</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="max-h-[60vh] sm:max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifLoading ? (
                        <div className="p-6 text-center text-xs text-slate-400">
                          Loading notifications...
                        </div>
                      ) : notifications.length === 0 ? (
                        <div className="p-6 text-center space-y-1.5">
                          <Bell className="w-7 h-7 text-slate-300 mx-auto" />
                          <p className="text-xs font-bold text-slate-700">No notifications yet</p>
                          <p className="text-[11px] text-slate-400 leading-relaxed">
                            Alerts for live classes, graded assignments, community replies, and security activity appear here.
                          </p>
                        </div>
                      ) : (
                        notifications.slice(0, 20).map((item) => (
                          <div
                            key={item.id}
                            onClick={() => handleNotificationClick(item)}
                            className={`px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer group ${
                              item.is_read ? 'bg-white hover:bg-slate-50' : 'bg-emerald-50/40 hover:bg-emerald-50/70'
                            }`}
                          >
                            {renderNotificationIcon(item.notification_type)}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <p className={`text-xs leading-snug ${item.is_read ? 'font-semibold text-slate-800' : 'font-bold text-slate-900'}`}>
                                  {item.title}
                                </p>
                                {!item.is_read && (
                                  <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0 mt-1" />
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">
                                {item.message}
                              </p>
                              <div className="flex items-center justify-between mt-1.5">
                                <span className="text-[10px] font-medium text-slate-400">
                                  {formatNotificationTime(item.created_at)}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteNotificationItem(e, item)}
                                  aria-label="Dismiss notification"
                                  className="sm:opacity-0 sm:group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 rounded transition-all cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between gap-2">
                      {notifications.some((n) => n.is_read) ? (
                        <button
                          type="button"
                          onClick={handleClearRead}
                          className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          Clear read
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400">Real-time alerts</span>
                      )}
                      {role === 'student' ? (
                        <Link
                          to="/student/settings?tab=notifications"
                          onClick={() => setNotificationsOpen(false)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0C63E4] hover:underline"
                        >
                          <Settings className="w-3 h-3" />
                          <span>Alert Preferences</span>
                        </Link>
                      ) : (
                        <Link
                          to="/staff/profile"
                          onClick={() => setNotificationsOpen(false)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0C63E4] hover:underline"
                        >
                          <Settings className="w-3 h-3" />
                          <span>Profile Settings</span>
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )} */}

            {/* User Profile Dropdown or Auth Buttons */}
            {isAuthenticated ? (
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                {fluid && <span className={`hidden sm:block h-7 w-px ${isAdminHeader ? 'bg-emerald-300/60' : 'bg-slate-200'}`} aria-hidden="true" />}
                <div className="relative" ref={dropdownRef}>
                  <button
                    type="button"
                    aria-label="Open user menu"
                    aria-expanded={dropdownOpen}
                    aria-haspopup="true"
                    onClick={() => {
                      setDropdownOpen(!dropdownOpen);
                      setNotificationsOpen(false);
                    }}
                    className={`flex items-center gap-2 p-0.5 sm:p-1 sm:pl-2.5 text-sm rounded-full transition-all shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d6e2e] focus-visible:ring-offset-1 ${
                      isAdminHeader
                        ? dropdownOpen
                          ? 'bg-white/90 shadow-sm ring-1 ring-emerald-200/80'
                          : 'hover:bg-white/75'
                        : 'hover:bg-[#eefaf2]'
                    }`}
                  >
                    <span className="hidden xl:flex items-center gap-1 text-xs font-bold text-[#0b2e19] max-w-[150px] 2xl:max-w-[190px]">
                      <span className="truncate">{user?.first_name || user?.username} {user?.last_name || ''}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 text-[#244c33] transition-transform duration-150 ${dropdownOpen ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </span>
                    {user?.profile_image ? (
                      <img
                        src={user.profile_image}
                        alt={user.first_name || user.username}
                        className="w-9 h-9 rounded-full object-cover ring-2 ring-white shadow-sm"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className={`w-9 h-9 rounded-full text-white flex items-center justify-center font-bold text-xs shadow-sm ${
                        isAdminHeader
                          ? 'bg-[#0d6e2e] ring-2 ring-white/90'
                          : 'bg-gradient-to-br from-[#067a31] to-[#044d1f] ring-2 ring-emerald-100'
                      }`}>
                        {(user?.first_name?.[0] || user?.username?.[0] || 'U').toUpperCase()}
                      </div>
                    )}
                  </button>

                {dropdownOpen && (
                  <div
                    role="menu"
                    className={`absolute right-0 mt-2.5 overflow-hidden rounded-2xl border bg-white z-50 lms-slide-in ${
                      isAdminHeader
                        ? 'w-72 border-emerald-200/80 shadow-[0_22px_50px_-14px_rgba(4,57,28,0.28)] ring-1 ring-emerald-950/5'
                        : 'w-64 border-slate-200 shadow-xl py-2'
                    }`}
                  >
                    {isAdminHeader ? (
                      <>
                        {/* Admin Profile Banner */}
                        <div className="relative overflow-hidden bg-gradient-to-br from-[#04391c] via-[#065227] to-[#0d6e2e] px-4 py-4 text-white">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 280 76"
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 w-full"
                            preserveAspectRatio="none"
                          >
                            <path d="M 0 54 C 70 18, 170 70, 280 28 L 280 76 L 0 76 Z" fill="#22c55e" fillOpacity="0.18" />
                            <path d="M 0 64 C 95 36, 195 76, 280 48 L 280 76 L 0 76 Z" fill="#4ade80" fillOpacity="0.14" />
                          </svg>
                          <div className="relative flex items-center gap-3">
                            <div className="relative shrink-0">
                              {user?.profile_image ? (
                                <img
                                  src={user.profile_image}
                                  alt={user.first_name || user.username}
                                  className="h-11 w-11 rounded-full object-cover ring-2 ring-white/90 shadow-md"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                />
                              ) : (
                                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-sm font-black text-white ring-2 ring-emerald-200/70 backdrop-blur-xs shadow-md">
                                  {(user?.first_name?.[0] || user?.username?.[0] || 'U').toUpperCase()}
                                </div>
                              )}
                              <span
                                aria-hidden="true"
                                className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-lime-400 ring-2 ring-[#054421]"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-extrabold leading-tight text-white">
                                {user?.first_name || user?.username} {user?.last_name || ''}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-emerald-100/80">
                                {user?.email}
                              </p>
                              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#facc15]/15 px-2.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-[#fde047] ring-1 ring-[#facc15]/35">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#facc15]" aria-hidden="true" />
                                {role}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Admin Quick Links */}
                        <div className="p-2 space-y-0.5">
                          {[
                            { to: '/admin/dashboard', label: 'Admin Dashboard', desc: 'Overview & live metrics', icon: LayoutDashboard },
                            { to: '/admin/users', label: 'User Management', desc: 'Accounts & role access', icon: Users },
                            { to: '/admin/governance?tab=reports', label: 'Reports & Analytics', desc: 'Performance & governance', icon: ShieldCheck },
                          ].map(({ to, label, desc, icon: Icon }) => (
                            <Link
                              key={to}
                              to={to}
                              role="menuitem"
                              onClick={() => setDropdownOpen(false)}
                              className="group flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-emerald-50/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d6e2e]"
                            >
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#0d6e2e] ring-1 ring-emerald-200/70 transition-colors group-hover:bg-[#0d6e2e] group-hover:text-white group-hover:ring-[#0d6e2e]">
                                <Icon className="h-4 w-4" aria-hidden="true" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-xs font-bold text-slate-900 group-hover:text-[#064e27]">
                                  {label}
                                </span>
                                <span className="block truncate text-[10.5px] text-slate-500">
                                  {desc}
                                </span>
                              </span>
                              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0d6e2e]" aria-hidden="true" />
                            </Link>
                          ))}
                        </div>

                        {/* Admin Sign Out Footer */}
                        <div className="border-t border-slate-100 bg-slate-50/80 p-2">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setDropdownOpen(false);
                              setNotificationsOpen(false);
                              setLogoutModalOpen(true);
                            }}
                            className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 cursor-pointer"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 ring-1 ring-rose-200/70 transition-colors group-hover:bg-rose-600 group-hover:text-white group-hover:ring-rose-600">
                              <LogOut className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-xs font-bold text-rose-600">Sign Out</span>
                              <span className="block text-[10.5px] text-slate-500">End your current session</span>
                            </span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3">
                          {user?.profile_image ? (
                            <img
                              src={user.profile_image}
                              alt={user.first_name || user.username}
                              className="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-100 shrink-0"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-teal-700 text-white flex items-center justify-center font-bold text-sm shrink-0">
                              {(user?.first_name?.[0] || user?.username?.[0] || 'U').toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {user?.first_name || user?.username} {user?.last_name || ''}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                            <span className="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase">
                              {role}
                            </span>
                          </div>
                        </div>

                        <div className="py-1">
                          {(role === 'instructor' || role === 'staff') ? (
                            <>
                              <Link
                                to="/staff/dashboard"
                                onClick={() => setDropdownOpen(false)}
                                className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <LayoutDashboard className="w-4 h-4 text-slate-400" />
                                <span>Staff Dashboard</span>
                              </Link>
                              <Link
                                to="/staff/my-courses"
                                onClick={() => setDropdownOpen(false)}
                                className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <BookOpen className="w-4 h-4 text-slate-400" />
                                <span>Course Management</span>
                              </Link>
                              <Link
                                to="/staff/students"
                                onClick={() => setDropdownOpen(false)}
                                className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <Users className="w-4 h-4 text-slate-400" />
                                <span>Student Directory</span>
                              </Link>
                            </>
                          ) : (
                            <>
                              <Link
                                to="/student/dashboard"
                                onClick={() => setDropdownOpen(false)}
                                className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <LayoutDashboard className="w-4 h-4 text-slate-400" />
                                <span>Student Dashboard</span>
                              </Link>
                              <Link
                                to="/student/profile"
                                onClick={() => setDropdownOpen(false)}
                                className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <UserIcon className="w-4 h-4 text-slate-400" />
                                <span>My Profile</span>
                              </Link>
                              <Link
                                to="/student/my-courses"
                                onClick={() => setDropdownOpen(false)}
                                className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <BookOpen className="w-4 h-4 text-slate-400" />
                                <span>My Enrolled Courses</span>
                              </Link>
                              <Link
                                to="/student/certificates"
                                onClick={() => setDropdownOpen(false)}
                                className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <Award className="w-4 h-4 text-slate-400" />
                                <span>My Certificates</span>
                              </Link>
                              <Link
                                to="/student/live-classes"
                                onClick={() => setDropdownOpen(false)}
                                className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <Video className="w-4 h-4 text-slate-400" />
                                <span>Live Classes</span>
                              </Link>
                              <Link
                                to="/student/settings"
                                onClick={() => setDropdownOpen(false)}
                                className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                              >
                                <Settings className="w-4 h-4 text-slate-400" />
                                <span>Account Settings</span>
                              </Link>
                            </>
                          )}
                        </div>

                        <div className="pt-1 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => {
                              setDropdownOpen(false);
                              logout();
                              navigate('/login');
                            }}
                            className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <LogOut className="w-4 h-4" />
                            <span>Sign Out</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-semibold text-white bg-gradient-to-r from-[#0C63E4] to-[#084BB5] hover:from-[#0A56C8] hover:to-[#063E98] rounded-full shadow-md shadow-blue-500/25 transition-all"
                >
                  <span className="w-4.5 h-4.5 rounded-full bg-white text-[#0C63E4] flex items-center justify-center shrink-0">
                    <UserIcon className="w-3 h-3" />
                  </span>
                  <span>Sign In</span>
                </Link>
              </div>
            )}

            {/* Quick Logout Button */}
            {isAuthenticated && (
              <button
                type="button"
                aria-label="Sign out"
                title="Sign out"
                onClick={() => {
                  setDropdownOpen(false);
                  setNotificationsOpen(false);
                  setLogoutModalOpen(true);
                }}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 shrink-0 cursor-pointer ${
                  isAdminHeader
                    ? 'text-[#0b3d1e] hover:bg-white/70 hover:text-rose-600'
                    : 'text-slate-600 hover:text-rose-600 hover:bg-rose-50'
                }`}
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            {/* Mobile menu trigger */}
            {(!isAuthenticated || Boolean(onMobileMenuToggle)) && <button
              type="button"
              onClick={() => (onMobileMenuToggle ? onMobileMenuToggle() : setMobileMenuOpen(!mobileMenuOpen))}
              aria-label="Toggle navigation menu"
              aria-expanded={onMobileMenuToggle ? isMobileMenuOpen : mobileMenuOpen}
              className={`${
                onMobileMenuToggle ? 'md:hidden' : 'lg:hidden'
              } p-1.5 sm:p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer`}
            >
              {(onMobileMenuToggle ? isMobileMenuOpen : mobileMenuOpen) ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>}
          </div>
        </div>

        {/* Mobile dropdown (for public / non-sidebar pages) */}
        {!onMobileMenuToggle && !isAuthenticated && mobileMenuOpen && (
          <div className="lg:hidden py-4 border-t border-slate-200 space-y-2 lms-slide-in">
            {isAuthenticated && <form onSubmit={handleSearch} className="pb-2 relative" role="search">
              <label htmlFor="navbar-mobile-search-input" className="sr-only">
                Search courses, skills, and topics
              </label>
              <input
                id="navbar-mobile-search-input"
                type="search"
                placeholder="Search courses, skills, and topics..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-full focus:bg-white focus:border-[#0C63E4] outline-none"
              />
              <Search aria-hidden="true" className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </form>}
            <Link
              to="/"
              onClick={() => {
                setMobileMenuOpen(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg ${
                location.pathname === '/' ? 'text-[#0C63E4] bg-blue-50 font-semibold' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>Home</span>
            </Link>
            {isAuthenticated ? (
              <>
                <Link to="/courses" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Courses</Link>
                <Link to="/live-classes" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Live Sessions</Link>
                <Link to="/reviews" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Community Reviews</Link>
              </>
            ) : (
              <>
                <Link to="/#platform" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Platform</Link>
                <Link to="/#how-it-works" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">How it works</Link>
                <Link to="/#audiences" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">For teams</Link>
                <Link to="/#faq" onClick={() => setMobileMenuOpen(false)} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">FAQs</Link>
              </>
            )}
            {isAuthenticated ? (
              <Link
                to={role === 'admin' ? '/admin/dashboard' : (role === 'instructor' || role === 'staff') ? '/staff/dashboard' : '/student/dashboard'}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-bold text-[#0C63E4] bg-blue-50 hover:bg-blue-100/70 rounded-lg"
              >
                {role === 'admin' ? '🛡️ Admin Console' : (role === 'instructor' || role === 'staff') ? '💼 Staff Operations' : '🎓 Student Workspace'}
              </Link>
            ) : (
              <div className="pt-2 border-t border-slate-100 flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 py-2.5 text-center text-xs font-semibold text-white bg-gradient-to-r from-[#0C63E4] to-[#084BB5] rounded-full shadow-sm"
                >
                  Sign In
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </header>

    {logoutModalOpen && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm lms-fade-in"
        onClick={closeLogoutModal}
      >
        <div
          ref={logoutModalRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-modal-title"
          aria-describedby="logout-modal-desc"
          className="relative w-full max-w-[380px] overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_60px_-15px_rgba(15,23,42,0.45)] focus:outline-none lms-slide-in"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top Accent Header */}
          <div className="relative bg-gradient-to-b from-rose-50/90 via-rose-50/35 to-white px-6 pb-5 pt-7 text-center">
            <div aria-hidden="true" className="pointer-events-none absolute -top-12 left-1/2 h-32 w-56 -translate-x-1/2 rounded-full bg-rose-200/45 blur-2xl" />

            <button
              type="button"
              onClick={closeLogoutModal}
              aria-label="Close modal"
              className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-400 ring-1 ring-slate-200/80 transition hover:bg-white hover:text-slate-700 hover:ring-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="relative mx-auto mb-4 flex h-14 w-14 items-center justify-center">
              <span aria-hidden="true" className="absolute inset-0 rounded-2xl bg-rose-200/60 blur-md" />
              <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/30 ring-4 ring-white">
                <LogOut className="h-6 w-6 translate-x-0.5" aria-hidden="true" />
              </span>
            </div>

            <h2 id="logout-modal-title" className="relative text-xl font-black tracking-tight text-slate-950">
              Sign out of your account?
            </h2>
            <p id="logout-modal-desc" className="relative mt-1.5 text-xs leading-relaxed text-slate-500">
              You will be signed out of this session and will need to sign in again to access your workspace.
            </p>

            {/* Current Account Chip */}
            {user && (
              <div className="relative mt-4 inline-flex max-w-full items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white px-3 py-2 text-left shadow-2xs">
                {user.profile_image ? (
                  <img
                    src={user.profile_image}
                    alt={user.first_name || user.username}
                    className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white ${
                      isAdminHeader ? 'bg-[#0d6e2e]' : 'bg-teal-700'
                    }`}
                  >
                    {(user.first_name?.[0] || user.username?.[0] || 'U').toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 pr-1">
                  <p className="truncate text-xs font-bold leading-tight text-slate-900">
                    {user.first_name || user.username} {user.last_name || ''}
                  </p>
                  <p className="truncate text-[11px] leading-tight text-slate-500">
                    {user.email}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Action Footer */}
          <div className="flex items-center gap-3 border-t border-slate-100 bg-slate-50/80 px-6 py-4">
            <button
              type="button"
              onClick={closeLogoutModal}
              className="flex-1 min-h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmLogout}
              className="flex-1 min-h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 px-4 text-xs font-bold text-white shadow-md shadow-rose-600/25 transition hover:from-rose-700 hover:to-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
};
