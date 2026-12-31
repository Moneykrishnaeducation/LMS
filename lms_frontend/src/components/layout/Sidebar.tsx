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
          { to: '/admin/lesson-qa', label: 'Student Q&A', icon: MessageSquare },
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

  const renderNavigation = (mobile = false) => (
    <>
      <div className="flex items-center justify-between px-4 pt-4 pb-2 shrink-0">
        <Link
          to={role === 'admin' ? '/admin/dashboard' : (role === 'instructor' || role === 'staff') ? '/staff/dashboard' : '/student/dashboard'}
          onClick={mobile ? onClose : undefined}
          className="flex items-center gap-2.5 group min-w-0"
        >
          <img
            src="/MKE.png"
            alt="Moneykrishna Education"
            className="h-9 w-9 shrink-0 object-contain"
          />
          <div className="leading-[1.08] min-w-0">
            <span className="block text-[15px] font-black tracking-tight text-[#064e27]">
              Moneykrishna
            </span>
            <span className="block text-[14px] font-bold tracking-tight text-[#0a7a34]">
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
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-[#eefaf2] hover:text-[#046c2f] shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="px-4 pb-2 pt-3">
        <p className="px-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
          {role === 'admin' ? 'Administration' : 'Workspace menu'}
        </p>
      </div>

      <nav aria-label={`${roleLabel} navigation`} className="flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 pb-4">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to.endsWith('/dashboard')}
            onClick={mobile ? onClose : undefined}
            className={({ isActive }) =>
              [
                'group relative flex min-h-10 items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] transition-all duration-150',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#057a34] focus-visible:ring-offset-2',
                isActive
                  ? role === 'admin'
                    ? 'bg-teal-700 font-bold text-white shadow-sm shadow-teal-900/15'
                    : 'bg-gradient-to-r from-[#006827] via-[#048135] to-[#13a548] font-bold text-white shadow-md shadow-emerald-900/20'
                  : 'font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-800',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  aria-hidden="true"
                  className={`h-[17px] w-[17px] shrink-0 transition-colors ${isActive ? 'text-white' : 'text-[#315548] group-hover:text-[#057a34]'}`}
                />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {isActive && <ChevronRight className="h-4 w-4 shrink-0 text-white/90" aria-hidden="true" />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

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
            {role === 'admin' ? <ShieldCheck className="h-4 w-4" aria-hidden="true" /> : <GraduationCap className="h-5 w-5" aria-hidden="true" />}
          </div>
          <p className="mt-2.5 text-xs font-extrabold text-[#0b2f1c]">
            {role === 'admin' ? 'Admin console' : 'Money Krishna Education'}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-[#456352]">
            {role === 'admin'
              ? 'Manage people, learning, and platform operations.'
              : 'Your learning and management tools, organised in one workspace.'}
          </p>
        </div>
      </div>
    </>
  );

  return (
    <>
      <aside
        aria-hidden={!desktopOpen}
        className={`fixed bottom-0 left-0 top-0 z-40 hidden w-64 shrink-0 flex-col border-r border-emerald-100/80 bg-white shadow-[2px_0_18px_-8px_rgba(4,80,35,0.08)] transition-transform duration-200 md:flex ${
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
            className="relative z-10 flex h-full w-72 max-w-[88vw] flex-col border-r border-slate-200 bg-white shadow-2xl lms-fade-in"
          >
            {renderNavigation(true)}
          </aside>
        </div>
      )}
    </>
  );
};
