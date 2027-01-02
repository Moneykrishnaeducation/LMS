export type RoleType = 'student' | 'instructor' | 'admin' | 'staff';

export interface User {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  phone?: string;
  profile_image?: string;
  date_of_birth?: string;
  gender?: 'male' | 'female' | 'other' | 'prefer_not_to_say';
  role: RoleType;
  is_active: boolean;
  is_verified: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  student_code?: string;
  profile?: Partial<UserProfile>;
  created_by?: number | null;
  created_by_name?: string;
  created_by_email?: string;
  created_at?: string;
}

export interface UsersPageStats {
  total_count: number;
  active_count: number;
  verified_count: number;
}

export interface UsersPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: User[];
  stats?: UsersPageStats;
}

export interface UserProfile {
  id?: number;
  user?: number;
  headline?: string;
  bio?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  website?: string;
  github_url?: string;
  linkedin_url?: string;
  timezone?: string;
  language?: string;
}

export type VerificationStatus = 'pending' | 'approved' | 'rejected' | 'unverified';
export type IdProofType = 'passport' | 'national_id' | 'driving_license' | 'voter_id' | 'other';
export type AddressProofType = 'utility_bill' | 'bank_statement' | 'rental_agreement' | 'resident_cert' | 'other';

export interface StudentVerification {
  id: number;
  user: number;
  user_email?: string;
  user_name?: string;
  user_avatar?: string;
  id_proof_type: IdProofType;
  id_proof_type_display?: string;
  id_proof_number?: string;
  id_proof_file?: string;
  id_proof_file_url?: string;
  id_proof_url?: string;
  id_proof_name?: string;
  address_proof_type: AddressProofType;
  address_proof_type_display?: string;
  address_proof_file?: string;
  address_proof_file_url?: string;
  address_proof_url?: string;
  address_proof_name?: string;
  residential_address?: string;
  city?: string;
  state?: string;
  country?: string;
  postal_code?: string;
  status: 'pending' | 'approved' | 'rejected';
  status_display?: string;
  admin_notes?: string;
  rejection_reason?: string;
  reviewed_by?: number;
  reviewed_by_email?: string;
  reviewed_at?: string;
  submitted_at: string;
  updated_at?: string;
}

export interface StudentVerificationStatusResponse {
  is_verified: boolean;
  status: 'verified' | 'pending' | 'rejected' | 'unverified';
  verification: StudentVerification | null;
}

export interface CourseCategory {
  id: number;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  is_active: boolean;
  course_count?: number;
}

export type CourseLevel = 'beginner' | 'intermediate' | 'advanced' | 'all_levels';
export type AccessType = 'free' | 'paid' | 'membership';
export type CourseStatus = 'draft' | 'pending' | 'published' | 'rejected' | 'archived';

export interface CourseLesson {
  id: number;
  section_id: number;
  title: string;
  description?: string;
  lesson_type: 'video' | 'text' | 'pdf' | 'ppt' | 'audio' | 'quiz' | 'live';
  video_url?: string;
  content?: string;
  attachment_url?: string;
  duration_seconds: number;
  sort_order: number;
  is_preview: boolean;
  is_downloadable: boolean;
  is_published: boolean;
  is_completed?: boolean;
}

export interface CourseSection {
  id: number;
  course_id: number;
  title: string;
  description?: string;
  sort_order: number;
  is_published: boolean;
  lessons: CourseLesson[];
}

export interface Course {
  id: number;
  category?: CourseCategory;
  category_id?: number;
  instructor_id: number;
  instructor_name: string;
  instructor_email?: string;
  instructor_avatar?: string;
  instructor_title?: string;
  created_by_name?: string;
  created_by_email?: string;
  updated_by_name?: string;
  updated_by_email?: string;
  updated_by_avatar?: string;
  title: string;
  slug: string;
  subtitle?: string;
  description: string;
  thumbnail: string;
  preview_video?: string;
  course_level: CourseLevel;
  language: string;
  duration_minutes: number;
  price: number;
  discount_price?: number;
  access_type: AccessType;
  status: CourseStatus;
  approval_status: 'draft' | 'pending' | 'approved' | 'rejected';
  rating: number;
  reviews_count: number;
  students_count: number;
  sections?: CourseSection[];
  what_you_will_learn?: string[];
  requirements?: string[];
  published_at?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CoursesPageStats {
  total_courses: number;
  published_count: number;
  pending_count: number;
  total_enrollments: number;
  avg_rating: number;
  verified_reviews_count: number;
}

export interface CoursesPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: Course[];
  stats?: CoursesPageStats;
}

