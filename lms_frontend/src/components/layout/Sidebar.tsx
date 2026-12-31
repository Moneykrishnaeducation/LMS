import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  LayoutDashboard, BookOpen, Video, Award, PlusCircle, CheckSquare, Users, UserCheck,
  Settings, Compass, HelpCircle, MessageSquare, User as UserIcon, Layers,
  Star, BarChart3, FolderTree, ShieldCheck, X, GraduationCap, ClipboardList,
  TrendingUp, Key, ChevronRight, UserPlus
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

export interface SidebarProps {
  desktopOpen?: boolean;
  mobileOpen?: boolean;
  onClose?: () => void;
  onDesktopClose?: () => void;
}

type NavigationLink = {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

export const Sidebar: React.FC<SidebarProps> = ({
  desktopOpen = true,
  mobileOpen = false,
  onClose,
  onDesktopClose,
}) => {
  const { role, isSuperuser } = useAuth();
  const mobileDrawerRef = useFocusTrap<HTMLElement>(mobileOpen);
  useEscapeKey(mobileOpen, () => onClose?.());

  const getLinks = (): NavigationLink[] => {
    switch (role) {
      case 'instructor':
      case 'staff':
        return [
          { to: '/staff/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/staff/my-courses', label: 'My Courses', icon: BookOpen },
          { to: '/staff/lessons', label: 'Lessons', icon: Layers },
          { to: '/staff/students', label: 'Students', icon: Users },
          { to: '/staff/signup-requests', label: 'Signup Requests', icon: UserPlus },
          { to: '/staff/enrollments', label: 'Enrollments', icon: UserCheck },
          { to: '/staff/assignments', label: 'Assignments', icon: CheckSquare },
          { to: '/staff/quiz-management', label: 'Quiz Management', icon: HelpCircle },
          { to: '/staff/live-classes', label: 'Live Classes', icon: Video },
          { to: '/staff/community', label: 'Community', icon: MessageSquare },
          { to: '/staff/lesson-qa', label: 'Lesson Q&A', icon: MessageSquare },
          { to: '/staff/reviews', label: 'Reviews', icon: Star },
          { to: '/staff/reports', label: 'Reports', icon: BarChart3 },
          { to: '/staff/profile', label: 'Profile', icon: UserIcon },
          // { to: '/courses', label: 'Browse Course Catalog', icon: Compass },
        ];
      case 'admin':
        return [
          { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/admin/users', label: 'Users & Access', icon: Users },
          { to: '/admin/courses', label: 'Courses & Catalog', icon: BookOpen },
          { to: '/admin/assessments', label: 'Assessments', icon: CheckSquare },
          { to: '/admin/engagement', label: 'Live & Community', icon: Video },
          { to: '/admin/governance', label: 'Reports & Governance', icon: ShieldCheck },
        ];
      case 'student':
      default:
        return [
          { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/student/my-courses', label: 'My Courses', icon: BookOpen },
          { to: '/student/my-progress', label: 'My Progress', icon: TrendingUp },
          { to: '/student/rewards', label: 'Stars & Rewards', icon: Star },
          { to: '/student/assignments', label: 'Assignments', icon: CheckSquare },
          { to: '/student/quiz', label: 'Quizzes', icon: HelpCircle },
          { to: '/student/live-classes', label: 'Live Classes', icon: Video },
          { to: '/student/certificates', label: 'Certificates', icon: Award },
          { to: '/student/community', label: 'Community', icon: MessageSquare },
          { to: '/student/reviews', label: 'My Reviews', icon: Star },
          { to: '/student/reports', label: 'Learning Report', icon: BarChart3 },
          { to: '/student/profile', label: 'My Profile', icon: UserIcon },
          { to: '/student/settings', label: 'Settings', icon: Settings },
        ];
    }
  };

  const links = getLinks();
  const roleLabel =
    role === 'admin'
      ? (isSuperuser ? 'Superuser' : 'Administrator')
      : role === 'student'
        ? 'Student'
        : role === 'instructor'
          ? 'Instructor'
          : 'Staff';

  const isAdmin = role === 'admin';

  const renderNavigation = (mobile = false) => (
    <div className={isAdmin ? 'relative flex h-full flex-col overflow-hidden bg-gradient-to-b from-[#04391c] via-[#054421] to-[#022612] text-white' : 'flex h-full flex-col'}>
      {isAdmin && (
        <svg
          aria-hidden="true"
          viewBox="0 0 260 110"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full"
          preserveAspectRatio="none"
        >
          <path d="M 0 58 C 55 18, 115 88, 185 45 C 218 25, 240 16, 260 22 L 260 110 L 0 110 Z" fill="#0f7a38" fillOpacity="0.65" />
          <path d="M 0 74 C 60 32, 130 96, 200 56 C 228 40, 248 34, 260 40 L 260 110 L 0 110 Z" fill="#16a34a" fillOpacity="0.58" />
          <path d="M 0 90 C 65 55, 135 104, 215 70 C 236 61, 250 56, 260 60 L 260 110 L 0 110 Z" fill="#22c55e" fillOpacity="0.55" />
          <path d="M 0 100 C 80 78, 155 108, 260 82 L 260 110 L 0 110 Z" fill="#064e27" fillOpacity="0.9" />
        </svg>
      )}

      <div className="relative z-10 flex items-center justify-between px-4 pt-4 pb-3 shrink-0">
        <Link
          to={role === 'admin' ? '/admin/dashboard' : (role === 'instructor' || role === 'staff') ? '/staff/dashboard' : '/student/dashboard'}
          onClick={mobile ? onClose : undefined}
          className="flex items-center gap-2.5 group min-w-0"
        >
          <img
            src="/MKE.png"
            alt="Moneykrishna Education"
            className="h-9 w-9 shrink-0 object-contain drop-shadow-sm"
          />
          <div className="leading-[1.1] min-w-0">
            <span className={`block text-[15px] font-black tracking-tight ${isAdmin ? 'text-white' : 'text-[#064e27]'}`}>
              Moneykrishna
            </span>
            <span className={`block text-[14px] font-extrabold tracking-tight ${isAdmin ? 'text-[#facc15]' : 'text-[#0a7a34]'}`}>
              Education
            </span>
          </div>
        </Link>
        {(mobile || onDesktopClose) && (
          <button
            type="button"
            onClick={mobile ? onClose : onDesktopClose}
            aria-label={mobile ? 'Close navigation' : 'Collapse sidebar'}
            title={mobile ? 'Close navigation' : 'Collapse sidebar'}
            className={`rounded-lg p-1.5 transition shrink-0 cursor-pointer ${
              isAdmin
                ? 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
                : 'text-slate-500 hover:bg-[#eefaf2] hover:text-[#046c2f]'
            }`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className={`relative z-10 mx-4 ${isAdmin ? 'border-t border-white/15 pt-3 pb-2' : 'pt-3 pb-2'}`}>
        <p className={`px-1 text-[10px] font-bold uppercase tracking-[0.16em] ${isAdmin ? 'text-emerald-100/65' : 'text-slate-400'}`}>
          {isAdmin ? 'Administration' : 'Workspace menu'}
        </p>
      </div>

      <nav aria-label={`${roleLabel} navigation`} className="relative z-10 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-3 pb-4">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to.endsWith('/dashboard')}
            onClick={mobile ? onClose : undefined}
            className={({ isActive }) =>
              [
                'group relative flex min-h-10 items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] transition-all duration-150',
                isAdmin
                  ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#04391c]'
                  : 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#057a34] focus-visible:ring-offset-2',
                isActive
                  ? isAdmin
                    ? 'bg-gradient-to-r from-[#16a34a] via-[#1eb353] to-[#0e7c38] font-bold text-white shadow-[0_6px_18px_-4px_rgba(34,197,94,0.5)] ring-1 ring-emerald-300/45'
                    : 'bg-gradient-to-r from-[#006827] via-[#048135] to-[#13a548] font-bold text-white shadow-md shadow-emerald-900/20'
                  : isAdmin
                    ? 'font-semibold text-emerald-50/90 hover:bg-white/10 hover:text-white'
                    : 'font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-800',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  aria-hidden="true"
                  className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                    isActive
                      ? 'text-white'
                      : isAdmin
                        ? 'text-emerald-100/90 group-hover:text-white'
                        : 'text-[#315548] group-hover:text-[#057a34]'
                  }`}
                />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {isActive && <ChevronRight className="h-4 w-4 shrink-0 text-white" aria-hidden="true" />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {isAdmin ? (
        <div className="relative z-10 m-3 mb-4 overflow-hidden rounded-2xl border border-emerald-400/25 bg-[#074d26]/75 px-4 py-4 text-center shadow-inner backdrop-blur-xs">
          {/* Graduation cap on stacked books illustration */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 96"
            className="mx-auto h-20 w-24 drop-shadow-[0_6px_12px_rgba(0,0,0,0.28)]"
          >
            {/* Bottom book */}
            <polygon points="18,68 60,82 102,68 60,55" fill="#15803d" />
            <polygon points="18,68 60,82 60,90 18,76" fill="#0f5c2b" />
            <polygon points="60,82 102,68 102,76 60,90" fill="#e2f7ea" />
            {/* Middle book */}
            <polygon points="22,55 60,68 98,55 60,43" fill="#22c55e" />
            <polygon points="22,55 60,68 60,75 22,62" fill="#15803d" />
            <polygon points="60,68 98,55 98,62 60,75" fill="#f8fafc" />
            {/* Top book (gold edge) */}
            <polygon points="26,43 60,55 94,43 60,31" fill="#166534" />
            <polygon points="26,43 60,55 60,61 26,49" fill="#0b4622" />
            <polygon points="60,55 94,43 94,49 60,61" fill="#fef08a" />
            {/* Graduation cap base */}
            <path d="M 41 29 L 41 37 C 41 42, 79 42, 79 37 L 79 29 Z" fill="#0f172a" />
            {/* Graduation cap mortarboard */}
            <polygon points="60,12 99,24 60,36 21,24" fill="#1e293b" stroke="#0f172a" strokeWidth="1" />
            <polygon points="60,12 99,24 60,36 21,24" fill="url(#capSheen)" opacity="0.35" />
            {/* Gold button & tassel */}
            <circle cx="60" cy="24" r="2.6" fill="#facc15" />
            <path d="M 60 24 L 40 31 L 40 46" fill="none" stroke="#facc15" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <polygon points="36.5,46 43.5,46 44.5,53 35.5,53" fill="#eab308" />
            <defs>
              <linearGradient id="capSheen" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
          <p className="mt-2 text-xs font-extrabold tracking-wide text-[#facc15]">
            Learn <span className="mx-0.5 text-emerald-300">&bull;</span> Grow <span className="mx-0.5 text-emerald-300">&bull;</span> Achieve
          </p>
        </div>
      ) : (
        <div className="relative m-3 overflow-hidden rounded-2xl border border-[#cdebd6] bg-gradient-to-br from-[#effbf3] via-[#f4fcf6] to-[#e1f5e7] p-4 shadow-xs">
          {/* Decorative emerald wave ribbons */}
          <svg
            aria-hidden="true"
            viewBox="0 0 220 90"
            className="pointer-events-none absolute -bottom-1 right-0 h-20 w-44"
            preserveAspectRatio="none"
          >
            <path d="M 40 90 Q 110 42, 220 55 L 220 90 Z" fill="#16a34a" fillOpacity="0.16" />
            <path d="M 85 90 Q 150 52, 220 28 L 220 90 Z" fill="#047832" fillOpacity="0.65" />
            <path d="M 120 90 Q 175 68, 220 48 L 220 90 Z" fill="#065f29" fillOpacity="0.85" />
          </svg>
          <div className="relative z-10">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/80 text-[#066d2e] shadow-2xs ring-1 ring-[#ccead5]">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-2.5 text-xs font-extrabold text-[#0b2f1c]">
              Money Krishna Education
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#456352]">
              Your learning and management tools, organised in one workspace.
            </p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        aria-hidden={!desktopOpen}
        className={`fixed bottom-0 left-0 top-0 z-40 hidden w-64 shrink-0 flex-col transition-transform duration-200 md:flex ${
          isAdmin
            ? 'border-r border-[#085c2c] shadow-[4px_0_24px_-8px_rgba(2,38,18,0.4)]'
            : 'border-r border-emerald-100/80 bg-white shadow-[2px_0_18px_-8px_rgba(4,80,35,0.08)]'
        } ${
          desktopOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
        }`}
      >
        {renderNavigation()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="presentation">
          <button
            type="button"
            aria-label="Close navigation overlay"
            onClick={onClose}
            className="fixed inset-0 cursor-default bg-slate-950/45 backdrop-blur-[2px] lms-fade-in"
          />
          <aside
            ref={mobileDrawerRef}
            role="dialog"
            aria-modal="true"
            aria-label={`${roleLabel} navigation menu`}
            className={`relative z-10 flex h-full w-72 max-w-[88vw] flex-col shadow-2xl lms-fade-in ${
              isAdmin ? 'border-r border-[#085c2c]' : 'border-r border-slate-200 bg-white'
            }`}
          >
            {renderNavigation(true)}
          </aside>
        </div>
      )}
    </>
  );
};
