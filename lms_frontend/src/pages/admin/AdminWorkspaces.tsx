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
import { Link } from 'react-router-dom';

function lazyNamed<K extends string, M extends Record<K, React.ComponentType>>(
  loader: () => Promise<M>,
  exportName: K,
) {
  return React.lazy(async () => {
    const module = await loader();
    return { default: module[exportName] };
  });
}

const FeatureUnavailable: React.FC<{ title: string; description: string; link?: string; linkLabel?: string }> = ({ title, description, link, linkLabel }) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8" aria-label={title}>
    <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">Integration unavailable</span>
    <h2 className="mt-3 text-xl font-bold text-slate-950">{title}</h2>
    <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">{description}</p>
    {link && <Link to={link} className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-teal-800 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">{linkLabel}</Link>}
  </section>
);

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
const AdminCourses = lazyNamed(() => import('./learning/AdminCourses'), 'AdminCourses');
const AdminCategories = lazyNamed(() => import('./learning/AdminCategories'), 'AdminCategories');
const AdminEnrollments = lazyNamed(() => import('./learning/AdminEnrollments'), 'AdminEnrollments');
const AdminAssignments = lazyNamed(() => import('./assessments/AdminAssignments'), 'AdminAssignments');
const AdminQuizzes = lazyNamed(() => import('./assessments/AdminQuizzes'), 'AdminQuizzes');
const AdminCertificates = lazyNamed(() => import('./assessments/AdminCertificates'), 'AdminCertificates');
const AdminLiveClasses = lazyNamed(() => import('./engagement/AdminLiveClasses'), 'AdminLiveClasses');
const AdminStudentQueries = lazyNamed(() => import('./engagement/AdminStudentQueries'), 'AdminStudentQueries');
const AdminReportsAnalytics = lazyNamed(() => import('./dashboard/AdminReportsAnalytics'), 'AdminReportsAnalytics');
const AdminEmailMarketing = lazyNamed(() => import('./governance/AdminEmailMarketing'), 'AdminEmailMarketing');
const AdminEmailLogs = lazyNamed(() => import('./governance/AdminEmailLogs'), 'AdminEmailLogs');
const AdminReferrals = lazyNamed(() => import('./governance/AdminReferrals'), 'AdminReferrals');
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
        { id: 'verifications', label: 'KYC & Verifications', icon: ShieldCheck, render: () => <FeatureUnavailable title="KYC reviews unavailable" description="Document review is not connected to the current API. Account and signup management remain available." link="/admin/users?tab=signup-requests" linkLabel="Open signup requests" /> },
        {
          id: 'roles-permissions',
          label: 'Roles & Permissions',
          icon: Key,
          hidden: !isSuperuser,
          render: () => <FeatureUnavailable title="Custom permissions unavailable" description="The current API does not expose custom role management. Existing account roles can be viewed in the user directory." link="/admin/users?tab=users" linkLabel="Open user directory" />,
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
      { id: 'community', label: 'Community', icon: MessageSquare, render: () => <FeatureUnavailable title="Community moderation unavailable" description="The current API does not expose community discussions. Student support queries are available separately." link="/admin/engagement?tab=student-queries" linkLabel="Open student queries" /> },
      { id: 'reviews', label: 'Reviews', icon: Star, render: () => <FeatureUnavailable title="Review moderation unavailable" description="Course review moderation is not connected to the current API." /> },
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
      { id: 'audit-logs', label: 'Audit Logs', icon: FileSearch, render: () => <FeatureUnavailable title="Audit logs unavailable" description="The current API does not provide an audit log endpoint. Log search and export are unavailable." /> },
      { id: 'cms', label: 'Website CMS', icon: FileText, render: () => <FeatureUnavailable title="Website CMS unavailable" description="Website page editing is not connected to the current API. Changes cannot be saved here." /> },
      { id: 'email-marketing', label: 'Email Marketing', icon: Mail, render: () => renderLazyTab(AdminEmailMarketing) },
      { id: 'email-logs', label: 'Email Logs', icon: MailCheck, render: () => renderLazyTab(AdminEmailLogs) },
      { id: 'referrals', label: 'Referrals & Rewards', icon: Gift, render: () => renderLazyTab(AdminReferrals) },
      { id: 'notifications', label: 'Notifications', icon: Bell, render: () => <FeatureUnavailable title="Broadcasts unavailable" description="The current API does not support creating or managing in-app broadcasts." /> },
      { id: 'settings', label: 'Settings', icon: Settings, render: () => renderLazyTab(AdminSettings) },
    ]}
  />
);
