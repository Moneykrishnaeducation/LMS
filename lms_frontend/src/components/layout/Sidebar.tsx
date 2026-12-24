import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, BookOpen, Video, Award, PlusCircle, CheckSquare, Users,
  Settings, Compass, HelpCircle, MessageSquare, User as UserIcon, Layers,
  Star, BarChart3, FolderTree, ShieldCheck, X, GraduationCap, ClipboardList,
  TrendingUp, Key
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export interface SidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
}

type NavigationLink = {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen = false, onClose }) => {
  const { role, isSuperuser } = useAuth();

  const getLinks = (): NavigationLink[] => {
    switch (role) {
      case 'instructor':
      case 'staff':
        return [
          { to: '/staff/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/staff/my-courses', label: 'My Courses', icon: BookOpen },
          { to: '/staff/lessons', label: 'Lessons', icon: Layers },
          { to: '/staff/students', label: 'Students', icon: Users },
          { to: '/staff/assignments', label: 'Assignments', icon: CheckSquare },
          { to: '/staff/quiz-management', label: 'Quiz Management', icon: HelpCircle },
          { to: '/staff/live-classes', label: 'Live Classes', icon: Video },
          { to: '/staff/attendance', label: 'Attendance', icon: ClipboardList },
          { to: '/staff/community', label: 'Community', icon: MessageSquare },
          { to: '/staff/reviews', label: 'Reviews', icon: Star },
          { to: '/staff/reports', label: 'Reports', icon: BarChart3 },
          { to: '/staff/profile', label: 'Profile', icon: UserIcon },
          { to: '/courses', label: 'Browse Course Catalog', icon: Compass },
        ];
      case 'admin':
        return [
          { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/admin/users', label: 'Users', icon: Users },
          { to: '/admin/verifications', label: 'KYC & Verifications', icon: ShieldCheck },
          { to: '/admin/courses', label: 'Courses', icon: BookOpen },
          { to: '/admin/course-create', label: 'Create Course', icon: PlusCircle },
          { to: '/admin/lessons', label: 'Course Videos & Lessons', icon: Layers },
          { to: '/admin/categories', label: 'Categories', icon: FolderTree },
          { to: '/admin/enrollments', label: 'Enrollments', icon: Users },
          { to: '/admin/live-classes', label: 'Live Classes', icon: Video },
          { to: '/admin/assignments', label: 'Assignments', icon: CheckSquare },
          { to: '/admin/quizzes', label: 'Quizzes', icon: HelpCircle },
          { to: '/admin/certificates', label: 'Certificates', icon: Award },
          { to: '/admin/community', label: 'Community', icon: MessageSquare },
          { to: '/admin/reviews', label: 'Reviews', icon: Star },
          { to: '/admin/reports-analytics', label: 'Reports & Analytics', icon: TrendingUp },
          { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
          ...(isSuperuser ? [{ to: '/admin/roles-permissions', label: 'Roles & Permissions', icon: Key }] : []),
        ];
      case 'student':
      default:
        return [
          { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/student/my-courses', label: 'My Courses', icon: BookOpen },
          { to: '/student/course-requests', label: 'Course Requests', icon: ClipboardList },
          { to: '/student/my-progress', label: 'My Progress', icon: TrendingUp },
          { to: '/student/rewards', label: 'Stars & Rewards', icon: Star },
          { to: '/student/assignments', label: 'Assignments', icon: CheckSquare },
          { to: '/student/quiz', label: 'Quizzes', icon: HelpCircle },
          { to: '/student/live-classes', label: 'Live Classes', icon: Video },
          { to: '/student/certificates', label: 'Certificates', icon: Award },
          { to: '/student/wishlist', label: 'Wishlist', icon: Star },
          { to: '/student/community', label: 'Community', icon: MessageSquare },
          { to: '/student/messages', label: 'Messages', icon: MessageSquare },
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
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-slate-900">Learning workspace</p>
            <p className="mt-0.5 text-[11px] font-medium text-slate-500">{roleLabel} portal</p>
          </div>
        </div>
        {mobile && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="px-4 pb-2 pt-5">
        <p className="px-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Workspace menu</p>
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
                'group relative flex min-h-10 items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2',
                isActive
                  ? 'bg-teal-700 text-white shadow-sm shadow-teal-900/15'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  aria-hidden="true"
                  className={`h-[17px] w-[17px] shrink-0 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-teal-700'}`}
                />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {isActive && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white" aria-hidden="true" />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="m-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center gap-2 text-slate-700">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-teal-700 shadow-sm ring-1 ring-slate-200">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-xs font-semibold">Money Krishna Education</span>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Your learning and management tools, organised in one workspace.
        </p>
      </div>
    </>
  );

  return (
    <>
      <aside className="fixed bottom-0 left-0 top-16 z-30 hidden w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white md:flex">
        {renderNavigation()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="presentation">
          <button
            type="button"
            aria-label="Close navigation overlay"
            onClick={onClose}
            className="fixed inset-0 cursor-default bg-slate-950/45 backdrop-blur-[2px]"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`${roleLabel} navigation menu`}
            className="relative z-10 flex h-full w-72 max-w-[88vw] flex-col border-r border-slate-200 bg-white shadow-2xl"
          >
            {renderNavigation(true)}
          </aside>
        </div>
      )}
    </>
  );
};
