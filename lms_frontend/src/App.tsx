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

// Super Admin Console pages (25 routes)
import {
  AdminDashboard,
  AdminUsers,
  AdminStaff,
  AdminInstructors,
  AdminRolesPermissions,
  AdminCourses,
  AdminCategories,
  AdminEnrollments,
  AdminMemberships,
  AdminSubscriptions,
  AdminPayments,
  AdminTransactions,
  AdminLiveClasses,
  AdminAssignments,
  AdminQuizzes,
  AdminCertificates,
  AdminCommunity,
  AdminEmailMarketing,
  AdminNotifications,
  AdminCoupons,
  AdminReviews,
  AdminReportsAnalytics,
  AdminCMS,
  AdminSettings,
  AdminAuditLogs,
  AdminVerifications,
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

          {/* Super Admin Console (25 Routes) */}
          <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><DashboardLayout /></ProtectedRoute>}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="verifications" element={<AdminVerifications />} />
            <Route path="staff" element={<Navigate to="/admin/users" replace />} />
            {/* <Route path="instructors" element={<AdminInstructors />} />
            <Route path="roles-permissions" element={<AdminRolesPermissions />} /> */}
            <Route path="courses" element={<AdminCourses />} />
            <Route path="course-create" element={<StaffCourseCreate />} />
            <Route path="course-edit/:id" element={<StaffCourseEdit />} />
            <Route path="lessons" element={<StaffLessons />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="enrollments" element={<AdminEnrollments />} />
            {/* <Route path="memberships" element={<AdminMemberships />} />
            <Route path="subscriptions" element={<AdminSubscriptions />} />
            <Route path="payments" element={<AdminPayments />} />
            <Route path="transactions" element={<AdminTransactions />} /> */}
            <Route path="live-classes" element={<AdminLiveClasses />} />
            <Route path="assignments" element={<AdminAssignments />} />
            <Route path="quizzes" element={<AdminQuizzes />} />
            <Route path="certificates" element={<AdminCertificates />} />
            <Route path="community" element={<AdminCommunity />} />
            {/* <Route path="email-marketing" element={<AdminEmailMarketing />} />
            <Route path="notifications" element={<AdminNotifications />} />
            <Route path="coupons" element={<AdminCoupons />} /> */}
            <Route path="reviews" element={<AdminReviews />} />
            <Route path="reports-analytics" element={<AdminReportsAnalytics />} />
            {/* <Route path="cms" element={<AdminCMS />} />
            <Route path="settings" element={<AdminSettings />} /> */}
            <Route path="audit-logs" element={<AdminAuditLogs />} />

            {/* Backward-Compatible Aliases */}
            {/* <Route path="financials" element={<Navigate to="/admin/transactions" replace />} /> */}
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
