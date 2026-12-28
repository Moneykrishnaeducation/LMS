import React from 'react';
import {
  Users,
  ShieldCheck,
  Key,
  BookOpen,
  PlusCircle,
  Layers,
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
} from 'lucide-react';
import { TabbedWorkspace } from '../../components/common/TabbedWorkspace';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { StaffCourseCreate, StaffLessons } from '../staff';
import { AdminUsers } from './users/AdminUsers';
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
import { AdminReportsAnalytics } from './dashboard/AdminReportsAnalytics';
import { AdminAuditLogs } from './governance/AdminAuditLogs';
import { AdminCMS } from './governance/AdminCMS';
import { AdminEmailMarketing } from './governance/AdminEmailMarketing';
import { AdminNotifications } from './governance/AdminNotifications';
import { AdminSettings } from './governance/AdminSettings';

export const AdminUsersWorkspace: React.FC = () => {
  const { isSuperuser } = useAuth();
  return (
    <TabbedWorkspace
      title="Users & Access"
      subtitle="Manage user accounts, KYC verifications, and platform role permissions."
      tabs={[
        { id: 'users', label: 'Users', icon: Users, render: () => <AdminUsers /> },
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
    subtitle="Manage courses, create new courses, upload lessons, organize categories, and track enrollments."
    tabs={[
      { id: 'courses', label: 'Courses', icon: BookOpen, render: () => <AdminCourses /> },
      { id: 'create', label: 'Create Course', icon: PlusCircle, render: () => <StaffCourseCreate /> },
      { id: 'lessons', label: 'Lessons & Videos', icon: Layers, render: () => <StaffLessons /> },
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
    ]}
  />
);

export const AdminGovernanceWorkspace: React.FC = () => (
  <TabbedWorkspace
    title="Reports & Governance"
    subtitle="Inspect platform analytics, performance reports, and security audit logs."
    tabs={[
      { id: 'reports', label: 'Reports & Analytics', icon: TrendingUp, render: () => <AdminReportsAnalytics /> },
      { id: 'audit-logs', label: 'Audit Logs', icon: FileSearch, render: () => <AdminAuditLogs /> },
      { id: 'cms', label: 'Website CMS', icon: FileText, render: () => <AdminCMS /> },
      { id: 'email-marketing', label: 'Email Marketing', icon: Mail, render: () => <AdminEmailMarketing /> },
      { id: 'notifications', label: 'Notifications', icon: MessageSquare, render: () => <AdminNotifications /> },
      { id: 'settings', label: 'Settings', icon: Settings, render: () => <AdminSettings /> },
    ]}
  />
);
