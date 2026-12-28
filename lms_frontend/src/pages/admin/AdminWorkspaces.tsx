import React, { Suspense } from 'react';
import {
  Users,
  ShieldCheck,
  Key,
  BookOpen,
  FolderTree,
  GraduationCap,
  CheckSquare,
  HelpCircle,
  Award,
  Video,
  MessageSquare,
  Star,
  TrendingUp,
  FileSearch,
  Settings,
  FileText,
  Mail,
  Bell,
  UserPlus,
  LifeBuoy,
  Gift,
  MailCheck,
  Loader2,
} from 'lucide-react';
import { TabbedWorkspace } from '../../components/common/TabbedWorkspace';
import { useAuth } from '../../context/AuthContext';

function lazyNamed<K extends string, M extends Record<K, React.ComponentType>>(
  loader: () => Promise<M>,
  exportName: K,
) {
  return React.lazy(async () => {
    const module = await loader();
    return { default: module[exportName] };
  });
}

const WorkspaceTabFallback: React.FC = () => (
  <div
    role="status"
    className="flex min-h-56 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm font-medium text-slate-500 shadow-sm"
  >
    <Loader2 className="h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
    <span>Loading section…</span>
  </div>
);

const renderLazyTab = (Component: React.LazyExoticComponent<React.ComponentType>) => (
  <Suspense fallback={<WorkspaceTabFallback />}>
    <Component />
  </Suspense>
);

const AdminUsers = lazyNamed(() => import('./users/AdminUsers'), 'AdminUsers');
const AdminSignupRequests = lazyNamed(() => import('./users/AdminSignupRequests'), 'AdminSignupRequests');
const AdminVerifications = lazyNamed(() => import('./users/AdminVerifications'), 'AdminVerifications');
const AdminRolesPermissions = lazyNamed(() => import('./governance/AdminRolesPermissions'), 'AdminRolesPermissions');
const AdminCourses = lazyNamed(() => import('./learning/AdminCourses'), 'AdminCourses');
const AdminCategories = lazyNamed(() => import('./learning/AdminCategories'), 'AdminCategories');
const AdminEnrollments = lazyNamed(() => import('./learning/AdminEnrollments'), 'AdminEnrollments');
const AdminAssignments = lazyNamed(() => import('./assessments/AdminAssignments'), 'AdminAssignments');
const AdminQuizzes = lazyNamed(() => import('./assessments/AdminQuizzes'), 'AdminQuizzes');
const AdminCertificates = lazyNamed(() => import('./assessments/AdminCertificates'), 'AdminCertificates');
const AdminLiveClasses = lazyNamed(() => import('./engagement/AdminLiveClasses'), 'AdminLiveClasses');
const AdminCommunity = lazyNamed(() => import('./engagement/AdminCommunity'), 'AdminCommunity');
const AdminReviews = lazyNamed(() => import('./engagement/AdminReviews'), 'AdminReviews');
const AdminStudentQueries = lazyNamed(() => import('./engagement/AdminStudentQueries'), 'AdminStudentQueries');
const AdminReportsAnalytics = lazyNamed(() => import('./dashboard/AdminReportsAnalytics'), 'AdminReportsAnalytics');
const AdminAuditLogs = lazyNamed(() => import('./governance/AdminAuditLogs'), 'AdminAuditLogs');
const AdminCMS = lazyNamed(() => import('./governance/AdminCMS'), 'AdminCMS');
const AdminEmailMarketing = lazyNamed(() => import('./governance/AdminEmailMarketing'), 'AdminEmailMarketing');
const AdminEmailLogs = lazyNamed(() => import('./governance/AdminEmailLogs'), 'AdminEmailLogs');
const AdminReferrals = lazyNamed(() => import('./governance/AdminReferrals'), 'AdminReferrals');
const AdminNotifications = lazyNamed(() => import('./governance/AdminNotifications'), 'AdminNotifications');
const AdminSettings = lazyNamed(() => import('./governance/AdminSettings'), 'AdminSettings');

