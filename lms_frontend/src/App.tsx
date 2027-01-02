import React, { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { MainLayout } from './components/layout/MainLayout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

const lazyNamed = <TKey extends string, TComponent extends React.ComponentType<any>>(
  loader: () => Promise<Record<TKey, TComponent>>,
  exportName: TKey
) => React.lazy(() => loader().then((module) => ({ default: module[exportName] })));

// Layouts & shared route fallbacks (lazy-loaded when entering authenticated panels)
const DashboardLayout = lazyNamed(() => import('./components/layout/DashboardLayout'), 'DashboardLayout');
const StudentFeatureUnavailable = lazyNamed(() => import('./components/student/StudentFeatureUnavailable'), 'StudentFeatureUnavailable');

// Public pages (lazy-loaded)
const CourseCatalog = lazyNamed(() => import('./pages/public/CourseCatalog'), 'CourseCatalog');
const CourseDetail = lazyNamed(() => import('./pages/public/CourseDetail'), 'CourseDetail');
const LiveClassesCatalog = lazyNamed(() => import('./pages/public/LiveClassesCatalog'), 'LiveClassesCatalog');
const CommunityReviews = lazyNamed(() => import('./pages/public/CommunityReviews'), 'CommunityReviews');
const CertificateVerification = lazyNamed(() => import('./pages/public/CertificateVerification'), 'CertificateVerification');

// Student Panel pages (16 routes, lazy-loaded)
const StudentIdentityDocuments = lazyNamed(() => import('./pages/student/IdentityDocuments'), 'StudentIdentityDocuments');
const StaffIdentityDocuments = lazyNamed(() => import('./pages/staff/IdentityDocuments'), 'StaffIdentityDocuments');
const StudentDashboard = lazyNamed(() => import('./pages/student/StudentDashboard'), 'StudentDashboard');
const StudentRewards = lazyNamed(() => import('./pages/student/StudentRewards'), 'StudentRewards');
const MyCourses = lazyNamed(() => import('./pages/student/MyCourses'), 'MyCourses');
const StudentCourseDetail = lazyNamed(() => import('./pages/student/StudentCourseDetail'), 'StudentCourseDetail');
const StudentLearningPlayer = lazyNamed(() => import('./pages/student/StudentLearningPlayer'), 'StudentLearningPlayer');
const MyProgress = lazyNamed(() => import('./pages/student/MyProgress'), 'MyProgress');
const StudentAssignments = lazyNamed(() => import('./pages/student/StudentAssignments'), 'StudentAssignments');
const StudentQuiz = lazyNamed(() => import('./pages/student/StudentQuiz'), 'StudentQuiz');
const StudentCertificates = lazyNamed(() => import('./pages/student/StudentCertificates'), 'StudentCertificates');
const StudentLiveClasses = lazyNamed(() => import('./pages/student/StudentLiveClasses'), 'StudentLiveClasses');
const StudentProfile = lazyNamed(() => import('./pages/student/StudentProfile'), 'StudentProfile');
const StudentCommunity = lazyNamed(() => import('./pages/student/StudentCommunity'), 'StudentCommunity');
const StudentReviews = lazyNamed(() => import('./pages/student/StudentReviews'), 'StudentReviews');

// Staff / Instructor pages (15 routes, lazy-loaded)
const StaffDashboard = lazyNamed(() => import('./pages/staff/StaffDashboard'), 'StaffDashboard');
const StaffMyCourses = lazyNamed(() => import('./pages/staff/StaffMyCourses'), 'StaffMyCourses');
const StaffCourseCreate = lazyNamed(() => import('./pages/staff/StaffCourseCreate'), 'StaffCourseCreate');
const StaffCourseEdit = lazyNamed(() => import('./pages/staff/StaffCourseEdit'), 'StaffCourseEdit');
const StaffLessons = lazyNamed(() => import('./pages/staff/StaffLessons'), 'StaffLessons');
const StaffStudents = lazyNamed(() => import('./pages/staff/StaffStudents'), 'StaffStudents');
const StaffSignupRequests = lazyNamed(() => import('./pages/admin/users/AdminSignupRequests'), 'AdminSignupRequests');
const StaffAssignments = lazyNamed(() => import('./pages/staff/StaffAssignments'), 'StaffAssignments');
const StaffQuizManagement = lazyNamed(() => import('./pages/staff/StaffQuizManagement'), 'StaffQuizManagement');
const StaffLiveClasses = lazyNamed(() => import('./pages/staff/StaffLiveClasses'), 'StaffLiveClasses');
const StaffCommunity = lazyNamed(() => import('./pages/staff/StaffCommunity'), 'StaffCommunity');
const StaffLessonQandA = lazyNamed(() => import('./pages/staff/StaffLessonQandA'), 'StaffLessonQandA');
const StaffReviews = lazyNamed(() => import('./pages/staff/StaffReviews'), 'StaffReviews');
const StaffReports = lazyNamed(() => import('./pages/staff/StaffReports'), 'StaffReports');
const StaffProfile = lazyNamed(() => import('./pages/staff/StaffProfile'), 'StaffProfile');
const AdminEnrollments = lazyNamed(() => import('./pages/admin/learning/AdminEnrollments'), 'AdminEnrollments');
const AdminCourseEnrollmentRequests = lazyNamed(() => import('./pages/admin/learning/AdminCourseEnrollmentRequests'), 'AdminCourseEnrollmentRequests');
const AdminLessonQandA = lazyNamed(() => import('./pages/admin/engagement/AdminLessonQandA'), 'AdminLessonQandA');

// Super Admin Console pages (lazy-loaded)
const AdminDashboard = lazyNamed(() => import('./pages/admin/dashboard/AdminDashboard'), 'AdminDashboard');
const AdminRolesPermissions = lazyNamed(() => import('./pages/admin/governance/AdminRolesPermissions'), 'AdminRolesPermissions');
const AdminUsersWorkspace = lazyNamed(() => import('./pages/admin/AdminWorkspaces'), 'AdminUsersWorkspace');
const AdminCoursesWorkspace = lazyNamed(() => import('./pages/admin/AdminWorkspaces'), 'AdminCoursesWorkspace');
const AdminAssessmentsWorkspace = lazyNamed(() => import('./pages/admin/AdminWorkspaces'), 'AdminAssessmentsWorkspace');
const AdminEngagementWorkspace = lazyNamed(() => import('./pages/admin/AdminWorkspaces'), 'AdminEngagementWorkspace');
const AdminGovernanceWorkspace = lazyNamed(() => import('./pages/admin/AdminWorkspaces'), 'AdminGovernanceWorkspace');

const RouteLoadingFallback: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    className="min-h-screen flex items-center justify-center bg-slate-50"
  >
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 border-2 border-teal-700 border-t-transparent rounded-full animate-spin" />
      <p className="text-xs font-semibold text-slate-600">Loading page...</p>
    </div>
  </div>
);

