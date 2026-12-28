import React from 'react';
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
} from 'lucide-react';
import { TabbedWorkspace } from '../../components/common/TabbedWorkspace';
import { useAuth } from '../../context/AuthContext';
import { AdminUsers } from './users/AdminUsers';
import { AdminSignupRequests } from './users/AdminSignupRequests';
import { AdminVerifications } from './users/AdminVerifications';
import { AdminRolesPermissions } from './governance/AdminRolesPermissions';
import { AdminCourses } from './learning/AdminCourses';
import { AdminCategories } from './learning/AdminCategories';
import { AdminEnrollments } from './learning/AdminEnrollments';
import { AdminAssignments } from './assessments/AdminAssignments';
import { AdminQuizzes } from './assessments/AdminQuizzes';
import { AdminCertificates } from './assessments/AdminCertificates';
import { AdminLiveClasses } from './engagement/AdminLiveClasses';
import { AdminCommunity } from './engagement/AdminCommunity';
import { AdminReviews } from './engagement/AdminReviews';
import { AdminStudentQueries } from './engagement/AdminStudentQueries';
import { AdminReportsAnalytics } from './dashboard/AdminReportsAnalytics';
import { AdminAuditLogs } from './governance/AdminAuditLogs';
import { AdminCMS } from './governance/AdminCMS';
import { AdminEmailMarketing } from './governance/AdminEmailMarketing';
import { AdminEmailLogs } from './governance/AdminEmailLogs';
import { AdminReferrals } from './governance/AdminReferrals';
import { AdminNotifications } from './governance/AdminNotifications';
import { AdminSettings } from './governance/AdminSettings';

export const AdminUsersWorkspace: React.FC = () => {
  const { isSuperuser } = useAuth();
  return (
    <TabbedWorkspace
      title="Users & Access"
      subtitle="Manage user accounts, review signup requests, handle verifications, and configure role permissions."
      tabs={[
        { id: 'users', label: 'Users', icon: Users, render: () => <AdminUsers /> },
        { id: 'signup-requests', label: 'Signup Requests', icon: UserPlus, render: () => <AdminSignupRequests /> },
        { id: 'verifications', label: 'KYC & Verifications', icon: ShieldCheck, render: () => <AdminVerifications /> },
        {
          id: 'roles-permissions',
          label: 'Roles & Permissions',
          icon: Key,
          hidden: !isSuperuser,
          render: () => <AdminRolesPermissions />,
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
      { id: 'courses', label: 'Courses', icon: BookOpen, render: () => <AdminCourses /> },
      { id: 'categories', label: 'Categories', icon: FolderTree, render: () => <AdminCategories /> },
      { id: 'enrollments', label: 'Enrollments', icon: GraduationCap, render: () => <AdminEnrollments /> },
    ]}
  />
);

export const AdminAssessmentsWorkspace: React.FC = () => (
  <TabbedWorkspace
    title="Assessments & Credentials"
    subtitle="Review assignments, manage quizzes, and issue course certificates."
    tabs={[
      { id: 'assignments', label: 'Assignments', icon: CheckSquare, render: () => <AdminAssignments /> },
      { id: 'quizzes', label: 'Quizzes', icon: HelpCircle, render: () => <AdminQuizzes /> },
      { id: 'certificates', label: 'Certificates', icon: Award, render: () => <AdminCertificates /> },
    ]}
  />
);

export const AdminEngagementWorkspace: React.FC = () => (
  <TabbedWorkspace
    title="Live Classes & Community"
    subtitle="Coordinate live sessions, community discussions, and course reviews."
    tabs={[
      { id: 'live-classes', label: 'Live Classes', icon: Video, render: () => <AdminLiveClasses /> },
      { id: 'community', label: 'Community', icon: MessageSquare, render: () => <AdminCommunity /> },
      { id: 'reviews', label: 'Reviews', icon: Star, render: () => <AdminReviews /> },
      { id: 'student-queries', label: 'Student Queries', icon: LifeBuoy, render: () => <AdminStudentQueries /> },
    ]}
  />
);

export const AdminGovernanceWorkspace: React.FC = () => (
  <TabbedWorkspace
    title="Reports & Governance"
    subtitle="Inspect analytics, security audit logs, website content, email drafts, referrals, email logs, notifications, and platform settings."
    tabs={[
      { id: 'reports', label: 'Reports & Analytics', icon: TrendingUp, render: () => <AdminReportsAnalytics /> },
      { id: 'audit-logs', label: 'Audit Logs', icon: FileSearch, render: () => <AdminAuditLogs /> },
      { id: 'cms', label: 'Website CMS', icon: FileText, render: () => <AdminCMS /> },
      { id: 'email-marketing', label: 'Email Marketing', icon: Mail, render: () => <AdminEmailMarketing /> },
      { id: 'email-logs', label: 'Email Logs', icon: MailCheck, render: () => <AdminEmailLogs /> },
      { id: 'referrals', label: 'Referrals & Rewards', icon: Gift, render: () => <AdminReferrals /> },
      { id: 'notifications', label: 'Notifications', icon: Bell, render: () => <AdminNotifications /> },
      { id: 'settings', label: 'Settings', icon: Settings, render: () => <AdminSettings /> },
    ]}
  />
);
