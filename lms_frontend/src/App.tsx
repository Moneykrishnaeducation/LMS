import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { MainLayout } from './components/layout/MainLayout';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

// Public pages
import { LandingPage } from './pages/public/LandingPage';
import { CourseCatalog } from './pages/public/CourseCatalog';
import { CourseDetail } from './pages/public/CourseDetail';
import { LiveClassesCatalog } from './pages/public/LiveClassesCatalog';
import { CommunityReviews } from './pages/public/CommunityReviews';

// Auth pages
import { Login } from './pages/auth/Login';

// Student Panel pages (16 routes)
import {
  StudentDashboard,
  StudentCourseRequests,
  StudentRewards,
  MyCourses,
  StudentCourseDetail,
  StudentLearningPlayer,
  MyProgress,
  StudentAssignments,
  StudentQuiz,
  StudentCertificates,
  StudentLiveClasses,
  StudentCommunity,
  StudentMessages,
  StudentWishlist,
  StudentProfile,
  StudentSettings,
} from './pages/student';

// Staff / Instructor pages (15 routes)
import {
  StaffDashboard,
  StaffMyCourses,
  StaffCourseCreate,
  StaffCourseEdit,
  StaffLessons,
  StaffStudents,
  StaffAssignments,
  StaffQuizManagement,
  StaffLiveClasses,
  StaffAttendance,
  StaffCommunity,
  StaffMessages,
  StaffReviews,
  StaffReports,
  StaffProfile,
} from './pages/staff';

// Super Admin Console pages
import {
  AdminDashboard,
  AdminRolesPermissions,
  AdminUsersWorkspace,
  AdminCoursesWorkspace,
  AdminAssessmentsWorkspace,
  AdminEngagementWorkspace,
  AdminGovernanceWorkspace,
} from './pages/admin';

const AppRoutes: React.FC = () => {
  const { pathname } = useLocation();
  return (
    <AuthProvider skipInitialAuthCheck={pathname === '/' || pathname === '/login'}>
        <Routes>
          {/* Public Views in MainLayout */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/courses" element={<CourseCatalog />} />
            <Route path="/courses/:id" element={<CourseDetail />} />
            <Route path="/live-classes" element={<LiveClassesCatalog />} />
            <Route path="/reviews" element={<CommunityReviews />} />
            <Route path="/community-reviews" element={<Navigate to="/reviews" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Navigate to="/login" replace />} />
          </Route>

          {/* Fullscreen Video Classroom Players */}
          <Route path="/student/learning/:lesson_id" element={<ProtectedRoute><StudentLearningPlayer /></ProtectedRoute>} />
          <Route path="/learn/:courseId/lesson/:lessonId" element={<ProtectedRoute><StudentLearningPlayer /></ProtectedRoute>} />

          {/* Client / Student Panel */}
          <Route path="/student" element={<ProtectedRoute allowedRoles={['student']}><DashboardLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="/student/dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="course-requests" element={<StudentCourseRequests />} />
            <Route path="rewards" element={<StudentRewards />} />
            <Route path="my-courses" element={<MyCourses />} />
            <Route path="course/:id" element={<StudentCourseDetail />} />
            <Route path="my-progress" element={<MyProgress />} />
            <Route path="assignments" element={<StudentAssignments />} />
            <Route path="quiz" element={<StudentQuiz />} />
            <Route path="quiz/:quizId" element={<StudentQuiz />} />
            <Route path="certificates" element={<StudentCertificates />} />
            <Route path="live-classes" element={<StudentLiveClasses />} />
            <Route path="community" element={<StudentCommunity />} />
            <Route path="messages" element={<StudentMessages />} />
            <Route path="wishlist" element={<StudentWishlist />} />
            <Route path="profile" element={<StudentProfile />} />
            <Route path="settings" element={<StudentSettings />} />
          </Route>

          {/* Staff / Instructor Panel */}
          <Route path="/staff" element={<ProtectedRoute allowedRoles={['staff', 'instructor']}><DashboardLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="/staff/dashboard" replace />} />
            <Route path="dashboard" element={<StaffDashboard />} />
            <Route path="my-courses" element={<StaffMyCourses />} />
            <Route path="course-create" element={<StaffCourseCreate />} />
            <Route path="course-edit/:id" element={<StaffCourseEdit />} />
            <Route path="lessons" element={<StaffLessons />} />
            <Route path="students" element={<StaffStudents />} />
            <Route path="assignments" element={<StaffAssignments />} />
            <Route path="quiz-management" element={<StaffQuizManagement />} />
            <Route path="live-classes" element={<StaffLiveClasses />} />
            <Route path="attendance" element={<StaffAttendance />} />
            <Route path="community" element={<StaffCommunity />} />
            <Route path="messages" element={<StaffMessages />} />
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
            <Route path="courses" element={<AdminCoursesWorkspace />} />
            <Route path="course-edit/:id" element={<StaffCourseEdit />} />
            <Route path="assessments" element={<AdminAssessmentsWorkspace />} />
            <Route path="engagement" element={<AdminEngagementWorkspace />} />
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
    </AuthProvider>
  );
};

export const App: React.FC = () => (
  <BrowserRouter>
    <AppRoutes />
  </BrowserRouter>
);

export default App;