export interface Enrollment {
  id: number;
  student_id: number;
  student?: number;
  student_name?: string;
  student_email?: string;
  student_avatar?: string;
  course_id: number;
  course: Course;
  enrolled_at: string;
  started_at?: string;
  completed_at?: string;
  expiry_date?: string;
  progress_percentage: number;
  status: 'active' | 'completed' | 'expired' | 'cancelled';
  last_lesson_id?: number;
  created_by_name?: string;
  created_by_email?: string;
  updated_by_name?: string;
  updated_by_email?: string;
  created_at?: string;
  updated_at?: string;
}

export interface EnrollmentsPageStats {
  total_count: number;
  active_count: number;
  completed_count: number;
  cancelled_count: number;
  avg_progress: number;
}

export interface EnrollmentsPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: Enrollment[];
  stats?: EnrollmentsPageStats;
}

export interface LearningProgress {
  id: number;
  enrollment_id: number;
  lesson_id: number;
  is_completed: boolean;
  completed_at?: string;
  playback_time_seconds: number;
}

export interface QuizQuestion {
  id: number;
  quiz_id: number;
  question_text: string;
  question_type: 'mcq' | 'multiple_select' | 'true_false' | 'short_answer';
  marks: number;
  explanation?: string;
  options: {
    id: number;
    option_text: string;
    is_correct?: boolean;
  }[];
}

export interface Quiz {
  id: number;
  course_id: number;
  course_title?: string;
  lesson_id?: number;
  title: string;
  description?: string;
  total_marks: number;
  pass_percentage: number;
  duration_minutes: number;
  attempts_allowed: number;
  questions: QuizQuestion[];
  attempt_count?: number;
  has_attempted?: boolean;
  completed?: boolean;
  latest_score?: number | null;
  latest_percentage?: number | null;
  latest_passed?: boolean | null;
}

export interface QuizAttempt {
  id: number;
  quiz_id: number;
  student_id: number;
  attempt_number: number;
  score: number;
  percentage: number;
  passed: boolean;
  status: 'in_progress' | 'completed';
  submitted_at?: string;
}

export interface ZoomRecording {
  id: number;
  live_class: number;
  zoom_recording_id?: string | null;
  recording_type?: string;
  file_type?: string;
  play_url?: string;
  download_url?: string;
  status: string;
  recording_start?: string | null;
  recording_end?: string | null;
  file_size?: number;
  created_at?: string;
}

export interface ZoomIntegrationStatus {
  configured: boolean;
  webhook_configured: boolean;
  host_user_id: string;
  default_timezone: string;
  join_window_minutes_before: number;
  api_base_url: string;
}

export interface ZoomWebhookLog {
  id: number;
  event_type: string;
  event_ts?: number | null;
  zoom_meeting_id?: string | null;
  live_class?: number | null;
  processed: boolean;
  processing_notes?: string | null;
  received_at: string;
}

export interface LiveClass {
  id: number;
  course_id: number;
  course_title: string;
  instructor_id: number;
  instructor_name: string;
  instructor_email?: string;
  title: string;
  description?: string;
  meeting_provider: 'zoom' | 'google_meet' | 'teams' | 'builtin';
  meeting_url: string;
  scheduled_start: string;
  scheduled_end: string;
  timezone?: string;
  duration_minutes?: number;
  zoom_meeting_id?: string | null;
  zoom_host_id?: string | null;
  meeting_password?: string | null;
  auto_recording?: 'cloud' | 'local' | 'none';
  waiting_room?: boolean;
  join_before_host?: boolean;
  mute_upon_entry?: boolean;
  registration_required?: boolean;
  zoom_synced_at?: string | null;
  has_start_url?: boolean;
  is_zoom_meeting?: boolean;
  can_join?: boolean;
  join_policy_message?: string;
  join_available_at?: string | null;
  staff_report?: string | null;
  recordings?: ZoomRecording[];
  recording_url?: string;
  status: 'scheduled' | 'live' | 'completed' | 'cancelled';
  participants_count: number;
  attended_count?: number;
  watching_count?: number;
  is_registered?: boolean;
  zoom_synced?: boolean;
  zoom_ended?: boolean;
  zoom_message?: string;
  email_sent_count?: number;
  email_failed_count?: number;
  email_total_recipients?: number;
  email_queued?: boolean;
  email_error?: string | null;
}