export const AdminUsersWorkspace: React.FC = () => {
  const { isSuperuser } = useAuth();
  return (
    <TabbedWorkspace
      title="Users & Access"
      subtitle="Manage user accounts, review signup requests, handle verifications, and configure role permissions."
      tabs={[
        { id: 'users', label: 'Users', icon: Users, render: () => renderLazyTab(AdminUsers) },
        { id: 'signup-requests', label: 'Signup Requests', icon: UserPlus, render: () => renderLazyTab(AdminSignupRequests) },
        { id: 'verifications', label: 'KYC & Verifications', icon: ShieldCheck, render: () => renderLazyTab(AdminVerifications) },
        {
          id: 'roles-permissions',
          label: 'Roles & Permissions',
          icon: Key,
          hidden: !isSuperuser,
          render: () => renderLazyTab(AdminRolesPermissions),
        },
      ]}
    />
  );
};

export const AdminCoursesWorkspace: React.FC = () => (
  <TabbedWorkspace
    title="Courses & Catalog"
    subtitle="Review courses, organize categories, manage enrollments, and launch course or lesson authoring."
    tabs={[
      { id: 'courses', label: 'Courses', icon: BookOpen, render: () => renderLazyTab(AdminCourses) },
      { id: 'categories', label: 'Categories', icon: FolderTree, render: () => renderLazyTab(AdminCategories) },
      { id: 'enrollments', label: 'Enrollments', icon: GraduationCap, render: () => renderLazyTab(AdminEnrollments) },
    ]}
  />
);

export const AdminAssessmentsWorkspace: React.FC = () => (
  <TabbedWorkspace
    title="Assessments & Credentials"
    subtitle="Review assignments, manage quizzes, and issue course certificates."
    tabs={[
      { id: 'assignments', label: 'Assignments', icon: CheckSquare, render: () => renderLazyTab(AdminAssignments) },
      { id: 'quizzes', label: 'Quizzes', icon: HelpCircle, render: () => renderLazyTab(AdminQuizzes) },
      { id: 'certificates', label: 'Certificates', icon: Award, render: () => renderLazyTab(AdminCertificates) },
    ]}
  />
);

export const AdminEngagementWorkspace: React.FC = () => (
  <TabbedWorkspace
    title="Live Classes & Community"
    subtitle="Coordinate live sessions, community discussions, course reviews, and student queries."
    tabs={[
      { id: 'live-classes', label: 'Live Classes', icon: Video, render: () => renderLazyTab(AdminLiveClasses) },
      { id: 'community', label: 'Community', icon: MessageSquare, render: () => renderLazyTab(AdminCommunity) },
      { id: 'reviews', label: 'Reviews', icon: Star, render: () => renderLazyTab(AdminReviews) },
      { id: 'student-queries', label: 'Student Queries', icon: LifeBuoy, render: () => renderLazyTab(AdminStudentQueries) },
    ]}
  />
);

export const AdminGovernanceWorkspace: React.FC = () => (
  <TabbedWorkspace
    title="Reports & Governance"
    subtitle="Inspect analytics, security audit logs, website content, email drafts, referrals, email logs, notifications, and platform settings."
    tabs={[
      { id: 'reports', label: 'Reports & Analytics', icon: TrendingUp, render: () => renderLazyTab(AdminReportsAnalytics) },
      { id: 'audit-logs', label: 'Audit Logs', icon: FileSearch, render: () => renderLazyTab(AdminAuditLogs) },
      { id: 'cms', label: 'Website CMS', icon: FileText, render: () => renderLazyTab(AdminCMS) },
      { id: 'email-marketing', label: 'Email Marketing', icon: Mail, render: () => renderLazyTab(AdminEmailMarketing) },
      { id: 'email-logs', label: 'Email Logs', icon: MailCheck, render: () => renderLazyTab(AdminEmailLogs) },
      { id: 'referrals', label: 'Referrals & Rewards', icon: Gift, render: () => renderLazyTab(AdminReferrals) },
      { id: 'notifications', label: 'Notifications', icon: Bell, render: () => renderLazyTab(AdminNotifications) },
      { id: 'settings', label: 'Settings', icon: Settings, render: () => renderLazyTab(AdminSettings) },
    ]}
  />
);