const LandingPage = lazyNamed(() => import('./pages/public/LandingPage'), 'LandingPage');
const Login = lazyNamed(() => import('./pages/auth/Login'), 'Login');
const SetPassword = lazyNamed(() => import('./pages/auth/SetPassword'), 'SetPassword');

const StudentOnlyCourseRedirect: React.FC = () => {
  const { id } = useParams();
  const { isAuthenticated, isLoading, role } = useAuth();
  if (isLoading) return <RouteLoadingFallback />;
  if (!isAuthenticated) return <Navigate to={`/login?redirect=/student/courses/${id}`} replace />;
  if (role === 'admin') return <Navigate to="/admin/courses" replace />;
  if (role === 'staff' || role === 'instructor') return <Navigate to="/staff/my-courses" replace />;
  return <Navigate to={`/student/courses/${id}`} replace />;
};

const AppRoutes: React.FC = () => {
  const { pathname } = useLocation();
  return (
    <AuthProvider skipInitialAuthCheck={pathname === '/'}>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          {/* Public Views in MainLayout */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/courses" element={<CourseCatalog />} />
            <Route path="/courses/:id" element={<StudentOnlyCourseRedirect />} />
            <Route path="/live-classes" element={<LiveClassesCatalog />} />
            <Route path="/reviews" element={<CommunityReviews />} />
            <Route path="/certificates/verify" element={<CertificateVerification />} />
            <Route path="/certificates/verify/:code" element={<CertificateVerification />} />
            <Route path="/community-reviews" element={<Navigate to="/reviews" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/set-password" element={<SetPassword />} />
            <Route path="/register" element={<Navigate to="/login" replace />} />
          </Route>

          {/* Fullscreen Video Classroom Players */}
          <Route path="/student/learning/:lesson_id" element={<ProtectedRoute><StudentLearningPlayer /></ProtectedRoute>} />
          <Route path="/learn/:courseId/lesson/:lessonId" element={<ProtectedRoute><StudentLearningPlayer /></ProtectedRoute>} />

          {/* Client / Student Panel */}
          <Route path="/student" element={<ProtectedRoute allowedRoles={['student']}><DashboardLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="/student/dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="course-requests" element={<StudentFeatureUnavailable title="Course access requests" description="Online course access requests are currently unavailable. Contact your course coordinator to request enrollment." />} />
            <Route path="rewards" element={<StudentRewards />} />
            <Route path="my-courses" element={<MyCourses />} />
            <Route path="courses/:id" element={<CourseDetail />} />
            <Route path="course/:id" element={<StudentCourseDetail />} />
            <Route path="my-progress" element={<MyProgress />} />
            <Route path="assignments" element={<StudentAssignments />} />
            <Route path="quiz" element={<StudentQuiz />} />
            <Route path="quiz/:quizId" element={<StudentQuiz />} />
            <Route path="certificates" element={<StudentCertificates />} />
            <Route path="live-classes" element={<StudentLiveClasses />} />
            <Route path="community" element={<StudentCommunity />} />
            <Route path="reviews" element={<StudentReviews />} />
            <Route path="messages" element={<StudentFeatureUnavailable title="Messages" description="Direct messaging is currently unavailable." />} />
            <Route path="wishlist" element={<StudentFeatureUnavailable title="Saved courses" description="Saving courses to a personal wishlist is currently unavailable." />} />
            <Route path="identity-documents" element={<Navigate to="/student/profile" replace />} />
            <Route path="profile" element={<StudentProfile />} />
          </Route>

          {/* Staff / Instructor Panel */}
          <Route path="/staff" element={<ProtectedRoute allowedRoles={['staff', 'instructor']}><DashboardLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="/staff/dashboard" replace />} />
            <Route path="dashboard" element={<StaffDashboard />} />
            <Route path="my-courses" element={<StaffMyCourses />} />
            <Route path="course-create" element={<StaffCourseCreate />} />
            <Route path="course-edit/:id" element={<StaffCourseEdit />} />
            <Route path="lessons" element={<StaffLessons />} />
            <Route path="lesson-qa" element={<StaffLessonQandA />} />
            <Route path="students" element={<StaffStudents />} />
            <Route path="identity-documents" element={<Navigate to="/admin/users?tab=identity-documents" replace />} />
            <Route path="signup-requests" element={<StaffSignupRequests />} />
            <Route path="enrollments" element={<AdminEnrollments />} />
            <Route path="assignments" element={<StaffAssignments />} />
            <Route path="quiz-management" element={<StaffQuizManagement />} />
            <Route path="live-classes" element={<StaffLiveClasses />} />
            <Route path="attendance" element={<StudentFeatureUnavailable title="Staff attendance" description="Attendance records are not available through the staff API. Contact an administrator for attendance information." />} />
            <Route path="community" element={<StaffCommunity />} />
            <Route path="messages" element={<StudentFeatureUnavailable title="Staff messages" description="Direct messaging is currently unavailable for staff." />} />
            <Route path="reviews" element={<StaffReviews />} />
            <Route path="reports" element={<StaffReports />} />
            <Route path="profile" element={<StaffProfile />} />
          </Route>

          {/* Backward-Compatible Instructor Route Aliases */}
          <Route path="/instructor" element={<Navigate to="/staff/dashboard" replace />} />
          <Route path="/instructor/*" element={<Navigate to="/staff/dashboard" replace />} />

          {/* Admin Console (Tab-Based Workspaces + Backward-Compatible Redirects) */}
          <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><DashboardLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />

            {/* Primary Tabbed Workspaces */}
            <Route path="users" element={<AdminUsersWorkspace />} />
            <Route path="identity-documents" element={<StaffIdentityDocuments />} />
            <Route path="enrollment-requests" element={<Navigate to="/admin/courses?tab=enrollment-requests" replace />} />
            <Route path="courses" element={<AdminCoursesWorkspace />} />
            <Route path="course-edit/:id" element={<StaffCourseEdit />} />
            <Route path="assessments" element={<AdminAssessmentsWorkspace />} />
            <Route path="engagement" element={<AdminEngagementWorkspace />} />
            <Route path="lesson-qa" element={<Navigate to="/admin/courses?tab=student-qa" replace />} />
            <Route path="governance" element={<AdminGovernanceWorkspace />} />

            {/* Backward-Compatible Tab Redirects */}
            <Route path="staff" element={<Navigate to="/admin/users?tab=users" replace />} />
            <Route path="verifications" element={<Navigate to="/admin/users?tab=verifications" replace />} />
            <Route
              path="roles-permissions"
              element={
                <ProtectedRoute allowedRoles={['admin']} requireSuperuser>
                  <AdminRolesPermissions />
                </ProtectedRoute>
              }
            />
            <Route path="course-create" element={<Navigate to="/admin/courses?tab=create" replace />} />
            <Route path="lessons" element={<Navigate to="/admin/courses?tab=lessons" replace />} />
            <Route path="categories" element={<Navigate to="/admin/courses?tab=categories" replace />} />
            <Route path="enrollments" element={<Navigate to="/admin/courses?tab=enrollments" replace />} />
            <Route path="assignments" element={<Navigate to="/admin/assessments?tab=assignments" replace />} />
            <Route path="quizzes" element={<Navigate to="/admin/assessments?tab=quizzes" replace />} />
            <Route path="certificates" element={<Navigate to="/admin/assessments?tab=certificates" replace />} />
            <Route path="live-classes" element={<Navigate to="/admin/engagement?tab=live-classes" replace />} />
            <Route path="community" element={<Navigate to="/admin/engagement?tab=community" replace />} />
            <Route path="reviews" element={<Navigate to="/admin/engagement?tab=reviews" replace />} />
            <Route path="reports-analytics" element={<Navigate to="/admin/governance?tab=reports" replace />} />
            <Route path="audit-logs" element={<Navigate to="/admin/governance?tab=audit-logs" replace />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AuthProvider>
  );
};

export const App: React.FC = () => (
  <BrowserRouter>
    <AppRoutes />
  </BrowserRouter>
);

export default App;