export interface LiveClassesPageStats {
  total_count: number;
  live_count: number;
  upcoming_count: number;
  completed_count: number;
  cancelled_count: number;
  total_attendees: number;
  completion_rate: number;
}

export interface LiveClassesPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: LiveClass[];
  stats?: LiveClassesPageStats;
}

export interface LiveClassParticipant {
  id: number;
  live_class: number;
  student: number | null;
  student_id?: number | null;
  student_name?: string;
  student_email?: string;
  participant_name?: string;
  participant_email?: string;
  zoom_registrant_id?: string | null;
  zoom_join_url?: string | null;
  zoom_participant_id?: string | null;
  zoom_user_id?: string | null;
  joined_at?: string | null;
  left_at?: string | null;
  attendance_minutes?: number;
  join_count?: number;
  leave_reason?: string;
  status: 'registered' | 'attended' | 'cancelled';
  registered_at?: string;
}

export interface CertificateTemplate {
  id: number;
  course?: number | null;
  course_title?: string;
  name: string;
  template_url?: string;
  background_url?: string;
  subtitle?: string;
  body_text?: string;
  accent_color?: string;
  signatory_name?: string;
  signatory_title?: string;
  is_active: boolean;
  created_at?: string;
}

export interface Certificate {
  id: number;
  certificate_number: string;
  verification_code?: string;
  course_title: string;
  student_name: string;
  issue_date: string;
  instructor_name: string;
  verification_url: string;
  grade_percentage: number;
  status: 'pending' | 'approved' | 'rejected' | 'issued';
  identity_approved?: boolean;
  is_revoked?: boolean;
  course_id?: number;
  template?: number | null;
  template_details?: CertificateTemplate | null;
}

export interface Assignment {
  id: number;
  course_id: number;
  course_title: string;
  lesson_id?: number | null;
  instructor_id?: number;
  instructor_name?: string;
  instructor_email?: string;
  title: string;
  description: string;
  attachment_url?: string;
  due_date: string;
  total_points: number;
  total_marks?: number;
  passing_marks?: number;
  status?: 'published' | 'draft' | 'archived' | string;
  submissions_count?: number;
  graded_count?: number;
  pending_count?: number;
  submission_status?: 'pending' | 'submitted' | 'graded' | 'resubmit';
  grade?: number;
  feedback?: string;
  submission_id?: number;
  submitted_file?: string;
  submission_text?: string;
  submitted_at?: string;
  submission_files?: AssignmentSubmissionFile[];
  created_at?: string;
}

export interface AssignmentsPageStats {
  total_count: number;
  submissions_count: number;
  graded_count: number;
  pending_count: number;
  active_staff_count: number;
}

export interface AssignmentsPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: Assignment[];
  stats?: AssignmentsPageStats;
}

export interface AssignmentSubmissionFile {
  id: number;
  submission: number;
  file_name: string;
  file_url: string;
  file_size?: number;
  uploaded_at?: string;
}

export interface AssignmentSubmission {
  id: number;
  assignment: number;
  assignment_title?: string;
  course_id?: number;
  course_title?: string;
  student: number;
  student_name?: string;
  student_email?: string;
  submission_text?: string;
  submitted_file?: string;
  submitted_at: string;
  marks_obtained?: number | null;
  feedback?: string | null;
  graded_by?: number | null;
  graded_by_name?: string;
  graded_at?: string | null;
  status: 'submitted' | 'graded' | 'late' | 'resubmit';
  total_marks?: number;
  passing_marks?: number;
  files?: AssignmentSubmissionFile[];
}

