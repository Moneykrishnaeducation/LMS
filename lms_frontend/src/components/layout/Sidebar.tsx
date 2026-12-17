import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  BookOpen, 
  Video, 
  Award, 
  PlusCircle, 
  CheckSquare, 
  Users, 
  Settings, 
  Sliders, 
  Compass, 
  FileCheck, 
  TrendingUp, 
  HelpCircle, 
  MessageSquare, 
  Bookmark, 
  User as UserIcon, 
  Sparkles, 
  Layers, 
  Star, 
  BarChart3,
  FolderTree,
  Mail,
  Bell,
  FileText,
  Key,
  ShieldAlert,
  ShieldCheck,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export interface SidebarProps {
  mobileOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen = false, onClose }) => {
  const { role } = useAuth();

  const getLinks = () => {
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
          // { to: '/staff/attendance', label: 'Attendance', icon: Users },
          { to: '/staff/community', label: 'Community', icon: MessageSquare },
          // { to: '/staff/messages', label: 'Messages', icon: MessageSquare },
          { to: '/staff/reviews', label: 'Reviews', icon: Star },
          // { to: '/staff/reports', label: 'Reports', icon: BarChart3 },
          { to: '/staff/profile', label: 'Profile', icon: UserIcon },
          { to: '/courses', label: 'Browse Public Catalog', icon: Compass },
        ];
      case 'admin':
        return [
          { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/admin/users', label: 'Users', icon: Users },
          { to: '/admin/verifications', label: 'KYC & Verifications', icon: ShieldCheck },
          // { to: '/admin/instructors', label: 'Instructors', icon: Award },
          // { to: '/admin/roles-permissions', label: 'Roles & Permissions', icon: Key },
          { to: '/admin/courses', label: 'Courses', icon: BookOpen },
          { to: '/admin/course-create', label: 'Create Course', icon: PlusCircle },
          { to: '/admin/lessons', label: 'Course Videos & Lessons', icon: Layers },
          { to: '/admin/categories', label: 'Categories', icon: FolderTree },
          { to: '/admin/enrollments', label: 'Enrollments', icon: Users },
          // { to: '/admin/memberships', label: 'Memberships', icon: Sparkles },
          // { to: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
          // { to: '/admin/payments', label: 'Payments', icon: DollarSign },
          // { to: '/admin/transactions', label: 'Transactions', icon: CreditCard },
          { to: '/admin/live-classes', label: 'Live Classes', icon: Video },
          { to: '/admin/assignments', label: 'Assignments', icon: CheckSquare },
          { to: '/admin/quizzes', label: 'Quizzes', icon: HelpCircle },
          { to: '/admin/certificates', label: 'Certificates', icon: Award },
          { to: '/admin/community', label: 'Community', icon: MessageSquare },
          // { to: '/admin/email-marketing', label: 'Email Marketing', icon: Mail },
          // { to: '/admin/notifications', label: 'Notifications', icon: Bell },
          // { to: '/admin/coupons', label: 'Coupons', icon: Tag },
          { to: '/admin/reviews', label: 'Reviews', icon: Star },
          // { to: '/admin/reports-analytics', label: 'Reports & Analytics', icon: BarChart3 },
          // { to: '/admin/cms', label: 'CMS', icon: FileText },
          // { to: '/admin/settings', label: 'Settings', icon: Sliders },
          { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
        ];
      case 'student':
      default:
        return [
          { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/student/my-courses', label: 'My Courses', icon: BookOpen },
          { to: '/student/my-progress', label: 'My Progress', icon: TrendingUp },
          { to: '/student/assignments', label: 'Assignments', icon: CheckSquare },
          { to: '/student/quiz', label: 'Quizzes', icon: HelpCircle },
          { to: '/student/certificates', label: 'Certificates', icon: Award },
          { to: '/student/live-classes', label: 'Live Classes', icon: Video },
          { to: '/student/community', label: 'Community', icon: MessageSquare },
          // { to: '/student/messages', label: 'Messages', icon: MessageSquare },
          // { to: '/student/wishlist', label: 'Wishlist', icon: Bookmark },
          { to: '/student/profile', label: 'My Profile', icon: UserIcon },
          { to: '/student/settings', label: 'Settings', icon: Settings },
        ];
    }
  };

  const links = getLinks();

  const renderSidebarBody = (isMobileDrawer = false) => (
    <>
      <div className="h-14 px-4 border-b border-slate-100 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
            {role.toUpperCase()} PANEL
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200/70">
            Live
          </span>
          {isMobileDrawer && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="p-1 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <nav className="p-3 space-y-1 flex-1 overflow-y-auto overscroll-contain">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={isMobileDrawer ? onClose : undefined}
              className={({ isActive }) =>
                `group flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold rounded-xl transition-all ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30 font-bold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`w-4 h-4 shrink-0 transition-transform group-hover:scale-105 ${
                    isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-700'
                  }`} />
                  <span className="truncate">{link.label}</span>
                  {isActive && (
                    <span className="ml-auto w-1.5 h-1.5 rounded-full bg-white shrink-0" />
                  )}
                </>
              )}
            </NavLink>
          );
        })}

        {isMobileDrawer && (
          <div className="pt-3 mt-3 border-t border-slate-100 space-y-1">
            <p className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Platform Catalog
            </p>
            <NavLink
              to="/courses"
              onClick={onClose}
              className="flex items-center gap-3 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-xl"
            >
              <Compass className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Explore Courses</span>
            </NavLink>
            <NavLink
              to="/live-classes"
              onClick={onClose}
              className="flex items-center gap-3 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-xl"
            >
              <Video className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Live Sessions</span>
            </NavLink>
            <NavLink
              to="/reviews"
              onClick={onClose}
              className="flex items-center gap-3 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-xl"
            >
              <Star className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Community Reviews</span>
            </NavLink>
          </div>
        )}
      </nav>

      {/* Panel status badge */}
      <div className="p-3 m-3 rounded-2xl bg-gradient-to-br from-slate-50 to-indigo-50/40 border border-slate-200/80 shrink-0 mt-auto">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-black text-slate-800">Zenler {role.toUpperCase()} API</span>
          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            Connected
          </span>
        </div>
        <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
          {links.length} active {role} routes connected.
        </p>
      </div>
    </>
  );

  return (
    <>
      <aside className="w-64 bg-white border-r border-slate-200/90 hidden md:flex flex-col shrink-0 fixed top-16 left-0 bottom-0 z-30 select-none shadow-xs">
        {renderSidebarBody(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white border-r border-slate-200 h-full flex flex-col z-10 shadow-2xl select-none">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
