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
  CreditCard, 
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
  DollarSign,
  Tag,
  Mail,
  Bell,
  FileText,
  Key,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const Sidebar: React.FC = () => {
  const { role } = useAuth();

  const getLinks = () => {
    switch (role) {
      case 'instructor':
      case 'staff':
        return [
          { to: '/staff/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/staff/my-courses', label: 'My Courses', icon: BookOpen },
          { to: '/staff/course-create', label: 'Create Course', icon: PlusCircle },
          { to: '/staff/lessons', label: 'Lessons', icon: Layers },
          { to: '/staff/students', label: 'Students', icon: Users },
          { to: '/staff/assignments', label: 'Assignments', icon: CheckSquare },
          { to: '/staff/quiz-management', label: 'Quiz Management', icon: HelpCircle },
          { to: '/staff/live-classes', label: 'Live Classes', icon: Video },
          { to: '/staff/attendance', label: 'Attendance', icon: Users },
          { to: '/staff/community', label: 'Community', icon: MessageSquare },
          { to: '/staff/messages', label: 'Messages', icon: MessageSquare },
          { to: '/staff/reviews', label: 'Reviews', icon: Star },
          { to: '/staff/reports', label: 'Reports', icon: BarChart3 },
          { to: '/staff/profile', label: 'Profile', icon: UserIcon },
          { to: '/courses', label: 'Browse Public Catalog', icon: Compass },
        ];
      case 'admin':
        return [
          { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/admin/users', label: 'Users', icon: Users },
          { to: '/admin/staff', label: 'Staff', icon: ShieldAlert },
          { to: '/admin/instructors', label: 'Instructors', icon: Award },
          { to: '/admin/roles-permissions', label: 'Roles & Permissions', icon: Key },
          { to: '/admin/courses', label: 'Courses', icon: BookOpen },
          { to: '/admin/categories', label: 'Categories', icon: FolderTree },
          { to: '/admin/enrollments', label: 'Enrollments', icon: Users },
          { to: '/admin/memberships', label: 'Memberships', icon: Sparkles },
          { to: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
          { to: '/admin/payments', label: 'Payments', icon: DollarSign },
          { to: '/admin/transactions', label: 'Transactions', icon: CreditCard },
          { to: '/admin/live-classes', label: 'Live Classes', icon: Video },
          { to: '/admin/assignments', label: 'Assignments', icon: CheckSquare },
          { to: '/admin/quizzes', label: 'Quizzes', icon: HelpCircle },
          { to: '/admin/certificates', label: 'Certificates', icon: Award },
          { to: '/admin/community', label: 'Community', icon: MessageSquare },
          { to: '/admin/email-marketing', label: 'Email Marketing', icon: Mail },
          { to: '/admin/notifications', label: 'Notifications', icon: Bell },
          { to: '/admin/coupons', label: 'Coupons', icon: Tag },
          { to: '/admin/reviews', label: 'Reviews', icon: Star },
          { to: '/admin/reports-analytics', label: 'Reports & Analytics', icon: BarChart3 },
          { to: '/admin/cms', label: 'CMS', icon: FileText },
          { to: '/admin/settings', label: 'Settings', icon: Sliders },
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
          { to: '/student/messages', label: 'Messages', icon: MessageSquare },
          { to: '/student/wishlist', label: 'Wishlist', icon: Bookmark },
          { to: '/student/payments', label: 'Payments & Receipts', icon: CreditCard },
          { to: '/student/subscriptions', label: 'Subscriptions', icon: Sparkles },
          { to: '/student/profile', label: 'My Profile', icon: UserIcon },
          { to: '/student/settings', label: 'Settings', icon: Settings },
        ];
    }
  };

  const links = getLinks();

  return (
    <aside className="w-64 bg-white border-r border-slate-200 hidden md:flex flex-col shrink-0 sticky top-16 h-[calc(100vh-4rem)] z-30 select-none">
      <div className="p-4 border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {role.toUpperCase()} PANEL
          </span>
        </div>
      </div>

      <nav className="p-3 space-y-0.5 flex-1 overflow-y-auto overscroll-contain">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 text-xs font-semibold rounded-xl transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{link.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Panel status badge */}
      <div className="p-3 m-3 rounded-xl bg-slate-50 border border-slate-200/80 shrink-0 mt-auto">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-800">Zenler {role.toUpperCase()} API</span>
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
        </div>
        <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
          {role === 'admin' 
            ? '25 active admin routes connected.' 
            : role === 'staff' || role === 'instructor' 
            ? '15 active staff routes connected.' 
            : '16 active student routes connected.'}
        </p>
      </div>
    </aside>
  );
};