export interface AssignmentTabSummary {
  all: number;
  pending: number;
  submitted: number;
  graded: number;
}

export interface Coupon {
  id: number;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  max_uses: number;
  times_used: number;
  valid_from: string;
  valid_until: string;
  is_active: boolean;
}

export interface Order {
  id: number;
  order_number: string;
  student_name: string;
  student_email: string;
  course_title: string;
  amount: number;
  status: 'succeeded' | 'completed' | 'paid' | 'pending' | 'failed' | 'refunded';
  payment_method: string;
  created_at: string;
  total_amount?: number;
  currency?: string;
}

export interface PlatformStats {
  totalRevenue: number;
  monthlyRevenue: number;
  totalStudents: number;
  totalInstructors: number;
  totalCourses: number;
  activeEnrollments: number;
  completionRate: number;
  pendingApprovals: number;
}

export interface AdminDashboardKPI {
  total_users: number;
  users_growth: string;
  total_courses: number;
  courses_growth: string;
  total_revenue: number;
  revenue_growth: string;
  total_enrollments: number;
  enrollments_growth: string;
}

export interface AdminRevenuePoint {
  date: string;
  amount: number;
  clients?: number;
  enrollments?: number;
  activities?: number;
  label?: string;
  x?: number;
  y?: number;
}

export interface AdminRevenueDataset {
  labels: string[];
  points: AdminRevenuePoint[];
  total: number;
  highest: {
    date: string;
    amount: number;
    label: string;
  };
}

export interface AdminRecentUser {
  id: number;
  name: string;
  email: string;
  role: 'Client' | 'Instructor' | 'Staff' | 'Admin' | string;
  role_badge_bg?: string;
  time_ago: string;
  avatar?: string;
  initials: string;
  created_at?: string;
}

export interface AdminTopCourse {
  id: number;
  title: string;
  thumbnail?: string | null;
  students: string;
  students_count: number;
  rating: string;
  revenue: string;
  revenue_amount?: number;
  spark_color?: string;
  spark_path?: string;
  logo_type?: 'python' | 'react' | 'marketing' | string;
}

export interface AdminPlatformStatsBreakdown {
  total_users: number;
  total_users_formatted: string;
  clients_percentage: number;
  instructors_percentage: number;
  staff_percentage: number;
  clients_count: number;
  instructors_count: number;
  staff_count: number;
}

export interface AdminDashboardData {
  pending_signups?: number;
  pending_submissions?: number;
  open_queries?: number;
  kpi: AdminDashboardKPI;
  overview?: PlatformStats;
  revenue_chart: Record<'Week' | 'Month' | 'Year', AdminRevenueDataset>;
  recent_users: AdminRecentUser[];
  top_courses: AdminTopCourse[];
  platform_stats: AdminPlatformStatsBreakdown;
}

export interface WeeklyActivityDay {
  day: string;
  date?: string;
  hours: number;
  lessons_completed?: number;
  height: string;
}

export interface StudentCourseProgressItem {
  enrollment_id: number;
  course_id: number;
  course_title: string;
  course_slug: string;
  course_thumbnail: string;
  category_name: string;
  enrolled_at: string;
  progress_percentage: number;
  status: string;
  total_lessons: number;
  completed_lessons: number;
  first_lesson_id: number | null;
  last_accessed_at: string | null;
  has_certificate: boolean;
}

export interface StudentProgressData {
  stats: {
    total_enrolled: number;
    in_progress: number;
    completed: number;
    average_progress: number;
    completed_lessons_count: number;
    study_hours: number;
    streak_days: number;
    weekly_study_hours: number;
  };
  weekly_activity: WeeklyActivityDay[];
  course_progress: StudentCourseProgressItem[];
}

export interface StudentDashboardStats {
  total_enrolled: number;
  in_progress: number;
  completed: number;
  certificates_count: number;
  live_classes_count: number;
  average_progress: number;
  completed_lessons_count: number;
  study_hours: number;
  streak_days?: number;
  weekly_study_hours?: number;
}

export interface StudentDashboardData {
  user: {
    id: number;
    email: string;
    first_name: string;
    last_name: string;
    username: string;
    is_verified?: boolean;
    role: string;
  } | null;
  stats: StudentDashboardStats;
  weekly_activity?: WeeklyActivityDay[];
  recent_course: Enrollment | null;
  enrollments: Enrollment[];
  upcoming_live_classes: LiveClass[];
  certificates: Certificate[];
  pending_course_requests?: number;
  referrals_count?: number;
  star_balance?: number;
  unread_notifications?: number;
  reward_tier?: { code: string; name: string; minimum_stars: number; benefits?: unknown } | null;
  next_reward_tier?: { code: string; name: string; minimum_stars: number; benefits?: unknown } | null;
  stars_to_next_tier?: number;
}

// Student Community & Discussions
export interface CommunityComment {
  id: number;
  post: number;
  user: number;
  parent: number | null;
  comment: string;
  author_name: string;
  author_avatar?: string;
  author_role: string;
  created_at: string;
  updated_at: string;
}

export interface CommunityPost {
  id: number;
  user?: number;
  author_name: string;
  author_avatar?: string;
  author_role: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  upvotes: number;
  replies_count: number;
  comments?: CommunityComment[];
  is_pinned?: boolean;
  created_at: string;
}

// Direct Messaging
export interface ChatMessage {
  id: number;
  conversation_id: number;
  sender_id: number;
  sender_name: string;
  sender_avatar?: string;
  content: string;
  timestamp: string;
  is_me: boolean;
}

export interface ChatConversation {
  id: number;
  contact_name: string;
  contact_role: string;
  contact_avatar?: string;
  last_message: string;
  unread_count: number;
  online: boolean;
  updated_at: string;
}

// Subscriptions & Memberships
export interface StudentSubscription {
  id: number;
  plan_name: string;
  price: number;
  billing_period: 'monthly' | 'yearly';
  status: 'active' | 'cancelled' | 'trial';
  renewal_date: string;
  card_last4: string;
  features: string[];
}

// Student Payments & Receipts
export interface StudentPaymentRecord {
  id: number;
  invoice_number: string;
  course_title: string;
  amount: number;
  payment_method: string;
  status: 'paid' | 'pending' | 'refunded';
  date: string;
  download_url?: string;
}

// Wishlist
export interface WishlistItem {
  id: number;
  course: Course;
  saved_at: string;
}

// Staff & Reviews
export interface Review {
  id: number;
  course_id: number;
  course_title: string;
  course_category?: string;
  student_id?: number;
  student_name: string;
  student_avatar?: string;
  rating: number;
  review_title?: string;
  comment: string;
  is_approved?: boolean;
  created_at: string;
  response?: string;
}

// Staff Attendance
export interface AttendanceRecord {
  id: number;
  live_class_id: number;
  live_class_title: string;
  student_name: string;
  student_email: string;
  joined_at: string;
  left_at?: string;
  duration_minutes: number;
  status: 'present' | 'absent' | 'late';
}

// Staff Students
export interface StaffAssignedCourse {
  id: number;
  course_id: number;
  course_title: string;
  status: string;
  enrolled_at: string;
  enrolled_by_name: string;
  progress_percent: number;
}

export interface StaffStudent {
  id: number;
  name: string;
  email: string;
  avatar?: string;
  enrolled_courses: string[];
  assigned_courses?: StaffAssignedCourse[];
  progress_average: number;
  last_active: string;
  created_at?: string | null;
  created_date?: string;
  status: 'active' | 'inactive';
  email_sent?: boolean;
  email_error?: string | null;
}

export interface StaffStudentsPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: StaffStudent[];
  stats: {
    active_count: number;
    course_enrollment_count: number;
    average_progress: number;
  };
}

// Admin Interfaces
export interface RolePermission {
  id: number;
  role_name: string;
  description: string;
  users_count: number;
  permissions: string[];
}

export interface EmailCampaign {
  id: number;
  name: string;
  subject: string;
  audience: string;
  sent_count: number;
  open_rate: number;
  status: 'sent' | 'scheduled' | 'draft';
  sent_at: string;
}

export interface SystemNotification {
  id: number;
  title: string;
  message: string;
  target_group: string;
  type: 'info' | 'warning' | 'success' | 'alert';
  created_at: string;
}

export interface UserNotification {
  id: number;
  user?: number;
  user_email?: string;
  title: string;
  message: string;
  notification_type: string;
  reference_type?: string | null;
  reference_id?: number | null;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

export interface NotificationPreferences {
  id?: number;
  user?: number;
  email_enabled: boolean;
  push_enabled: boolean;
  in_app_enabled: boolean;
  sms_enabled: boolean;
  webinars_enabled: boolean;
  assignments_enabled: boolean;
  community_enabled: boolean;
  security_enabled: boolean;
  marketing_enabled: boolean;
  updated_at?: string;
}

export interface TwoFactorChallengeResponse {
  requires_2fa: true;
  challenge_token: string;
  method: 'email' | 'totp';
  email?: string;
  delivery?: string;
  message: string;
}

export interface TwoFactorStatus {
  is_enabled: boolean;
  method: 'email' | 'totp';
  has_backup_codes: boolean;
  backup_codes_remaining: number;
  last_verified_at?: string | null;
  updated_at?: string;
}

export interface CMSPage {
  id: number;
  title: string;
  slug: string;
  is_published: boolean;
  content?: string | { body?: string; [key: string]: unknown };
  last_updated: string;
  views: number;
}

export interface AuditLogEntry {
  id: number;
  user?: number | null;
  user_email: string;
  user_name?: string;
  user_role?: string;
  action: string;
  module: string;
  object_type?: string;
  object_id?: string;
  old_values?: Record<string, any>;
  new_values?: Record<string, any>;
  ip_address: string;
  created_at?: string;
  timestamp: string;
}

export interface AuditLogStats {
  total_events: number;
  unique_actors: number;
  events_today: number;
  events_week: number;
  anomalous_events: number;
  retention_window_days: number;
  client_count?: number;
  staff_count?: number;
  admin_count?: number;
  modules: string[];
  actions: string[];
}

export interface MembershipTier {
  id: number;
  name: string;
  price: number;
  interval: 'monthly' | 'yearly';
  active_members: number;
  features: string[];
  is_popular?: boolean;
}

// Staff Analytics & Clients
export interface MonthlyCourseData {
  month: string;
  shortMonth: string;
  year: number;
  enrollments: number;
  revenue: number;
  completionRate: number;
  activeLearners: number;
  growth: number;
  topCourse: string;
}

export interface MonthlyAnalyticsSummary {
  total_enrollments: number;
  total_revenue: number;
  avg_completion_rate: number;
  peak_month: string;
  avg_monthly_enrollments: number;
  avg_monthly_revenue: number;
  forecast_growth: number;
}

export interface StaffMonthlyAnalyticsResponse {
  period: string;
  monthly_data: MonthlyCourseData[];
  summary: MonthlyAnalyticsSummary;
}

export interface StaffClientRecord {
  id: number;
  name: string;
  email: string;
  avatar?: string;
  organization: string;
  clientType: 'Enterprise' | 'Corporate Team' | 'Individual' | 'Institutional';
  enrolledCourses: string[];
  progress: number;
  lastActive: string;
  status: 'active' | 'completed' | 'on_track' | 'needs_attention';
  coursesCount: number;
  phone?: string;
}

export interface StaffClientsResponse {
  clients: StaffClientRecord[];
  stats: {
    total: number;
    enterpriseCount: number;
    avgProgress: number;
    highPerformers: number;
  };
}

export interface StaffDashboardKPIs {
  totalRevenue: number;
  totalStudents: number;
  totalCourses: number;
  totalModules: number;
  avgRating: string;
  totalReviews: number;
  growthRate: number;
}

export interface StaffDashboardResponse {
  kpis: StaffDashboardKPIs;
  monthly_analytics: StaffMonthlyAnalyticsResponse;
  clients: StaffClientRecord[];
  client_stats: {
    total: number;
    enterpriseCount: number;
    avgProgress: number;
    highPerformers: number;
  };
  courses: Course[];
  live_classes: LiveClass[];
}




