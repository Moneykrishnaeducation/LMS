import axios from 'axios';
import {
  AUTH_SESSION_EXPIRED_EVENT,
  clearAuthCookies,
  getCookie,
  getStoredUser,
  setStoredUser,
} from '../utils/cookies';
import { 
  User, 
  UsersPage,
  UserProfile,
  RoleType,
  Course, 
  CoursesPage,
  CourseSection,
  CourseLesson,
  CourseCategory, 
  Enrollment, 
  EnrollmentsPage,
  Quiz,  
  LiveClass, 
  LiveClassesPage,
  LiveClassParticipant,
  ZoomRecording,
  ZoomIntegrationStatus,
  ZoomWebhookLog,
  Certificate, 
  Assignment, 
  AssignmentsPage,
  AssignmentSubmission,
  PlatformStats,
  Order,
  Coupon,
  CommunityPost,
  CommunityComment,
  StudentSubscription,
  StudentPaymentRecord,
  Review,
  AttendanceRecord,
  StaffStudent,
  StaffStudentsPage,
  RolePermission,
  EmailCampaign,
  SystemNotification,
  CMSPage,
  AuditLogEntry,
  AuditLogStats,
  MembershipTier,
  ChatMessage,
  ChatConversation,
  UserNotification,
  NotificationPreferences,
  TwoFactorChallengeResponse,
  TwoFactorStatus,
  StudentDashboardData,
  StudentDashboardStats,
  WeeklyActivityDay,
  StudentCourseProgressItem,
  StudentProgressData,
  AssignmentTabSummary,
  StudentVerification,
  StudentVerificationStatusResponse,
  StaffMonthlyAnalyticsResponse,
  StaffClientsResponse,
  StaffDashboardResponse,
  AdminDashboardData
} from '../types';
import {
  approvalToCourseStatus,
  buildAdminDashboardData,
  fetchAllPages,
  normalizeAdminAssignment,
  normalizeAdminCategory,
  normalizeAdminCertificate,
  normalizeAdminCourse,
  normalizeAdminEnrollment,
  normalizeAdminLiveSession,
  normalizeAdminQuiz,
  normalizeAdminSubmission,
  normalizeAdminUser,
} from './adminApiAdapter';
import { prepareCurriculumUpdate } from './courseCurriculum';

const API_BASE = '';

const AUTH_FAILURE_EXEMPT_PATHS = [
  '/auth/login/',
  '/auth/logout/',
  '/auth/2fa/verify-login/',
  '/auth/2fa/resend-login-otp/',
  '/accounts/auth/register/',
  '/auth/signup-request/',
  '/auth/set-password/',
];

function isExpectedAuthenticationFailure(url?: string): boolean {
  const path = url?.split('?')[0] || '';
  return AUTH_FAILURE_EXEMPT_PATHS.some((item) => path.endsWith(item))
    || path.includes('/auth/forgot-password/');
}

function expireAuthSession(): void {
  clearAuthCookies();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
  }
}

function getCurrentRoleScope(): 'admin' | 'staff' | 'student' {
  const stored = getStoredUser<User>();
  const raw = String(stored?.role || '').toLowerCase();
  if (stored?.is_superuser || raw === 'admin') return 'admin';
  if (raw === 'staff' || raw === 'instructor' || stored?.is_staff) return 'staff';
  return 'student';
}

function readCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|; )csrftoken=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

let csrfRequest: Promise<void> | null = null;

export const apiClient = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: 'csrftoken',
  xsrfHeaderName: 'X-CSRFToken',
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

apiClient.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (!['get', 'head', 'options', 'trace'].includes(method)) {
    let csrfToken = readCsrfToken();
    if (!csrfToken && !config.url?.endsWith('/auth/csrf/')) {
      if (!csrfRequest) {
        csrfRequest = axios.get(`${API_BASE}/auth/csrf/`, { withCredentials: true })
          .then(() => undefined)
          .finally(() => { csrfRequest = null; });
      }
      await csrfRequest;
      csrfToken = readCsrfToken();
    }
    if (csrfToken) {
      config.headers = config.headers || {};
      config.headers['X-CSRFToken'] = csrfToken;
    }
  }
  return config;
});

// Keep refresh requests single-flight so simultaneous expired API calls do not
// rotate the same refresh cookie more than once.
let refreshRequest: Promise<void> | null = null;

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const code = error.response?.status;
    const originalRequest = error.config as (typeof error.config & { _authRetry?: boolean }) | undefined;
    const requestUrl = originalRequest?.url;

    if (code !== 401 || !originalRequest || isExpectedAuthenticationFailure(requestUrl)) {
      return Promise.reject(error);
    }

    // A refresh failure is the only 401 that should end the session.
    if (requestUrl?.split('?')[0].endsWith('/auth/refresh/')) {
      expireAuthSession();
      return Promise.reject(error);
    }

    if (originalRequest._authRetry) {
      expireAuthSession();
      return Promise.reject(error);
    }

    originalRequest._authRetry = true;
    try {
      if (!refreshRequest) {
        refreshRequest = apiClient.post('/auth/refresh/', {}).then(() => undefined).finally(() => {
          refreshRequest = null;
        });
      }
      await refreshRequest;
      return apiClient(originalRequest);
    } catch (refreshError) {
      expireAuthSession();
      return Promise.reject(refreshError);
    }
  }
);

function safeArray<T>(data: any): T[] {
  if (Array.isArray(data)) {
    return data.filter((item): item is T => item != null && typeof item === 'object');
  } else if (data && typeof data === 'object' && Array.isArray(data.results)) {
    return data.results.filter((item: any): item is T => item != null && typeof item === 'object');
  }
  return [];
}

function normalizeCourse(c: any): Course {
  return {
    ...c,
    price: Number(c.price) || 0,
    discount_price: c.discount_price ? Number(c.discount_price) : undefined,
    rating: Number(c.rating) || 0,
    reviews_count: Number(c.reviews_count) || 0,
    students_count: Number(c.students_count) || 0,
    sections: Array.isArray(c.sections) ? c.sections : [],
    category: typeof c.category === 'object' && c.category !== null ? c.category : undefined,
    instructor_name: c.instructor_name || 'Instructor',
  };
}

function normalizeEnrollment(item: any): Enrollment {
  return {
    ...item,
    progress_percentage: Number(item.progress_percentage) || 0,
    course: typeof item.course === 'object' && item.course !== null ? item.course : (item.course_details || null),
  };
}

let inMemoryVerifications: StudentVerification[] = [];

function getStoredVerifications(): StudentVerification[] {
  return inMemoryVerifications;
}

function syncVerificationToLocalStore(item: StudentVerification) {
  const list = getStoredVerifications();
  const existingIdx = list.findIndex(x => x.id === item.id || (x.user && x.user === item.user));
  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...item };
  } else {
    list.unshift(item);
  }
  inMemoryVerifications = list;

  // If matches current user in cookies, sync verification status
  const u = getStoredUser<User>();
  if (u && (u.id === item.user || u.email === item.user_email)) {
    u.is_verified = item.status === 'approved';
    setStoredUser(u);
  }
}

function syncVerificationStatus(id: number, newStatus: 'approved' | 'rejected', adminNotes?: string, reason?: string): StudentVerification | null {
  const list = getStoredVerifications();
  const target = list.find(x => x.id === id);
  if (target) {
    target.status = newStatus;
    target.status_display = newStatus === 'approved' ? 'Approved & Verified' : 'Rejected';
    if (adminNotes !== undefined) target.admin_notes = adminNotes;
    if (reason !== undefined) target.rejection_reason = reason;
    target.reviewed_at = new Date().toISOString();
    inMemoryVerifications = list;

    const u = getStoredUser<User>();
    if (u && (u.id === target.user || u.email === target.user_email)) {
      u.is_verified = newStatus === 'approved';
      setStoredUser(u);
    }
    return target;
  }
  return null;
}

async function finalizeJwtSession(): Promise<{ user: User }> {
  const userRes = await apiClient.get('/api/accounts/users/me/');
  const userData: User = {
    ...userRes.data,
    role: userRes.data.role || 'student',
  };
  setStoredUser(userData);
  return { user: userData };
}

/**
 * New courses do not have persisted section/lesson IDs yet.
 * The curriculum editor uses client-side IDs (often Date.now()) for React keys;
 * never send those IDs to Django when creating a course, otherwise the
 * serializer may interpret them as database IDs belonging to another course.
 */
function buildCourseCreatePayload(courseData: Partial<Course>): Record<string, any> {
  const payload: Record<string, any> = {
    ...courseData,
    thumbnail_url: courseData.thumbnail || (courseData as any).thumbnail_url || '',
  };

  if (Array.isArray(courseData.sections)) {
    payload.sections = courseData.sections.map((section) => {
      const { id: _clientSectionId, lessons, ...sectionFields } = section as CourseSection & {
        id?: number | string;
      };

      return {
        ...sectionFields,
        ...(Array.isArray(lessons)
          ? {
              lessons: lessons.map((lesson) => {
                const { id: _clientLessonId, ...lessonFields } = lesson as CourseLesson & {
                  id?: number | string;
                };
                return lessonFields;
              }),
            }
          : {}),
      };
    });
  }

  return payload;
}

export const api = {
  // Authentication
  async login(
    email: string,
    password?: string
  ): Promise<{ user: User } | TwoFactorChallengeResponse> {
    const response = await apiClient.post('/auth/login/', { email, password });
    if (response.data?.requires_2fa) {
      return response.data as TwoFactorChallengeResponse;
    }
    return finalizeJwtSession();
  },

  async verifyTwoFactorLogin(
    challenge_token: string,
    code: string
  ): Promise<{ user: User }> {
    await apiClient.post('/auth/2fa/verify-login/', { challenge_token, code });
    return finalizeJwtSession();
  },

  async resendTwoFactorLoginOtp(
    challenge_token: string
  ): Promise<{ message: string; delivery?: string; expires_in_minutes: number }> {
    const res = await apiClient.post('/auth/2fa/resend-login-otp/', { challenge_token });
    return res.data;
  },

  async changePassword(payload: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  }): Promise<{ message: string }> {
    const res = await apiClient.post('/auth/change-password/', payload);
    return res.data;
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout/', {});
  },

  async getTwoFactorStatus(): Promise<TwoFactorStatus | null> {
    try {
      const res = await apiClient.get('/auth/2fa/status/');
      return res.data;
    } catch {
      return null;
    }
  },

  async setupTwoFactor(method: 'email' | 'totp'): Promise<{
    method: 'email' | 'totp';
    secret?: string;
    otpauth_uri?: string;
    email?: string;
    delivery?: string;
    expires_in_minutes?: number;
    message: string;
  }> {
    const res = await apiClient.post('/auth/2fa/setup/', { method });
    return res.data;
  },

  async enableTwoFactor(
    method: 'email' | 'totp',
    code: string
  ): Promise<{
    is_enabled: boolean;
    method: 'email' | 'totp';
    backup_codes: string[];
    backup_codes_remaining: number;
    message: string;
  }> {
    const res = await apiClient.post('/auth/2fa/enable/', { method, code });
    return res.data;
  },

  async disableTwoFactor(password: string): Promise<{ is_enabled: boolean; message: string }> {
    const res = await apiClient.post('/auth/2fa/disable/', { password });
    return res.data;
  },

  async sendPasswordResetOtp(email: string): Promise<{ message: string; email: string; expires_in_minutes: number; delivery?: string }> {
    const res = await apiClient.post('/auth/forgot-password/send-otp/', { email });
    return res.data;
  },

  async verifyPasswordResetOtp(email: string, otp: string): Promise<{ valid: boolean; message: string }> {
    const res = await apiClient.post('/auth/forgot-password/verify-otp/', { email, otp });
    return res.data;
  },

  async resetPasswordWithOtp(payload: {
    email: string;
    otp: string;
    new_password: string;
    confirm_password: string;
  }): Promise<{ message: string }> {
    const res = await apiClient.post('/auth/forgot-password/reset/', payload);
    return res.data;
  },

  async register(data: { email: string; username: string; first_name: string; last_name: string; password?: string; role?: string }): Promise<User> {
    const res = await apiClient.post('/accounts/auth/register/', data);
    const rawUser = res.data.user || res.data;
    const user: User = {
      ...rawUser,
      role: rawUser.role || 'student',
    };

    setStoredUser(user);

    return user;
  },

  async getCurrentUser(): Promise<User | null> {
    try {
      const res = await apiClient.get('/api/accounts/users/me/');
      return {
        ...res.data,
        role: res.data.role || (res.data.is_superuser ? 'admin' : res.data.is_staff ? 'instructor' : 'student'),
      };
    } catch (error: any) {
      // A confirmed authentication failure is handled by the response interceptor.
      // Network errors and server failures must not be interpreted as logout.
      if (error?.response?.status === 401) return null;
      throw error;
    }
  },

  async getUsers(): Promise<User[]> {
    try {
      const scope = getCurrentRoleScope();
      if (scope === 'student') return [];
      const endpoint = scope === 'staff' ? '/api/staff/students/' : '/api/admin/users/';
      const { items } = await fetchAllPages(apiClient, endpoint);
      return items.map(normalizeAdminUser);
    } catch {
      return [];
    }
  },

  async getUsersPaginated(params?: {
    page?: number;
    page_size?: number;
    search?: string;
    role?: string;
    status?: string;
    include_stats?: boolean;
  }): Promise<UsersPage> {
    const endpoint = getCurrentRoleScope() === 'staff' ? '/api/staff/students/' : '/api/admin/users/';
    const { items } = await fetchAllPages(apiClient, endpoint);
    const allUsers = items.map(normalizeAdminUser);

    const search = (params?.search || '').trim().toLowerCase();
    const roleFilter = params?.role && params.role !== 'all' ? params.role : null;
    const statusFilter = params?.status && params.status !== 'all' ? params.status : null;

    const filtered = allUsers.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (statusFilter === 'active' && !u.is_active) return false;
      if (statusFilter === 'inactive' && u.is_active) return false;
      if (search) {
        const hay = `${u.first_name || ''} ${u.last_name || ''} ${u.username || ''} ${u.email || ''} ${u.phone || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const page = Math.max(1, params?.page || 1);
    const pageSize = Math.max(1, params?.page_size || 6);
    const start = (page - 1) * pageSize;
    const results = filtered.slice(start, start + pageSize);

    return {
      count: filtered.length,
      next: start + pageSize < filtered.length ? String(page + 1) : null,
      previous: page > 1 ? String(page - 1) : null,
      results,
      stats: {
        total_count: allUsers.length,
        active_count: allUsers.filter((u) => u.is_active).length,
        verified_count: allUsers.filter((u) => u.is_verified).length,
      },
    };
  },

  async createUser(data: {
    email: string;
    username: string;
    first_name: string;
    last_name: string;
    phone?: string;
    role?: RoleType;
    password?: string;
  }): Promise<(User & { email_sent?: boolean; email_error?: string | null }) | null> {
    try {
      const payload: Record<string, any> = { ...data };
      if (data.password) {
        payload.password = data.password;
        payload.password_confirm = data.password;
      } else {
        delete payload.password;
        delete payload.password_confirm;
      }
      const res = await apiClient.post('/accounts/auth/register/', payload);
      const user = res.data?.user || res.data;
      if (!user) return null;
      return {
        ...normalizeAdminUser(user),
        email_sent: res.data?.email_sent,
        email_error: res.data?.email_error ?? null,
      };
    } catch {
      return null;
    }
  },

  async toggleUserActive(userId: number): Promise<User | null> {
    try {
      const currentRes = await apiClient.get(`/api/admin/users/${userId}/`);
      const nextActive = !Boolean(currentRes.data?.is_active);
      const res = await apiClient.patch(`/api/admin/users/${userId}/`, { is_active: nextActive });
      return normalizeAdminUser(res.data);
    } catch {
      return null;
    }
  },

  async updateUser(userId: number, data: Partial<User>): Promise<User | null> {
    try {
      const payload: Record<string, any> = { ...data };
      if ('phone' in payload) {
        payload.phone_number = payload.phone ?? '';
        delete payload.phone;
      }
      if ('is_verified' in payload) {
        payload.is_email_verified = Boolean(payload.is_verified);
        delete payload.is_verified;
      }
      if (payload.role === 'instructor') {
        payload.role = 'staff';
      }
      const res = await apiClient.patch(`/api/admin/users/${userId}/`, payload);
      return normalizeAdminUser(res.data);
    } catch (err) {
      console.error('Failed to update user:', err);
      return null;
    }
  },

  async deleteUser(userId: number): Promise<{ ok: boolean; error?: string }> {
    try {
      await apiClient.delete(`/api/admin/users/${userId}/`);
      return { ok: true };
    } catch (err: any) {
      const detail =
        err?.response?.data?.detail ||
        err?.response?.data?.error ||
        'Failed to delete user account.';
      return { ok: false, error: detail };
    }
  },

  async updateCurrentUser(data: Partial<User> & { profile?: Partial<UserProfile> }): Promise<User> {
    const res = await apiClient.patch('/api/accounts/users/me/', data);
    const updated = res.data as User;
    setStoredUser(updated);
    return updated;
  },

  async uploadAvatar(fileOrDataUrl: File | Blob | string): Promise<{ profile_image: string } | null> {
    try {
      let res;
      if (typeof fileOrDataUrl === 'string') {
        res = await apiClient.post('/api/accounts/users/me/avatar/', { profile_image: fileOrDataUrl });
      } else {
        const formData = new FormData();
        formData.append('profile_image', fileOrDataUrl);
        res = await apiClient.post('/api/accounts/users/me/avatar/', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }
      const data = res.data as { profile_image?: string } | undefined;
      if (data?.profile_image) {
        const current = getStoredUser<User>();
        if (current) {
          setStoredUser({ ...current, profile_image: data.profile_image });
        }
        return { profile_image: data.profile_image };
      }
      return null;
    } catch (err) {
      console.error('Error uploading avatar:', err);
      if (typeof fileOrDataUrl === 'string') {
        const current = getStoredUser<User>();
        if (current) {
          setStoredUser({ ...current, profile_image: fileOrDataUrl });
        }
        return { profile_image: fileOrDataUrl };
      }
      return null;
    }
  },

  // Student Identity & Address Verification (KYC - local store fallback; no backend KYC table)
  async getStudentVerificationStatus(): Promise<StudentVerificationStatusResponse> {
    const user = getStoredUser<User>();
    const list = getStoredVerifications();
    const userReq = user ? list.find((r) => r.user === user.id || r.user_email === user.email) : null;
    const isVerified = Boolean(user?.is_verified || userReq?.status === 'approved');
    const statusVal = isVerified ? 'verified' : (userReq?.status || 'unverified');
    return {
      is_verified: isVerified,
      status: statusVal as any,
      verification: userReq || null,
    };
  },

  async submitStudentVerification(payload: FormData | Partial<StudentVerification>): Promise<StudentVerification | null> {
    try {
      const isFormData = payload instanceof FormData;
      const headers = isFormData ? { 'Content-Type': undefined } : undefined;
      const res = await apiClient.post('/student/verifications/', payload, { headers });
      if (res.data) {
        syncVerificationToLocalStore(res.data);
      }
      return res.data;
    } catch {
      const user = getStoredUser<User>();
      const userName = user
        ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username || user.email
        : '';
      const userEmail = user?.email || '';
      const userAvatar = user?.profile_image || '';

      let newReq: StudentVerification;
      if (payload instanceof FormData) {
        newReq = {
          id: Date.now(),
          user: user?.id || 0,
          user_email: userEmail,
          user_name: userName,
          user_avatar: userAvatar,
          id_proof_type: (payload.get('id_proof_type') as any) || 'national_id',
          id_proof_type_display: (payload.get('id_proof_type') as string) || 'National ID',
          id_proof_number: (payload.get('id_proof_number') as string) || '',
          id_proof_name: (payload.get('id_proof_name') as string) || '',
          id_proof_url: (payload.get('id_proof_url') as string) || '',
          address_proof_type: (payload.get('address_proof_type') as any) || 'utility_bill',
          address_proof_type_display: (payload.get('address_proof_type') as string) || 'Utility Bill',
          address_proof_name: (payload.get('address_proof_name') as string) || '',
          address_proof_url: (payload.get('address_proof_url') as string) || '',
          residential_address: (payload.get('residential_address') as string) || '',
          city: (payload.get('city') as string) || '',
          state: (payload.get('state') as string) || '',
          country: (payload.get('country') as string) || '',
          postal_code: (payload.get('postal_code') as string) || '',
          status: 'pending',
          status_display: 'Pending Review',
          submitted_at: new Date().toISOString(),
        };
      } else {
        newReq = {
          id: Date.now(),
          user: user?.id || 0,
          user_email: userEmail,
          user_name: userName,
          user_avatar: userAvatar,
          id_proof_type: payload.id_proof_type || 'national_id',
          id_proof_type_display: payload.id_proof_type || 'National ID',
          id_proof_number: payload.id_proof_number || '',
          id_proof_name: payload.id_proof_name || '',
          id_proof_url: payload.id_proof_url || '',
          address_proof_type: payload.address_proof_type || 'utility_bill',
          address_proof_type_display: payload.address_proof_type || 'Utility Bill',
          address_proof_name: payload.address_proof_name || '',
          address_proof_url: payload.address_proof_url || '',
          residential_address: payload.residential_address || '',
          city: payload.city || '',
          state: payload.state || '',
          country: payload.country || '',
          postal_code: payload.postal_code || '',
          status: 'pending',
          status_display: 'Pending Review',
          submitted_at: new Date().toISOString(),
        };
      }

      syncVerificationToLocalStore(newReq);
      return newReq;
    }
  },

  async getAdminVerificationRequests(status?: string, search?: string): Promise<StudentVerification[]> {
    const params: Record<string, string> = {};
    if (status && status !== 'all') params.status = status;
    if (search) params.search = search;
    const res = await apiClient.get('/admin/kyc-submissions/', { params });
    return safeArray<StudentVerification>(res.data);
  },

  async approveVerificationRequest(id: number, adminNotes?: string): Promise<StudentVerification | null> {
    const res = await apiClient.post(`/admin/kyc-submissions/${id}/review/`, {
      decision: 'approved',
      notes: adminNotes || '',
    });
    const updated = res.data?.verification || res.data;
    if (updated) syncVerificationStatus(id, 'approved', adminNotes);
    return updated || null;
  },

  async rejectVerificationRequest(id: number, rejectionReason: string, adminNotes?: string): Promise<StudentVerification | null> {
    const notes = rejectionReason?.trim() || adminNotes?.trim() || '';
    const res = await apiClient.post(`/admin/kyc-submissions/${id}/review/`, {
      decision: 'rejected',
      notes,
    });
    const updated = res.data?.verification || res.data;
    if (updated) syncVerificationStatus(id, 'rejected', adminNotes, notes);
    return updated || null;
  },

  // Course Categories
  async getCategories(params?: { is_active?: boolean }): Promise<CourseCategory[]> {
    try {
      if (getCurrentRoleScope() !== 'admin') {
        return [];
      }
      const [catsRes, coursesRes] = await Promise.all([
        fetchAllPages(apiClient, '/api/admin/categories/', params),
        fetchAllPages(apiClient, '/api/admin/courses/').catch(() => ({ items: [], totalCount: 0 })),
      ]);
      const courseCountMap = new Map<number, number>();
      for (const c of coursesRes.items) {
        const cid = typeof c.category === 'number' ? c.category : c.category?.id;
        if (cid) courseCountMap.set(cid, (courseCountMap.get(cid) || 0) + 1);
      }
      return catsRes.items.map((cat) => normalizeAdminCategory(cat, courseCountMap));
    } catch {
      return [];
    }
  },

  async createCategory(data: Partial<CourseCategory>): Promise<CourseCategory | null> {
    try {
      const payload: Record<string, any> = {
        name: data.name,
        slug: data.slug,
        description: data.description || '',
        is_active: data.is_active ?? true,
      };
      if (data.image && /^https?:\/\//i.test(data.image)) {
        payload.image_url = data.image;
      }
      const res = await apiClient.post('/api/admin/categories/', payload);
      return normalizeAdminCategory(res.data);
    } catch {
      return null;
    }
  },

  async updateCategory(id: number, data: Partial<CourseCategory>): Promise<CourseCategory | null> {
    try {
      const payload: Record<string, any> = {};
      if (data.name !== undefined) payload.name = data.name;
      if (data.slug !== undefined) payload.slug = data.slug;
      if (data.description !== undefined) payload.description = data.description;
      if (data.is_active !== undefined) payload.is_active = data.is_active;
      if (data.image !== undefined) {
        payload.image_url = /^https?:\/\//i.test(data.image) ? data.image : '';
      }
      const res = await apiClient.patch(`/api/admin/categories/${id}/`, payload);
      return normalizeAdminCategory(res.data);
    } catch {
      return null;
    }
  },

  async deleteCategory(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/api/admin/categories/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  // Courses
  async getCourses(
    params?: { category?: string; level?: string; search?: string; approval_status?: string; instructor?: string | number },
    options: { throwOnError?: boolean; includeRelated?: boolean } = {}
  ): Promise<Course[]> {
    try {
      const scope = getCurrentRoleScope();
      const includeRelated = options.includeRelated !== false;
      const coursesEndpoint = scope === 'admin' ? '/api/admin/courses/' : scope === 'staff' ? '/api/staff/courses/' : '/api/student/courses/';
      const [coursesRes, catsRes, usersRes, enrollmentsRes] = await Promise.all([
        fetchAllPages(apiClient, coursesEndpoint),
        includeRelated && scope === 'admin' ? fetchAllPages(apiClient, '/api/admin/categories/').catch(() => ({ items: [], totalCount: 0 })) : Promise.resolve({ items: [], totalCount: 0 }),
        includeRelated && scope === 'admin' ? fetchAllPages(apiClient, '/api/admin/users/').catch(() => ({ items: [], totalCount: 0 })) : Promise.resolve({ items: [], totalCount: 0 }),
        includeRelated && scope === 'admin'
          ? fetchAllPages(apiClient, '/api/admin/enrollments/').catch(() => ({ items: [], totalCount: 0 }))
          : includeRelated && scope === 'staff'
            ? fetchAllPages(apiClient, '/api/staff/enrollments/').catch(() => ({ items: [], totalCount: 0 }))
            : Promise.resolve({ items: [], totalCount: 0 }),
      ]);
      const categoryMap = new Map<number, CourseCategory>(catsRes.items.map((cat) => [cat.id, normalizeAdminCategory(cat)]));
      const userMap = new Map<number, User>(usersRes.items.map((u) => [u.id, normalizeAdminUser(u)]));
      const enrollmentCountMap = new Map<number, number>();
      for (const e of enrollmentsRes.items) {
        const cid = typeof e.course === 'number' ? e.course : e.course?.id;
        if (cid) enrollmentCountMap.set(cid, (enrollmentCountMap.get(cid) || 0) + 1);
      }
      let list = coursesRes.items.map((c) => normalizeAdminCourse(c, categoryMap, userMap, enrollmentCountMap));
      if (params?.search) {
        const q = params.search.toLowerCase();
        list = list.filter((c) => c.title.toLowerCase().includes(q) || (c.instructor_name || '').toLowerCase().includes(q));
      }
      if (params?.approval_status && params.approval_status !== 'all') {
        list = list.filter((c) => c.approval_status === params.approval_status);
      }
      return list;
    } catch (error) {
      if (options.throwOnError) throw error;
      return [];
    }
  },

  async getCoursesPaginated(params?: {
    page?: number;
    page_size?: number;
    category?: string;
    level?: string;
    search?: string;
    approval_status?: string;
    status?: string;
    instructor?: string | number;
    include_stats?: boolean;
  }): Promise<CoursesPage> {
    const scope = getCurrentRoleScope();
    const coursesEndpoint = scope === 'admin' ? '/api/admin/courses/' : scope === 'staff' ? '/api/staff/courses/' : '/api/student/courses/';
    const [coursesRes, catsRes, usersRes, enrollmentsRes] = await Promise.all([
      fetchAllPages(apiClient, coursesEndpoint),
      scope === 'admin' ? fetchAllPages(apiClient, '/api/admin/categories/').catch(() => ({ items: [], totalCount: 0 })) : Promise.resolve({ items: [], totalCount: 0 }),
      scope === 'admin' ? fetchAllPages(apiClient, '/api/admin/users/').catch(() => ({ items: [], totalCount: 0 })) : Promise.resolve({ items: [], totalCount: 0 }),
      scope === 'admin'
        ? fetchAllPages(apiClient, '/api/admin/enrollments/').catch(() => ({ items: [], totalCount: 0 }))
        : scope === 'staff'
          ? fetchAllPages(apiClient, '/api/staff/enrollments/').catch(() => ({ items: [], totalCount: 0 }))
          : Promise.resolve({ items: [], totalCount: 0 }),
    ]);
    const categoryMap = new Map<number, CourseCategory>(catsRes.items.map((cat) => [cat.id, normalizeAdminCategory(cat)]));
    const userMap = new Map<number, User>(usersRes.items.map((u) => [u.id, normalizeAdminUser(u)]));
    const enrollmentCountMap = new Map<number, number>();
    for (const e of enrollmentsRes.items) {
      const cid = typeof e.course === 'number' ? e.course : e.course?.id;
      if (cid) enrollmentCountMap.set(cid, (enrollmentCountMap.get(cid) || 0) + 1);
    }

    const allCourses = coursesRes.items.map((c) => normalizeAdminCourse(c, categoryMap, userMap, enrollmentCountMap));
    const search = (params?.search || '').trim().toLowerCase();
    const filtered = allCourses.filter((c) => {
      if (params?.approval_status && params.approval_status !== 'all' && c.approval_status !== params.approval_status) {
        return false;
      }
      if (params?.status && params.status !== 'all' && c.status !== params.status) {
        return false;
      }
      if (params?.category && String(c.category?.id) !== String(params.category) && c.category?.slug !== params.category) {
        return false;
      }
      if (search) {
        const hay = `${c.title || ''} ${c.instructor_name || ''} ${c.updated_by_name || ''} ${c.category?.name || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const page = Math.max(1, params?.page || 1);
    const pageSize = Math.max(1, params?.page_size || 10);
    const start = (page - 1) * pageSize;
    const totalEnrollments = enrollmentsRes.totalCount;
    const ratedCourses = allCourses.filter((c) => c.rating > 0);
    const avgRating = ratedCourses.length > 0
      ? ratedCourses.reduce((sum, c) => sum + c.rating, 0) / ratedCourses.length
      : 0;

    return {
      count: filtered.length,
      next: start + pageSize < filtered.length ? String(page + 1) : null,
      previous: page > 1 ? String(page - 1) : null,
      results: filtered.slice(start, start + pageSize),
      stats: {
        total_courses: allCourses.length,
        published_count: allCourses.filter((c) => c.status === 'published').length,
        pending_count: allCourses.filter((c) => c.approval_status === 'pending').length,
        total_enrollments: totalEnrollments,
        avg_rating: avgRating,
        verified_reviews_count: allCourses.reduce((sum, c) => sum + (c.reviews_count || 0), 0),
      },
    };
  },

  async getCourseById(id: number | string, options: { throwOnError?: boolean } = {}): Promise<Course | null> {
    try {
      const scope = getCurrentRoleScope();
      if (scope === 'student') {
        const { items } = await fetchAllPages(apiClient, '/api/student/courses/');
        const course = items.find((c) => String(c.id) === String(id) || c.slug === String(id));
        return course ? normalizeAdminCourse(course) : null;
      }
      const endpoint = scope === 'staff' ? `/api/staff/courses/${id}/` : `/api/admin/courses/${id}/`;
      const res = await apiClient.get(endpoint);
      const c = res.data;
      if (!c) return null;
      return normalizeAdminCourse(c);
    } catch (err) {
      if (options.throwOnError) throw err;
      return null;
    }
  },

  async createCourse(courseData: Partial<Course>): Promise<Course> {
    // Strip temporary section/lesson IDs: the backend must create fresh rows
    // for a new course and validates that supplied IDs belong to that course.
    const payload = buildCourseCreatePayload(courseData);
    if (courseData.approval_status) {
      payload.status = approvalToCourseStatus(courseData.approval_status) || payload.status;
    }
    const res = await apiClient.post('/api/admin/courses/', payload);
    return normalizeAdminCourse(res.data);
  },

  async updateCourse(id: number, updates: Partial<Course>): Promise<Course> {
    const payload: Record<string, any> = { ...updates };
    const saveCurriculum = Array.isArray(updates.sections)
      ? await prepareCurriculumUpdate(apiClient, id, updates.sections)
      : null;
    // Never send nested sections to the course PATCH endpoint on an existing course.
    delete payload.sections;
    if (updates.approval_status && !updates.status) {
      const mappedStatus = approvalToCourseStatus(updates.approval_status);
      if (mappedStatus) payload.status = mappedStatus;
      delete payload.approval_status;
    }
    if ('thumbnail' in payload) {
      payload.thumbnail_url = payload.thumbnail || '';
      delete payload.thumbnail;
    }
    const res = await apiClient.patch(`/api/admin/courses/${id}/`, payload);
    if (saveCurriculum) {
      try {
        await saveCurriculum();
      } catch (cause) {
        throw new Error('Some course changes may have been saved. Reload the course and review its curriculum before retrying.', { cause });
      }
      const refreshed = await apiClient.get(`/api/admin/courses/${id}/`);
      return normalizeAdminCourse(refreshed.data);
    }
    return normalizeAdminCourse(res.data);
  },

  async deleteCourse(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/api/admin/courses/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  // Media & File Uploads (Video, PPT, PDF, Documents)
  async uploadFile(file: File, folder?: string): Promise<{
    success: boolean;
    url: string;
    full_url: string;
    filename: string;
    size: number;
    file_type: 'video' | 'pdf' | 'ppt' | 'image' | 'file';
  }> {
    const formData = new FormData();
    formData.append('file', file);
    if (folder) {
      formData.append('folder', folder);
    }
    const res = await apiClient.post('/api/admin/upload/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 0,
    });
    return res.data;
  },

  // Course Sections & Lessons
  async getSections(courseId?: number): Promise<CourseSection[]> {
    try {
      const scope = getCurrentRoleScope();
      if (scope === 'staff' && courseId) {
        const course = await api.getCourseById(courseId);
        return course?.sections || [];
      }
      if (scope === 'student' && courseId) {
        const course = await api.getCourseById(courseId);
        return course?.sections || [];
      }
      const params = courseId ? { course: courseId } : {};
      const res = await apiClient.get('/api/admin/sections/', { params });
      return safeArray<CourseSection>(res.data);
    } catch {
      return [];
    }
  },

  async createSection(data: Partial<CourseSection>): Promise<CourseSection | null> {
    try {
      const res = await apiClient.post('/api/admin/sections/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async updateSection(id: number, data: Partial<CourseSection>): Promise<CourseSection | null> {
    try {
      const res = await apiClient.patch(`/api/admin/sections/${id}/`, data);
      return res.data;
    } catch {
      return null;
    }
  },

  async deleteSection(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/api/admin/sections/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  async getLessons(params?: { section?: number; course?: number }): Promise<CourseLesson[]> {
    const scope = getCurrentRoleScope();
    const endpoint = scope === 'staff' ? '/api/staff/lessons/' : scope === 'student' ? '/api/student/lessons/' : '/api/admin/lessons/';
    const { items } = await fetchAllPages(apiClient, endpoint, params as Record<string, unknown> | undefined);
    return items as CourseLesson[];
  },

  async getLessonById(id: number | string): Promise<CourseLesson | null> {
    const scope = getCurrentRoleScope();
    const endpoint = scope === 'staff' ? `/api/staff/lessons/${id}/` : scope === 'student' ? `/api/student/lessons/${id}/` : `/api/admin/lessons/${id}/`;
    const res = await apiClient.get(endpoint);
    return res.data || null;
  },

  async createLesson(data: Partial<CourseLesson> & { section?: number; content_url?: string; position?: number }): Promise<CourseLesson> {
    const scope = getCurrentRoleScope();
    const endpoint = scope === 'staff' ? '/api/staff/lessons/' : '/api/admin/lessons/';
    const res = await apiClient.post(endpoint, data);
    return res.data;
  },

  async updateLesson(id: number, data: Partial<CourseLesson> & { section?: number; content_url?: string; position?: number }): Promise<CourseLesson> {
    const scope = getCurrentRoleScope();
    const endpoint = scope === 'staff' ? `/api/staff/lessons/${id}/` : `/api/admin/lessons/${id}/`;
    const res = await apiClient.patch(endpoint, data);
    return res.data;
  },

  async deleteLesson(id: number): Promise<boolean> {
    const scope = getCurrentRoleScope();
    const endpoint = scope === 'staff' ? `/api/staff/lessons/${id}/` : `/api/admin/lessons/${id}/`;
    await apiClient.delete(endpoint);
    return true;
  },

  // Student Dashboard
  async getStudentDashboard(options: { throwOnError?: boolean } = {}): Promise<StudentDashboardData> {
    try {
      const res = await apiClient.get('/api/student/dashboard/');
      const data = res.data;
      const courseMap = new Map<number, Course>();
      for (const enrollment of safeArray<any>(data.enrollments)) {
        if (enrollment.course_details) {
          const course = normalizeAdminCourse(enrollment.course_details);
          courseMap.set(course.id, course);
        }
      }
      return {
        user: data.user || null,
        stats: {
          total_enrolled: Number(data.stats?.total_enrolled) || 0,
          in_progress: Number(data.stats?.in_progress) || 0,
          completed: Number(data.stats?.completed) || 0,
          certificates_count: Number(data.stats?.certificates_count) || 0,
          live_classes_count: Number(data.stats?.live_classes_count) || 0,
          average_progress: Number(data.stats?.average_progress) || 0,
          completed_lessons_count: Number(data.stats?.completed_lessons_count) || 0,
          study_hours: Number(data.stats?.study_hours) || 0,
          streak_days: Number(data.stats?.streak_days) || 0,
          weekly_study_hours: Number(data.stats?.weekly_study_hours) || 0,
        },
        weekly_activity: safeArray<WeeklyActivityDay>(data.weekly_activity),
        recent_course: data.recent_course
          ? normalizeAdminEnrollment(data.recent_course, undefined, courseMap)
          : null,
        enrollments: safeArray<Enrollment>(data.enrollments).map((item: any) =>
          normalizeAdminEnrollment(item, undefined, courseMap)
        ),
        upcoming_live_classes: safeArray<any>(data.upcoming_live_classes).map((item) => normalizeAdminLiveSession(item, courseMap)),
        certificates: safeArray<any>(data.certificates).map((item) => ({
          ...normalizeAdminCertificate(item, undefined, courseMap),
          student_name: [data.user?.first_name, data.user?.last_name].filter(Boolean).join(' ') || data.user?.email || 'Student',
        })),
        pending_course_requests: Number(data.pending_course_requests) || 0,
        referrals_count: Number(data.referrals_count) || 0,
        star_balance: Number(data.star_balance) || 0,
        unread_notifications: Number(data.unread_notifications) || 0,
        reward_tier: data.reward_tier || null,
        next_reward_tier: data.next_reward_tier || null,
        stars_to_next_tier: Number(data.stars_to_next_tier) || 0,
      };
    } catch (err) {
      if (options.throwOnError) throw err;
      // Graceful fallback to individual endpoints
      const [enrList, lcList, certList] = await Promise.all([
        api.getEnrollments(),
        api.getLiveClasses(),
        api.getCertificates(),
      ]);
      const registeredLc = lcList.filter((l) => l.is_registered);
      const completed = enrList.filter((e) => e.progress_percentage >= 100).length;
      const inProg = enrList.length - completed;
      const avgProg =
        enrList.length > 0
          ? Math.round(
              enrList.reduce((acc, e) => acc + (Number(e.progress_percentage) || 0), 0) /
                enrList.length
            )
          : 0;

      return {
        user: null,
        stats: {
          total_enrolled: enrList.length,
          in_progress: inProg,
          completed,
          certificates_count: certList.length,
          live_classes_count: registeredLc.length,
          average_progress: avgProg,
          completed_lessons_count: 0,
          study_hours: 0,
        },
        recent_course: enrList.find((e) => e.progress_percentage < 100) || enrList[0] || null,
        enrollments: enrList,
        upcoming_live_classes: registeredLc,
        certificates: certList,
      };
    }
  },

  async getStudentCourseRequests(): Promise<Array<{ id: number; course_id: number; message: string; status: string; decision_reason?: string; created_at: string }>> {
    try {
      const res = await apiClient.get('/api/student/queries/');
      return safeArray(res.data);
    } catch {
      return [];
    }
  },

  async createStudentCourseRequest(courseId: number, message: string): Promise<void> {
    await apiClient.post('/api/student/queries/', { course: courseId, subject: 'Course access request', message });
  },

  async getLessonQandA(courseId: number, lessonId: number): Promise<any[]> {
    const res = await apiClient.get('/api/student/queries/', { params: { course: courseId, lesson: lessonId } });
    return safeArray(res.data);
  },

  async createLessonQuestion(courseId: number, lessonId: number, subject: string, description: string): Promise<any> {
    const res = await apiClient.post('/api/student/queries/', { course: courseId, lesson: lessonId, subject, description });
    return res.data;
  },

  async replyToLessonQuestion(queryId: number, message: string): Promise<any> {
    const res = await apiClient.post(`/api/student/queries/${queryId}/reply/`, { message });
    return res.data;
  },

  async getStaffLessonQuestions(): Promise<any[]> {
    const { items } = await fetchAllPages(apiClient, '/api/staff/queries/');
    return items;
  },

  async replyToStaffLessonQuestion(queryId: number, message: string): Promise<any> {
    const res = await apiClient.post(`/api/staff/queries/${queryId}/reply/`, { message });
    return res.data;
  },

  async updateStaffLessonQuestion(queryId: number, data: Record<string, unknown>): Promise<any> {
    const res = await apiClient.patch(`/api/staff/queries/${queryId}/`, data);
    return res.data;
  },

  async getStudentRewards(): Promise<{ star_balance: number; is_premium: boolean; current_tier: any; next_tier: any; stars_to_next_tier: number }> {
    try {
      const res = await apiClient.get('/api/student/rewards/');
      return res.data;
    } catch {
      return { star_balance: 0, is_premium: false, current_tier: null, next_tier: null, stars_to_next_tier: 0 };
    }
  },

  async getStudentStarHistory(): Promise<{ balance: number; transactions: Array<{ id: number; points_delta: number; transaction_type: string; source: string; description: string; created_at: string }> }> {
    const [history, dashboard] = await Promise.all([
      fetchAllPages(apiClient, '/api/student/rewards/'),
      api.getStudentDashboard({ throwOnError: true }),
    ]);
    return {
      balance: dashboard.star_balance || 0,
      transactions: history.items.map((item) => ({
        id: item.id,
        points_delta: item.transaction_type === 'credit'
          ? Math.abs(Number(item.points) || 0)
          : item.transaction_type === 'debit' || item.transaction_type === 'reversal'
            ? -Math.abs(Number(item.points) || 0)
            : Number(item.points) || 0,
        transaction_type: item.transaction_type,
        source: '',
        description: item.description || '',
        created_at: item.created_at,
      })).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    };
  },

  // Student Progress Telemetry
  async getStudentProgress(options: { throwOnError?: boolean } = {}): Promise<StudentProgressData> {
    try {
      const [dashboard, lessonProgress] = await Promise.all([
        api.getStudentDashboard({ throwOnError: true }),
        api.getLessonProgress({ throwOnError: true }),
      ]);
      const completedIds = new Set(lessonProgress.filter((p) => p.is_completed).map((p) => Number(p.lesson)));
      const activity = dashboard.weekly_activity || [];
      const maxHours = Math.max(1, ...activity.map((day) => Number(day.hours) || 0));
      return {
        stats: { ...dashboard.stats, streak_days: dashboard.stats.streak_days || 0, weekly_study_hours: dashboard.stats.weekly_study_hours || 0 },
        weekly_activity: activity.map((day) => ({
          ...day,
          hours: Number(day.hours) || 0,
          height: `${Math.max(4, (Number(day.hours) || 0) / maxHours * 100)}%`,
        })),
        course_progress: dashboard.enrollments.filter((e) => Boolean(e.course)).map((e) => {
          const lessons = (e.course.sections || []).flatMap((section) => section.lessons || []);
          return {
            enrollment_id: e.id,
            course_id: e.course.id,
            course_title: e.course.title,
            course_slug: e.course.slug || '',
            course_thumbnail: e.course.thumbnail || '',
            category_name: e.course.category?.name || 'General',
            enrolled_at: e.enrolled_at,
            progress_percentage: Number(e.progress_percentage) || 0,
            status: e.status,
            total_lessons: lessons.length,
            completed_lessons: lessons.filter((lesson) => completedIds.has(lesson.id)).length,
            first_lesson_id: lessons.find((lesson) => !completedIds.has(lesson.id))?.id || lessons[0]?.id || null,
            last_accessed_at: null,
            has_certificate: dashboard.certificates.some((c) => Number((c as any).course_id ?? (c as any).course) === e.course.id),
          };
        }),
      };
    } catch (err) {
      if (options.throwOnError) throw err;
      throw err;
    }
  },

  // Enrollments
  async getEnrollments(params?: {
    tab?: 'all' | 'in_progress' | 'completed' | string;
    course?: number | string;
    course_id?: number | string;
    status?: string;
    search?: string;
  }, options: { throwOnError?: boolean } = {}): Promise<Enrollment[]> {
    try {
      const page = await api.getEnrollmentsPaginated({
        page: 1,
        page_size: 200,
        tab: params?.tab,
        course_id: params?.course_id ?? params?.course,
        status: params?.status,
        search: params?.search,
      });
      return page.results;
    } catch (err) {
      if (options.throwOnError) throw err;
      return [];
    }
  },

  async getEnrollmentsPaginated(params?: {
    page?: number;
    page_size?: number;
    tab?: 'all' | 'in_progress' | 'completed' | string;
    course_id?: number | string;
    status?: string;
    search?: string;
    sort_by?: string;
    include_stats?: boolean;
  }): Promise<EnrollmentsPage> {
    const scope = getCurrentRoleScope();
    const isStaff = scope === 'staff';
    const isStudent = scope === 'student';
    const [enrollRes, usersRes, coursesRes, progressRes] = await Promise.all([
      fetchAllPages(apiClient, isStudent ? '/api/student/enrollments/' : isStaff ? '/api/staff/enrollments/' : '/api/admin/enrollments/'),
      isStudent
        ? Promise.resolve({ items: [], totalCount: 0 })
        : fetchAllPages(apiClient, isStaff ? '/api/staff/students/' : '/api/admin/users/').catch(() => ({ items: [], totalCount: 0 })),
      fetchAllPages(apiClient, isStudent ? '/api/student/courses/' : isStaff ? '/api/staff/courses/' : '/api/admin/courses/').catch(() => ({ items: [], totalCount: 0 })),
      scope === 'admin'
        ? fetchAllPages(apiClient, '/api/admin/course-progress/').catch(() => ({ items: [], totalCount: 0 }))
        : Promise.resolve({ items: [], totalCount: 0 }),
    ]);

    const userMap = new Map<number, User>(usersRes.items.map((u) => [u.id, normalizeAdminUser(u)]));
    const courseMap = new Map<number, Course>(coursesRes.items.map((c) => [c.id, normalizeAdminCourse(c, undefined, userMap)]));
    const progressMap = new Map<string, number>();
    for (const p of progressRes.items) {
      progressMap.set(`${p.student}:${p.course}`, Number(p.progress_percent) || 0);
    }

    const allEnrollments = enrollRes.items.map((item) =>
      normalizeAdminEnrollment(item, userMap, courseMap, progressMap)
    );

    const search = (params?.search || '').trim().toLowerCase();
    let filtered = allEnrollments.filter((e) => {
      if (params?.status && params.status !== 'all' && e.status !== params.status) return false;
      if (params?.course_id && String(params.course_id) !== 'all' && String(e.course?.id) !== String(params.course_id)) {
        return false;
      }
      if (params?.tab === 'completed' && e.status !== 'completed') return false;
      if (params?.tab === 'in_progress' && e.status !== 'active') return false;
      if (search) {
        const hay = `${e.student_name || ''} ${e.student_email || ''} ${e.course?.title || ''} ${e.student_id || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (params?.sort_by === 'oldest') {
      filtered = [...filtered].sort((a, b) => new Date(a.enrolled_at || 0).getTime() - new Date(b.enrolled_at || 0).getTime());
    } else if (params?.sort_by === 'progress-high') {
      filtered = [...filtered].sort((a, b) => (b.progress_percentage || 0) - (a.progress_percentage || 0));
    } else if (params?.sort_by === 'progress-low') {
      filtered = [...filtered].sort((a, b) => (a.progress_percentage || 0) - (b.progress_percentage || 0));
    } else if (params?.sort_by === 'student') {
      filtered = [...filtered].sort((a, b) => (a.student_name || '').localeCompare(b.student_name || ''));
    } else {
      filtered = [...filtered].sort((a, b) => new Date(b.enrolled_at || 0).getTime() - new Date(a.enrolled_at || 0).getTime());
    }

    const page = Math.max(1, params?.page || 1);
    const pageSize = Math.max(1, params?.page_size || 10);
    const start = (page - 1) * pageSize;
    const avgProgress =
      allEnrollments.length > 0
        ? Math.round(allEnrollments.reduce((sum, e) => sum + (e.progress_percentage || 0), 0) / allEnrollments.length)
        : 0;

    return {
      count: filtered.length,
      next: start + pageSize < filtered.length ? String(page + 1) : null,
      previous: page > 1 ? String(page - 1) : null,
      results: filtered.slice(start, start + pageSize),
      stats: {
        total_count: allEnrollments.length,
        active_count: allEnrollments.filter((e) => e.status === 'active').length,
        completed_count: allEnrollments.filter((e) => e.status === 'completed').length,
        cancelled_count: allEnrollments.filter((e) => e.status === 'cancelled').length,
        avg_progress: avgProgress,
      },
    };
  },

  async getEnrollmentTabSummary(): Promise<{ all: number; in_progress: number; completed: number }> {
    try {
      const list = await api.getEnrollments();
      return {
        all: list.length,
        in_progress: list.filter((e) => e.status === 'active').length,
        completed: list.filter((e) => e.status === 'completed').length,
      };
    } catch {
      return { all: 0, in_progress: 0, completed: 0 };
    }
  },

  async checkEnrollment(courseId: number | string, options: { throwOnError?: boolean } = {}): Promise<{ is_enrolled: boolean; enrollment: Enrollment | null }> {
    try {
      const scope = getCurrentRoleScope();
      const endpoint = scope === 'student' ? '/api/student/enrollments/' : scope === 'staff' ? '/api/staff/enrollments/' : '/api/admin/enrollments/';
      const { items } = await fetchAllPages(apiClient, endpoint);
      const resolvedCourse = await api.getCourseById(courseId, { throwOnError: true });
      const match = items.find((e: any) => String(typeof e.course === 'number' ? e.course : e.course?.id) === String(resolvedCourse?.id ?? courseId) && e.status !== 'cancelled');
      if (match) {
        return {
          is_enrolled: true,
          enrollment: normalizeAdminEnrollment({ ...match, course_details: resolvedCourse }),
        };
      }
      return { is_enrolled: false, enrollment: null };
    } catch (err) {
      if (options.throwOnError) throw err;
      return { is_enrolled: false, enrollment: null };
    }
  },

  async requestCourseEnrollment(courseId: number, message = ''): Promise<{ id: number; status: string; detail: string }> {
    const res = await apiClient.post('/api/student/enrollment-requests/', {
      course_id: courseId,
      message,
    });
    return res.data;
  },

  async enroll(courseId: number, studentId?: number): Promise<Enrollment> {
    const currentUser = getStoredUser<User>();
    const payload: { course: number; student: number } = {
      course: courseId,
      student: studentId || currentUser?.id || 0,
    };
    const endpoint = getCurrentRoleScope() === 'staff' ? '/api/staff/enrollments/' : '/api/admin/enrollments/';
    const res = await apiClient.post(endpoint, payload);
    return normalizeAdminEnrollment(res.data);
  },

  async getLessonProgress(options: { throwOnError?: boolean } = {}): Promise<Array<{ id: number; lesson: number; is_completed: boolean; watched_seconds: number; last_position_seconds: number }>> {
    try {
      const endpoint = getCurrentRoleScope() === 'student' ? '/api/student/progress/' : '/api/admin/lesson-progress/';
      const { items } = await fetchAllPages(apiClient, endpoint);
      return items.map((p: any) => ({
        id: p.id,
        lesson: p.lesson,
        is_completed: p.status === 'completed' || Boolean(p.is_completed),
        watched_seconds: Number(p.watched_seconds) || 0,
        last_position_seconds: Number(p.last_position_seconds) || 0,
      }));
    } catch (err) {
      if (options.throwOnError) throw err;
      return [];
    }
  },

  async trackLessonWatch(payload: {
    lesson_id: number;
    delta_seconds?: number;
    last_position_seconds?: number;
    duration_seconds?: number;
    completed?: boolean;
  }): Promise<{
    lesson: number;
    watched_seconds: number;
    last_position_seconds: number;
    duration_seconds: number;
    completed: boolean;
    newProgress: number | null;
  } | null> {
    try {
      const res = await apiClient.post('/api/student/progress/track/', payload);
      return res.data;
    } catch {
      return null;
    }
  },

  async toggleLessonComplete(
    enrollmentId?: number | null,
    lessonId?: number,
    extra?: { delta_seconds?: number; last_position_seconds?: number; duration_seconds?: number }
  ): Promise<{ completed: boolean; newProgress: number }> {
    try {
      const res = await apiClient.post(`/api/student/progress/toggle/`, {
        enrollment_id: enrollmentId,
        lesson_id: lessonId,
        ...(extra || {}),
      });
      return res.data;
    } catch (err) {
      throw err;
    }
  },

  async revokeEnrollment(id: number): Promise<boolean> {
    try {
      const endpoint = getCurrentRoleScope() === 'staff' ? `/api/staff/enrollments/${id}/` : `/api/admin/enrollments/${id}/`;
      await apiClient.patch(endpoint, { status: 'cancelled' });
      return true;
    } catch {
      return false;
    }
  },

  async resetEnrollmentProgress(id: number): Promise<boolean> {
    try {
      const endpoint = getCurrentRoleScope() === 'staff' ? `/api/staff/enrollments/${id}/` : `/api/admin/enrollments/${id}/`;
      await apiClient.patch(endpoint, { status: 'active', completed_at: null });
      return true;
    } catch {
      return false;
    }
  },

  async reactivateEnrollment(id: number): Promise<boolean> {
    try {
      const endpoint = getCurrentRoleScope() === 'staff' ? `/api/staff/enrollments/${id}/` : `/api/admin/enrollments/${id}/`;
      await apiClient.patch(endpoint, { status: 'active' });
      return true;
    } catch {
      return false;
    }
  },

  async deleteEnrollment(id: number): Promise<boolean> {
    try {
      const endpoint = getCurrentRoleScope() === 'staff' ? `/api/staff/enrollments/${id}/` : `/api/admin/enrollments/${id}/`;
      await apiClient.delete(endpoint);
      return true;
    } catch {
      return false;
    }
  },

  // Quizzes
  async getQuizzes(options: { throwOnError?: boolean } = {}): Promise<Quiz[]> {
    try {
      const scope = getCurrentRoleScope();
      if (scope === 'student') {
        const [quizRes, coursesRes] = await Promise.all([
          fetchAllPages(apiClient, '/api/student/quizzes/'),
          fetchAllPages(apiClient, '/api/student/courses/').catch(() => ({ items: [], totalCount: 0 })),
        ]);
        const courseMap = new Map<number, Course>(coursesRes.items.map((c) => [c.id, normalizeAdminCourse(c)]));
        return quizRes.items.map((q) => {
          const quiz = normalizeAdminQuiz(q, courseMap);
          return {
            ...quiz,
            questions: quiz.questions.map((question) => ({
              ...question,
              question_type: (question.question_type as string) === 'multiple' ? 'multiple_select'
                : (question.question_type as string) === 'short' ? 'short_answer'
                : (question.question_type as string) === 'single' ? 'mcq' : question.question_type,
            })),
          };
        });
      }
      const isStaff = scope === 'staff';
      const [quizRes, coursesRes, qRes, optRes] = await Promise.all([
        fetchAllPages(apiClient, isStaff ? '/api/staff/quizzes/' : '/api/admin/quizzes/'),
        fetchAllPages(apiClient, isStaff ? '/api/staff/courses/' : '/api/admin/courses/').catch(() => ({ items: [], totalCount: 0 })),
        fetchAllPages(apiClient, isStaff ? '/api/staff/quiz-questions/' : '/api/admin/quiz-questions/').catch(() => ({ items: [], totalCount: 0 })),
        fetchAllPages(apiClient, isStaff ? '/api/staff/quiz-options/' : '/api/admin/quiz-options/').catch(() => ({ items: [], totalCount: 0 })),
      ]);
      const courseMap = new Map<number, Course>(coursesRes.items.map((c) => [c.id, normalizeAdminCourse(c)]));
      const optsByQ = new Map<number, any[]>();
      for (const o of optRes.items) {
        const list = optsByQ.get(o.question) || [];
        list.push(o);
        optsByQ.set(o.question, list);
      }
      const qsByQuiz = new Map<number, any[]>();
      for (const q of qRes.items) {
        const list = qsByQuiz.get(q.quiz) || [];
        list.push({
          ...q,
          marks: Number(q.points ?? q.marks) || 1,
          options: optsByQ.get(q.id) || [],
        });
        qsByQuiz.set(q.quiz, list);
      }
      return quizRes.items.map((q) => normalizeAdminQuiz(q, courseMap, qsByQuiz));
    } catch (err) {
      if (options.throwOnError) throw err;
      return [];
    }
  },

  async getQuiz(id: number): Promise<Quiz | null> {
    try {
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/quizzes' : '/api/admin/quizzes';
      const res = await apiClient.get(`${base}/${id}/`);
      if (!res.data) return null;
      return normalizeAdminQuiz(res.data);
    } catch {
      return null;
    }
  },

  async createQuiz(data: Partial<Quiz> & { course?: number }): Promise<Quiz | null> {
    try {
      const currentUser = getStoredUser<User>();
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/quizzes/' : '/api/admin/quizzes/';
      const payload: Record<string, any> = {
        course: data.course ?? data.course_id,
        title: data.title,
        description: data.description || '',
        pass_percentage: data.pass_percentage ?? 50,
        time_limit_seconds: (Number(data.duration_minutes) || 30) * 60,
        max_attempts: Number(data.attempts_allowed) || 0,
        is_published: true,
        created_by: currentUser?.id,
      };
      const res = await apiClient.post(base, payload);
      return normalizeAdminQuiz(res.data);
    } catch {
      return null;
    }
  },

  async updateQuiz(id: number, data: Partial<Quiz> & { course?: number }): Promise<Quiz | null> {
    try {
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/quizzes' : '/api/admin/quizzes';
      const payload: Record<string, any> = {};
      if (data.course !== undefined || data.course_id !== undefined) payload.course = data.course ?? data.course_id;
      if (data.title !== undefined) payload.title = data.title;
      if (data.description !== undefined) payload.description = data.description;
      if (data.pass_percentage !== undefined) payload.pass_percentage = data.pass_percentage;
      if (data.duration_minutes !== undefined) payload.time_limit_seconds = Number(data.duration_minutes) * 60;
      if (data.attempts_allowed !== undefined) payload.max_attempts = Number(data.attempts_allowed) || 0;
      const res = await apiClient.patch(`${base}/${id}/`, payload);
      return normalizeAdminQuiz(res.data);
    } catch {
      return null;
    }
  },

  async deleteQuiz(id: number): Promise<boolean> {
    try {
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/quizzes' : '/api/admin/quizzes';
      await apiClient.delete(`${base}/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  async uploadQuizQuestions(quizId: number, file: File, replaceExisting = false): Promise<any> {
    try {
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/quizzes' : '/api/admin/quizzes';
      const formData = new FormData();
      formData.append('file', file);
      formData.append('replace_existing', String(replaceExisting));
      const res = await apiClient.post(`${base}/${quizId}/upload-questions/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || 'Failed to upload questions file' };
    }
  },

  async parseQuizQuestionsDocument(file: File): Promise<any> {
    try {
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/quizzes' : '/api/admin/quizzes';
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiClient.post(`${base}/parse-document/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    } catch (err: any) {
      return { error: err?.response?.data?.error || 'Failed to parse questions document' };
    }
  },

  async batchSaveQuizQuestions(quizId: number, questions: any[], replaceExisting = false): Promise<any> {
    try {
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/quizzes' : '/api/admin/quizzes';
      const res = await apiClient.post(`${base}/${quizId}/batch-save-questions/`, {
        questions,
        replace_existing: replaceExisting,
      });
      return res.data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || 'Failed to save questions' };
    }
  },

  async submitQuiz(quizId: number, answers: Record<number, number | number[]>): Promise<any> {
    try {
      const scope = getCurrentRoleScope();
      const endpoint = scope === 'student'
        ? `/api/student/quizzes/${quizId}/submit/`
        : scope === 'staff'
          ? `/api/staff/quizzes/${quizId}/submit/`
          : `/api/admin/quizzes/${quizId}/submit/`;
      const res = await apiClient.post(endpoint, { answers });
      return res.data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || 'Failed to submit quiz' };
    }
  },

  async downloadQuizTemplate(format: 'docx' | 'txt' = 'docx'): Promise<Blob | null> {
    try {
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/quizzes' : '/api/admin/quizzes';
      const res = await apiClient.get(`${base}/sample-template/`, {
        params: { file_format: format },
        responseType: 'blob',
      });
      return res.data;
    } catch {
      return null;
    }
  },

  async getQuizAttempts(quizId: number): Promise<Array<{
    id: number;
    student_id: number;
    student_name: string;
    student_email: string;
    attempt_number: number;
    status: string;
    score: number;
    percentage: number;
    passed: boolean;
    submitted_at: string | null;
  }>> {
    try {
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/quizzes' : '/api/admin/quizzes';
      const res = await apiClient.get(`${base}/${quizId}/attempts/`);
      return Array.isArray(res.data?.attempts) ? res.data.attempts : [];
    } catch {
      return [];
    }
  },

  async deleteQuizAttempt(attemptId: number): Promise<boolean> {
    try {
      await apiClient.delete(`/api/admin/quiz-attempts/${attemptId}/`);
      return true;
    } catch (err) {
      console.error('Failed to delete quiz attempt:', err);
      return false;
    }
  },

  // Live Classes & Zoom Meeting API Integration
  async getZoomIntegrationStatus(): Promise<ZoomIntegrationStatus | null> {
    try {
      const endpoint = getCurrentRoleScope() === 'staff'
        ? '/api/staff/live-sessions/zoom-status/'
        : '/api/admin/live-sessions/zoom-status/';
      const res = await apiClient.get(endpoint);
      return res.data;
    } catch {
      return null;
    }
  },

  async getLiveClasses(
    params?: { status?: string; provider?: string; course?: string | number },
    options: { throwOnError?: boolean } = {}
  ): Promise<LiveClass[]> {
    try {
      const page = await api.getLiveClassesPaginated({
        page: 1,
        page_size: 200,
        status: params?.status,
        provider: params?.provider,
        course: params?.course,
      });
      return page.results;
    } catch (err) {
      if (options.throwOnError) throw err;
      return [];
    }
  },

  async getLiveClassesPaginated(params?: {
    page?: number;
    page_size?: number;
    status?: string;
    provider?: string;
    course?: string | number;
    search?: string;
    sort_by?: string;
    include_stats?: boolean;
  }): Promise<LiveClassesPage> {
    const scope = getCurrentRoleScope();
    const isStaff = scope === 'staff';
    const isStudent = scope === 'student';
    const sessionsEndpoint = isStaff ? '/api/staff/live-sessions/' : isStudent ? '/api/student/live-sessions/' : '/api/admin/live-sessions/';
    const coursesEndpoint = isStaff ? '/api/staff/courses/' : isStudent ? '/api/student/courses/' : '/api/admin/courses/';
    const [sessionsRes, coursesRes, usersRes, regsRes] = await Promise.all([
      fetchAllPages(apiClient, sessionsEndpoint),
      fetchAllPages(apiClient, coursesEndpoint).catch(() => ({ items: [], totalCount: 0 })),
      isStudent
        ? Promise.resolve({ items: [], totalCount: 0 })
        : fetchAllPages(apiClient, isStaff ? '/api/staff/students/' : '/api/admin/users/').catch(() => ({ items: [], totalCount: 0 })),
      scope === 'admin'
        ? fetchAllPages(apiClient, '/api/admin/live-registrations/').catch(() => ({ items: [], totalCount: 0 }))
        : Promise.resolve({ items: [], totalCount: 0 }),
    ]);

    const userMap = new Map<number, User>(usersRes.items.map((u) => [u.id, normalizeAdminUser(u)]));
    const courseMap = new Map<number, Course>(coursesRes.items.map((c) => [c.id, normalizeAdminCourse(c, undefined, userMap)]));
    const regCountMap = new Map<number, number>();
    for (const r of regsRes.items) {
      regCountMap.set(r.session, (regCountMap.get(r.session) || 0) + 1);
    }

    const allSessions = sessionsRes.items.map((s) => normalizeAdminLiveSession(s, courseMap, userMap, regCountMap));
    const search = (params?.search || '').trim().toLowerCase();
    let filtered = allSessions.filter((s) => {
      if (params?.status && params.status !== 'all' && s.status !== params.status) return false;
      if (params?.provider && params.provider !== 'all' && s.meeting_provider !== params.provider) return false;
      if (params?.course && String(params.course) !== 'all' && String(s.course_id) !== String(params.course)) return false;
      if (search) {
        const hay = `${s.title} ${s.course_title || ''} ${s.instructor_name || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (params?.sort_by === 'start_desc') {
      filtered = [...filtered].sort((a, b) => new Date(b.scheduled_start).getTime() - new Date(a.scheduled_start).getTime());
    } else if (params?.sort_by === 'attendees_desc') {
      filtered = [...filtered].sort((a, b) => (b.participants_count || 0) - (a.participants_count || 0));
    } else if (params?.sort_by === 'title_asc') {
      filtered = [...filtered].sort((a, b) => a.title.localeCompare(b.title));
    } else {
      filtered = [...filtered].sort((a, b) => new Date(a.scheduled_start).getTime() - new Date(b.scheduled_start).getTime());
    }

    const page = Math.max(1, params?.page || 1);
    const pageSize = Math.max(1, params?.page_size || 8);
    const start = (page - 1) * pageSize;
    const completedCount = allSessions.filter((s) => s.status === 'completed').length;

    return {
      count: filtered.length,
      next: start + pageSize < filtered.length ? String(page + 1) : null,
      previous: page > 1 ? String(page - 1) : null,
      results: filtered.slice(start, start + pageSize),
      stats: {
        total_count: allSessions.length,
        live_count: allSessions.filter((s) => s.status === 'live').length,
        upcoming_count: allSessions.filter((s) => s.status === 'scheduled').length,
        completed_count: completedCount,
        cancelled_count: allSessions.filter((s) => s.status === 'cancelled').length,
        total_attendees: allSessions.reduce((sum, s) => sum + (s.participants_count || 0), 0),
        completion_rate: allSessions.length > 0 ? Math.round((completedCount / allSessions.length) * 100) : 100,
      },
    };
  },

  async toggleRegisterLiveClass(id: number, studentId?: number): Promise<LiveClass | null> {
    try {
      const payload = studentId ? { student_id: studentId } : {};
      const res = await apiClient.post(`/staff/live-classes/live-classes/${id}/register/`, payload);
      return res.data;
    } catch {
      return null;
    }
  },

  async createLiveClass(
    data: Partial<LiveClass> & { course?: number; instructor?: number; auto_create_zoom?: boolean }
  ): Promise<LiveClass | null> {
    try {
      const currentUser = getStoredUser<User>();
      const payload: Record<string, any> = {
        course: data.course ?? data.course_id ?? null,
        title: data.title,
        description: data.description || '',
        host: data.instructor ?? data.instructor_id ?? currentUser?.id,
        join_url: data.meeting_url || '',
        starts_at: data.scheduled_start,
        ends_at: data.scheduled_end || data.scheduled_start,
        timezone_name: (data as any).timezone || 'UTC',
        recording_url: data.recording_url || '',
        status: data.status || 'scheduled',
      };
      const endpoint = getCurrentRoleScope() === 'staff' ? '/api/staff/live-sessions/' : '/api/admin/live-sessions/';
      const res = await apiClient.post(endpoint, payload);
      return normalizeAdminLiveSession(res.data);
    } catch (err: any) {
      if (err?.response?.data?.detail) {
        throw new Error(err.response.data.detail);
      }
      return null;
    }
  },

  async updateLiveClass(id: number, data: Partial<LiveClass> & { course?: number; instructor?: number }): Promise<LiveClass | null> {
    try {
      const payload: Record<string, any> = {};
      if (data.course !== undefined || data.course_id !== undefined) payload.course = data.course ?? data.course_id ?? null;
      if (data.title !== undefined) payload.title = data.title;
      if (data.description !== undefined) payload.description = data.description;
      if (data.instructor !== undefined || data.instructor_id !== undefined) payload.host = data.instructor ?? data.instructor_id;
      if (data.meeting_url !== undefined) payload.join_url = data.meeting_url;
      if (data.scheduled_start !== undefined) payload.starts_at = data.scheduled_start;
      if (data.scheduled_end !== undefined) payload.ends_at = data.scheduled_end;
      if (data.recording_url !== undefined) payload.recording_url = data.recording_url;
      if (data.status !== undefined) payload.status = data.status;
      const endpoint = getCurrentRoleScope() === 'staff' ? `/api/staff/live-sessions/${id}/` : `/api/admin/live-sessions/${id}/`;
      const res = await apiClient.patch(endpoint, payload);
      return normalizeAdminLiveSession(res.data);
    } catch {
      return null;
    }
  },

  async deleteLiveClass(id: number): Promise<boolean> {
    try {
      const endpoint = getCurrentRoleScope() === 'staff' ? `/api/staff/live-sessions/${id}/` : `/api/admin/live-sessions/${id}/`;
      await apiClient.delete(endpoint);
      return true;
    } catch {
      return false;
    }
  },

  async startLiveClass(
    id: number,
    markLive = true
  ): Promise<{ id: number; zoom_meeting_id?: string | null; start_url: string; join_url: string; meeting_password?: string; status: string } | null> {
    try {
      const endpoint = getCurrentRoleScope() === 'staff'
        ? `/api/staff/live-sessions/${id}/start/`
        : `/api/admin/live-sessions/${id}/start/`;
      const res = await apiClient.post(endpoint, { mark_live: markLive });
      return res.data;
    } catch {
      return null;
    }
  },

  async endLiveClass(id: number): Promise<(LiveClass & { zoom_ended?: boolean; zoom_message?: string }) | null> {
    try {
      const endpoint = getCurrentRoleScope() === 'staff'
        ? `/api/staff/live-sessions/${id}/end/`
        : `/api/admin/live-sessions/${id}/end/`;
      const res = await apiClient.post(endpoint);
      return res.data;
    } catch {
      return null;
    }
  },

  async joinLiveClass(
    id: number
  ): Promise<{ id: number; zoom_meeting_id?: string | null; join_url: string; meeting_password?: string; status: string; can_join: boolean }> {
    const scope = getCurrentRoleScope();
    const endpoint = scope === 'staff'
      ? `/api/staff/live-sessions/${id}/join/`
      : scope === 'admin'
        ? `/api/admin/live-sessions/${id}/join/`
        : `/api/student/live-sessions/`;
    if (scope === 'student') {
      const { items } = await fetchAllPages(apiClient, endpoint);
      const match = items.find((s: any) => String(s.id) === String(id));
      return {
        id,
        zoom_meeting_id: match?.zoom_meeting_id || null,
        join_url: match?.join_url || '',
        status: match?.status || 'scheduled',
        can_join: Boolean(match?.join_url),
      };
    }
    const res = await apiClient.post(endpoint);
    return res.data;
  },

  async getLiveClassParticipants(classId?: number, syncZoom = false): Promise<LiveClassParticipant[]> {
    try {
      if (classId) {
        const res = await apiClient.get(`/staff/live-classes/live-classes/${classId}/participants/`, {
          params: syncZoom ? { sync: 'true' } : undefined,
        });
        return safeArray<LiveClassParticipant>(res.data?.results || res.data);
      }
      const res = await apiClient.get('/staff/live-classes/live-class-participants/');
      return safeArray<LiveClassParticipant>(res.data);
    } catch {
      return [];
    }
  },

  async syncLiveClassParticipants(classId: number): Promise<{
    results: LiveClassParticipant[];
    attended_count: number;
    registered_count: number;
    synced_from_zoom: boolean;
    sync_error: string | null;
  }> {
    const res = await apiClient.get(`/staff/live-classes/live-classes/${classId}/participants/`, {
      params: { sync: 'true' },
    });
    return {
      results: safeArray<LiveClassParticipant>(res.data?.results || res.data),
      attended_count: Number(res.data?.attended_count) || 0,
      registered_count: Number(res.data?.registered_count) || 0,
      synced_from_zoom: Boolean(res.data?.synced_from_zoom),
      sync_error: res.data?.sync_error || null,
    };
  },

  async markLiveClassAttended(
    classId: number,
    payload: { student_id?: number; participant_name?: string; participant_email?: string; attendance_minutes?: number }
  ): Promise<{ participant: LiveClassParticipant; attended_count: number } | null> {
    try {
      const res = await apiClient.post(`/staff/live-classes/live-classes/${classId}/mark-attended/`, payload);
      return res.data;
    } catch {
      return null;
    }
  },

  async getLiveClassRecordings(
    classId: number,
    syncZoom = false
  ): Promise<{ recording_url: string; recordings: ZoomRecording[]; synced_from_zoom?: boolean; sync_error?: string | null } | null> {
    try {
      const res = await apiClient.get(`/staff/live-classes/live-classes/${classId}/recording/`, {
        params: syncZoom ? { sync: 'true' } : undefined,
      });
      return res.data;
    } catch {
      return null;
    }
  },

  async removeLiveClassRegistrant(classId: number, userId: number): Promise<boolean> {
    try {
      await apiClient.delete(`/staff/live-classes/live-classes/${classId}/registrants/${userId}/`);
      return true;
    } catch {
      return false;
    }
  },

  async submitLiveClassReport(classId: number, staffReport: string): Promise<LiveClass | null> {
    try {
      const res = await apiClient.post(`/staff/live-classes/live-classes/${classId}/submit-report/`, {
        staff_report: staffReport,
      });
      return res.data;
    } catch {
      return null;
    }
  },

  async getZoomWebhookLogs(): Promise<ZoomWebhookLog[]> {
    return [];
  },

  async cancelLiveClass(id: number): Promise<boolean> {
    try {
      const endpoint = getCurrentRoleScope() === 'staff' ? `/api/staff/live-sessions/${id}/` : `/api/admin/live-sessions/${id}/`;
      await apiClient.patch(endpoint, { status: 'cancelled' });
      return true;
    } catch {
      return false;
    }
  },

  // Certificates
  async getCertificates(options: { throwOnError?: boolean } = {}): Promise<Certificate[]> {
    try {
      const scope = getCurrentRoleScope();
      if (scope === 'student') {
        const [certsRes, coursesRes] = await Promise.all([
          fetchAllPages(apiClient, '/api/student/certificates/'),
          fetchAllPages(apiClient, '/api/student/courses/').catch(() => ({ items: [], totalCount: 0 })),
        ]);
        const courseMap = new Map<number, Course>(coursesRes.items.map((c) => [c.id, normalizeAdminCourse(c)]));
        const student = getStoredUser<User>();
        return certsRes.items.map((c) => ({
          ...normalizeAdminCertificate(c, undefined, courseMap),
          student_name: [student?.first_name, student?.last_name].filter(Boolean).join(' ') || student?.email || 'Student',
        }));
      }
      const [certsRes, usersRes, coursesRes] = await Promise.all([
        fetchAllPages(apiClient, '/api/admin/certificates/'),
        fetchAllPages(apiClient, '/api/admin/users/').catch(() => ({ items: [], totalCount: 0 })),
        fetchAllPages(apiClient, '/api/admin/courses/').catch(() => ({ items: [], totalCount: 0 })),
      ]);
      const userMap = new Map<number, User>(usersRes.items.map((u) => [u.id, normalizeAdminUser(u)]));
      const courseMap = new Map<number, Course>(coursesRes.items.map((c) => [c.id, normalizeAdminCourse(c, undefined, userMap)]));
      return certsRes.items.map((c) => normalizeAdminCertificate(c, userMap, courseMap));
    } catch (err) {
      if (options.throwOnError) throw err;
      return [];
    }
  },

  async claimCertificate(courseId: number): Promise<Certificate | null> {
    try {
      const res = await apiClient.post('/api/student/certificates/claim/', { course_id: courseId });
      return res.data;
    } catch {
      return null;
    }
  },

  async verifyCertificate(code: string): Promise<Certificate | null> {
    try {
      const base = getCurrentRoleScope() === 'student' ? '/api/student/certificates' : '/api/admin/certificates';
      const res = await apiClient.get(`${base}/verify/${encodeURIComponent(code)}/`);
      return res.data;
    } catch {
      return null;
    }
  },

  async getCertificateTemplates(): Promise<any[]> {
    try {
      const { items } = await fetchAllPages(apiClient, '/api/admin/certificate-templates/');
      return items;
    } catch {
      return [];
    }
  },

  async createCertificateTemplate(data: Record<string, any>): Promise<any | null> {
    try {
      const res = await apiClient.post('/api/admin/certificate-templates/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async updateCertificateTemplate(id: number, data: Record<string, any>): Promise<any | null> {
    try {
      const res = await apiClient.patch(`/api/admin/certificate-templates/${id}/`, data);
      return res.data;
    } catch {
      return null;
    }
  },

  async deleteCertificateTemplate(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/api/admin/certificate-templates/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  async approveCertificate(id: number): Promise<Certificate | null> {
    try {
      const res = await apiClient.patch(`/api/admin/certificates/${id}/`, { revoked_at: null, revoked_reason: '' });
      return normalizeAdminCertificate(res.data);
    } catch {
      return null;
    }
  },

  async rejectCertificate(id: number): Promise<Certificate | null> {
    try {
      const res = await apiClient.patch(`/api/admin/certificates/${id}/`, { revoked_at: new Date().toISOString() });
      return normalizeAdminCertificate(res.data);
    } catch {
      return null;
    }
  },

  // Assignments & Grading
  async getAssignments(params?: {
    course?: number | string;
    instructor?: number | string;
    search?: string;
    status?: string;
  }): Promise<Assignment[]> {
    try {
      const page = await api.getAssignmentsPaginated({
        page: 1,
        page_size: 200,
        course: params?.course,
        instructor: params?.instructor,
        search: params?.search,
        status: params?.status,
      });
      return page.results;
    } catch {
      return [];
    }
  },

  async getAssignmentsPaginated(params?: {
    page?: number;
    page_size?: number;
    course?: number | string;
    instructor?: number | string;
    search?: string;
    status?: string;
    sort_by?: string;
    include_stats?: boolean;
  }): Promise<AssignmentsPage> {
    const scope = getCurrentRoleScope();
    const isStaff = scope === 'staff';
    const isStudent = scope === 'student';
    const [assignRes, coursesRes, usersRes, subsRes] = await Promise.all([
      fetchAllPages(apiClient, isStudent ? '/api/student/assignments/' : isStaff ? '/api/staff/assignments/' : '/api/admin/assignments/'),
      fetchAllPages(apiClient, isStudent ? '/api/student/courses/' : isStaff ? '/api/staff/courses/' : '/api/admin/courses/').catch(() => ({ items: [], totalCount: 0 })),
      isStudent
        ? Promise.resolve({ items: [], totalCount: 0 })
        : fetchAllPages(apiClient, isStaff ? '/api/staff/students/' : '/api/admin/users/').catch(() => ({ items: [], totalCount: 0 })),
      fetchAllPages(apiClient, isStudent ? '/api/student/submissions/' : isStaff ? '/api/staff/submissions/' : '/api/admin/submissions/').catch(() => ({ items: [], totalCount: 0 })),
    ]);

    const userMap = new Map<number, User>(usersRes.items.map((u) => [u.id, normalizeAdminUser(u)]));
    const courseMap = new Map<number, Course>(coursesRes.items.map((c) => [c.id, normalizeAdminCourse(c, undefined, userMap)]));
    const subStatsMap = new Map<number, { total: number; graded: number }>();
    for (const s of subsRes.items) {
      const cur = subStatsMap.get(s.assignment) || { total: 0, graded: 0 };
      cur.total += 1;
      if (s.status === 'graded') cur.graded += 1;
      subStatsMap.set(s.assignment, cur);
    }

    const allAssignments = assignRes.items.map((a) =>
      normalizeAdminAssignment(a, courseMap, userMap, subStatsMap)
    );
    const search = (params?.search || '').trim().toLowerCase();
    let filtered = allAssignments.filter((a) => {
      if (params?.course && String(params.course) !== 'all' && String(a.course_id) !== String(params.course)) return false;
      if (params?.instructor && String(params.instructor) !== 'all' && String(a.instructor_id) !== String(params.instructor)) return false;
      if (params?.status && params.status !== 'all' && a.status !== params.status) return false;
      if (search) {
        const hay = `${a.title} ${a.course_title || ''} ${a.instructor_name || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (params?.sort_by === 'due_date') {
      filtered = [...filtered].sort((a, b) => new Date(a.due_date || 0).getTime() - new Date(b.due_date || 0).getTime());
    } else if (params?.sort_by === 'submissions') {
      filtered = [...filtered].sort((a, b) => (b.submissions_count || 0) - (a.submissions_count || 0));
    } else if (params?.sort_by === 'points') {
      filtered = [...filtered].sort((a, b) => (b.total_marks || 0) - (a.total_marks || 0));
    }

    const page = Math.max(1, params?.page || 1);
    const pageSize = Math.max(1, params?.page_size || 10);
    const start = (page - 1) * pageSize;
    const totalSubs = subsRes.items.length;
    const gradedSubs = subsRes.items.filter((s) => s.status === 'graded').length;
    const activeStaff = new Set(allAssignments.map((a) => a.instructor_id).filter(Boolean)).size;

    return {
      count: filtered.length,
      next: start + pageSize < filtered.length ? String(page + 1) : null,
      previous: page > 1 ? String(page - 1) : null,
      results: filtered.slice(start, start + pageSize),
      stats: {
        total_count: allAssignments.length,
        submissions_count: totalSubs,
        graded_count: gradedSubs,
        pending_count: Math.max(0, totalSubs - gradedSubs),
        active_staff_count: activeStaff,
      },
    };
  },

  async createAssignment(data: Partial<Assignment> & { course?: number; instructor?: number; instructor_id?: number }): Promise<Assignment | null> {
    try {
      const currentUser = getStoredUser<User>();
      const payload: Record<string, any> = {
        course: data.course ?? data.course_id,
        title: data.title,
        instructions: data.description || 'Complete the assignment requirements.',
        attachment_url: data.attachment_url || '',
        assigned_by: data.instructor ?? data.instructor_id ?? currentUser?.id,
        due_at: data.due_date || null,
        max_score: data.total_marks ?? data.total_points ?? 100,
        is_published: (data.status || 'published') === 'published',
      };
      const res = await apiClient.post('/api/admin/assignments/', payload);
      return normalizeAdminAssignment(res.data);
    } catch {
      return null;
    }
  },

  async updateAssignment(id: number, data: Partial<Assignment> & { course?: number; instructor?: number; instructor_id?: number }): Promise<Assignment | null> {
    try {
      const payload: Record<string, any> = {};
      if (data.course !== undefined || data.course_id !== undefined) payload.course = data.course ?? data.course_id;
      if (data.title !== undefined) payload.title = data.title;
      if (data.description !== undefined) payload.instructions = data.description;
      if (data.attachment_url !== undefined) payload.attachment_url = data.attachment_url || '';
      if (data.instructor !== undefined || data.instructor_id !== undefined) payload.assigned_by = data.instructor ?? data.instructor_id;
      if (data.due_date !== undefined) payload.due_at = data.due_date || null;
      if (data.total_marks !== undefined || data.total_points !== undefined) payload.max_score = data.total_marks ?? data.total_points;
      if (data.status !== undefined) payload.is_published = data.status === 'published';
      const res = await apiClient.patch(`/api/admin/assignments/${id}/`, payload);
      return normalizeAdminAssignment(res.data);
    } catch {
      return null;
    }
  },

  async deleteAssignment(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/api/admin/assignments/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  async getStudentAssignments(params?: {
    tab?: 'all' | 'pending' | 'submitted' | 'graded' | string;
    course?: number | string;
    search?: string;
  }, options: { throwOnError?: boolean } = {}): Promise<Assignment[]> {
    try {
      const scope = getCurrentRoleScope();
      const endpoint = scope === 'student' ? '/api/student/assignments/' : scope === 'staff' ? '/api/staff/assignments/' : '/api/admin/assignments/';
      const res = await apiClient.get(endpoint, { params });
      const list = safeArray<Assignment>(res.data);
      return list.map((item: any) => ({
        ...item,
        total_points: Number(item.total_points || item.total_marks || item.max_score) || 100,
        grade: item.grade !== null && item.grade !== undefined ? Number(item.grade) : undefined,
        submission_status: item.submission_status || (item.grade !== undefined ? 'graded' : 'pending'),
      }));
    } catch (err) {
      if (options.throwOnError) throw err;
      return [];
    }
  },

  async getAssignmentTabSummary(): Promise<AssignmentTabSummary> {
    try {
      const list = await api.getStudentAssignments();
      return {
        all: list.length,
        pending: list.filter((a) => a.submission_status === 'pending').length,
        submitted: list.filter((a) => a.submission_status === 'submitted').length,
        graded: list.filter((a) => a.submission_status === 'graded').length,
      };
    } catch {
      return { all: 0, pending: 0, submitted: 0, graded: 0 };
    }
  },

  async submitAssignment(
    id: number, 
    data: FormData | { repo_url?: string; notes?: string; file?: File | null }
  ): Promise<Assignment | null> {
    try {
      let textAnswer = '';
      let fileUrl = '';
      if (data instanceof FormData) {
        textAnswer = String(data.get('notes') || data.get('repo_url') || '');
        fileUrl = String(data.get('repo_url') || '');
      } else {
        textAnswer = data.notes || data.repo_url || '';
        fileUrl = data.repo_url || '';
      }
      const res = await apiClient.post('/api/student/submissions/', {
        assignment: id,
        text_answer: textAnswer,
        file_url: fileUrl,
      });
      return res.data || null;
    } catch {
      return null;
    }
  },

  async getStaffAssignments(params?: {
    instructor?: number | string;
    course?: number | string;
    status?: string;
    search?: string;
  }): Promise<Assignment[]> {
    try {
      return await api.getAssignments(params);
    } catch {
      return [];
    }
  },

  async getAssignmentSubmissions(assignmentId?: number, options: { throwOnError?: boolean } = {}): Promise<AssignmentSubmission[]> {
    try {
      const isStaff = getCurrentRoleScope() === 'staff';
      const params = assignmentId ? { assignment: assignmentId } : undefined;
      const [subsRes, usersRes, gradesRes] = await Promise.all([
        fetchAllPages(apiClient, isStaff ? '/api/staff/submissions/' : '/api/admin/submissions/', params),
        fetchAllPages(apiClient, isStaff ? '/api/staff/students/' : '/api/admin/users/').catch(() => ({ items: [], totalCount: 0 })),
        fetchAllPages(apiClient, isStaff ? '/api/staff/grades/' : '/api/admin/grades/'),
      ]);
      const userMap = new Map<number, User>(usersRes.items.map((u) => [u.id, normalizeAdminUser(u)]));
      const gradeMap = new Map<number, any>(gradesRes.items.map((g) => [g.submission, g]));
      return subsRes.items.filter(s => !assignmentId || Number(s.assignment) === assignmentId).map((s) => {
        const submission = normalizeAdminSubmission(s, userMap, gradeMap);
        return isStaff && gradeMap.has(s.id) ? { ...submission, status: 'graded' as const } : submission;
      });
    } catch (error) {
      if (options.throwOnError) throw error;
      return [];
    }
  },

  async gradeAssignmentSubmission(id: number, data: { marks_obtained?: number | null; feedback: string; status?: string }): Promise<any> {
    try {
      const currentUser = getStoredUser<User>();
      if (getCurrentRoleScope() === 'staff') {
        if (data.marks_obtained == null || !Number.isFinite(data.marks_obtained) || data.status === 'resubmit') return null;
        const { items } = await fetchAllPages(apiClient, '/api/staff/grades/', { submission: id });
        const existing = items.find((grade) => Number(grade.submission) === id);
        const payload = { score: data.marks_obtained, feedback: data.feedback || '' };
        const res = existing
          ? await apiClient.patch(`/api/staff/grades/${existing.id}/`, payload)
          : await apiClient.post('/api/staff/grades/', { submission: id, ...payload });
        return res.data;
      }
      if (data.marks_obtained !== undefined && data.marks_obtained !== null) {
        const gradesRes = await fetchAllPages(apiClient, '/api/admin/grades/', { submission: id }).catch(() => ({ items: [] }));
        const existing = gradesRes.items.find((g) => g.submission === id);
        if (existing) {
          await apiClient.patch(`/api/admin/grades/${existing.id}/`, {
            score: data.marks_obtained,
            feedback: data.feedback || '',
          });
        } else {
          await apiClient.post('/api/admin/grades/', {
            submission: id,
            graded_by: currentUser?.id,
            score: data.marks_obtained,
            feedback: data.feedback || '',
          });
        }
      }
      const res = await apiClient.patch(`/api/admin/submissions/${id}/`, {
        status: data.status || 'graded',
      });
      return res.data;
    } catch {
      return null;
    }
  },

  // Platform Stats & BI
  async getAdminDashboard(timeRange = 'Last 30 Days'): Promise<AdminDashboardData | null> {
    try {
      const res = await apiClient.get('/api/admin/dashboard/', {
        params: { time_range: timeRange }
      });
      const raw = res.data;
      if (raw && raw.kpi && raw.revenue_chart && raw.platform_stats) {
        return raw as AdminDashboardData;
      }
      return await buildAdminDashboardData(apiClient, raw || {}, timeRange);
    } catch (err) {
      console.error('Failed to load admin dashboard telemetry:', err);
      return null;
    }
  },

  async getPlatformStats(): Promise<PlatformStats> {
    try {
      const res = await apiClient.get('/api/admin/dashboard/');
      const raw = res.data || {};
      if (raw.overview) {
        const data = raw.overview;
        return {
          totalRevenue: Number(data.total_revenue) || 0,
          monthlyRevenue: Number(data.monthly_revenue) || 0,
          totalStudents: Number(data.total_users || data.total_students) || 0,
          totalInstructors: Number(data.total_instructors) || 0,
          totalCourses: Number(data.total_courses) || 0,
          activeEnrollments: Number(data.total_enrollments || data.active_enrollments) || 0,
          completionRate: Number(data.completion_rate) || 0,
          pendingApprovals: Number(data.pending_approvals) || 0,
        };
      }
      const dashboard = await buildAdminDashboardData(apiClient, raw);
      return dashboard.overview!;
    } catch {
      return {
        totalRevenue: 0,
        monthlyRevenue: 0,
        totalStudents: 0,
        totalInstructors: 0,
        totalCourses: 0,
        activeEnrollments: 0,
        completionRate: 0,
        pendingApprovals: 0,
      };
    }
  },

  // Coupons
  async getCoupons(): Promise<Coupon[]> {
    try {
      const res = await apiClient.get('/admin/coupons/coupons/');
      return safeArray<Coupon>(res.data);
    } catch {
      return [];
    }
  },

  async createCoupon(data: Partial<Coupon>): Promise<Coupon | null> {
    try {
      const res = await apiClient.post('/admin/coupons/coupons/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async toggleCouponActive(id: number, isActive: boolean): Promise<boolean> {
    try {
      await apiClient.patch(`/admin/coupons/coupons/${id}/`, { is_active: isActive });
      return true;
    } catch {
      return false;
    }
  },

  // Orders & Transactions
  async getOrders(): Promise<Order[]> {
    try {
      const res = await apiClient.get('/admin/payments/orders/');
      return safeArray<Order>(res.data);
    } catch {
      return [];
    }
  },

  async getTransactions(): Promise<any[]> {
    try {
      const res = await apiClient.get('/admin/payments/transactions/');
      return safeArray<any>(res.data);
    } catch {
      return [];
    }
  },

  // Community Posts
  async getCommunityPosts(options: { throwOnError?: boolean } = {}): Promise<CommunityPost[]> {
    try {
      const scope = getCurrentRoleScope();
      const endpoint = scope === 'staff' ? '/api/staff/community/' : scope === 'student' ? '/api/student/community/' : '/api/admin/community/';
      const { items } = await fetchAllPages(apiClient, endpoint);
      return items.map((p: any) => ({
        ...p,
        title: p.title || 'Discussion Topic',
        content: p.content || '',
        author_name: p.author_name || p.user_name || 'Community Member',
        author_avatar: p.author_avatar || '',
        author_role: p.author_role || 'Student',
        category: p.category || 'General Discussion',
        tags: Array.isArray(p.tags) ? p.tags : ['General'],
        upvotes: Number(p.upvotes) || 0,
        replies_count: Number(p.replies_count) || (Array.isArray(p.comments) ? p.comments.length : 0),
        comments: Array.isArray(p.comments) ? p.comments : [],
        is_pinned: Boolean(p.is_pinned),
        created_at: p.created_at || new Date().toISOString(),
      }));
    } catch (error) {
      if (options.throwOnError) {
        throw error;
      }
      return [];
    }
  },

  async createCommunityPost(data: { title: string; content: string; group?: number; category?: string }): Promise<CommunityPost | null> {
    try {
      const scope = getCurrentRoleScope();
      const endpoint = scope === 'staff' ? '/api/staff/community/' : scope === 'student' ? '/api/student/community/' : '/api/admin/community/';
      const res = await apiClient.post(endpoint, {
        title: data.title,
        content: data.content,
        category: data.category || 'General Discussion',
      });
      return res.data || null;
    } catch {
      return null;
    }
  },

  async upvoteCommunityPost(id: number): Promise<boolean> {
    try {
      const scope = getCurrentRoleScope();
      const base = scope === 'staff' ? '/api/staff/community' : scope === 'student' ? '/api/student/community' : '/api/admin/community';
      await apiClient.post(`${base}/${id}/upvote/`);
      return true;
    } catch {
      return false;
    }
  },

  async togglePinPost(id: number, isPinned: boolean): Promise<boolean> {
    try {
      const scope = getCurrentRoleScope();
      const base = scope === 'staff' ? '/api/staff/community' : scope === 'student' ? '/api/student/community' : '/api/admin/community';
      await apiClient.patch(`${base}/${id}/`, { is_pinned: isPinned });
      return true;
    } catch {
      return false;
    }
  },

  async replyToCommunityPost(id: number, comment: string): Promise<CommunityComment | null> {
    try {
      const scope = getCurrentRoleScope();
      const base = scope === 'staff' ? '/api/staff/community' : scope === 'student' ? '/api/student/community' : '/api/admin/community';
      const res = await apiClient.post(`${base}/${id}/reply/`, { comment });
      return res.data;
    } catch {
      return null;
    }
  },

  async deleteCommunityPost(id: number): Promise<boolean> {
    try {
      const scope = getCurrentRoleScope();
      const base = scope === 'staff' ? '/api/staff/community' : scope === 'student' ? '/api/student/community' : '/api/admin/community';
      await apiClient.delete(`${base}/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  // Direct Messaging
  async getConversations(options: { throwOnError?: boolean } = {}): Promise<ChatConversation[]> {
    try {
      const res = await apiClient.get('/staff/messaging/conversations/');
      return safeArray<ChatConversation>(res.data);
    } catch (err) {
      if (options.throwOnError) throw err;
      return [];
    }
  },

  async getChatMessages(conversationId: number): Promise<ChatMessage[]> {
    try {
      const res = await apiClient.get(`/staff/messaging/messages/?conversation=${conversationId}`);
      return safeArray<ChatMessage>(res.data);
    } catch {
      return [];
    }
  },

  async sendChatMessage(conversationId: number, content: string): Promise<ChatMessage | null> {
    try {
      const res = await apiClient.post(`/staff/messaging/messages/`, { conversation: conversationId, content });
      return res.data;
    } catch {
      return null;
    }
  },

  // Subscriptions & Memberships
  async getSubscriptions(): Promise<StudentSubscription[]> {
    try {
      const res = await apiClient.get('/admin/subscriptions/subscriptions/');
      return safeArray<StudentSubscription>(res.data);
    } catch {
      return [];
    }
  },

  async getMemberships(): Promise<MembershipTier[]> {
    try {
      const res = await apiClient.get('/admin/memberships/membership-plans/');
      return safeArray<MembershipTier>(res.data);
    } catch {
      return [];
    }
  },

  async createMembership(data: Partial<MembershipTier>): Promise<MembershipTier | null> {
    try {
      const res = await apiClient.post('/admin/memberships/membership-plans/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async getStudentPayments(): Promise<StudentPaymentRecord[]> {
    try {
      const res = await apiClient.get('/admin/payments/transactions/');
      return safeArray<StudentPaymentRecord>(res.data);
    } catch {
      return [];
    }
  },

  // Wishlist (no backend wishlist table in 8-app API; avoid dead network calls)
  async getWishlist(_options: { throwOnError?: boolean } = {}): Promise<any[]> {
    return [];
  },

  async addToWishlist(_courseId: number): Promise<any> {
    return null;
  },

  async toggleWishlist(_courseId: number): Promise<any> {
    return null;
  },

  async removeFromWishlist(_id: number): Promise<boolean> {
    return false;
  },

  // Reviews
  async getReviews(params?: { is_approved?: boolean; course?: number }, options: { throwOnError?: boolean } = {}): Promise<Review[]> {
    try {
      const scope = getCurrentRoleScope();
      const endpoint = scope === 'staff' ? '/api/staff/reviews/' : scope === 'student' ? '/api/student/reviews/' : '/api/admin/reviews/';
      const { items } = await fetchAllPages(apiClient, endpoint, params as any);
      return items.map((r: any) => ({
        id: r.id,
        course_id: r.course_id || (typeof r.course === 'object' ? r.course?.id : r.course) || 0,
        course_title: r.course_title || (typeof r.course === 'object' ? r.course?.title : '') || 'Curriculum Course',
        course_category: r.course_category || (typeof r.course === 'object' ? r.course?.category?.name : '') || 'General',
        student_id: r.student_id || (typeof r.student === 'object' ? r.student?.id : r.student) || 0,
        student_name: r.student_name || 'Verified Scholar',
        student_avatar: r.student_avatar || '',
        rating: Number(r.rating) || 0,
        review_title: r.review_title || 'Course Review',
        comment: r.comment || r.review_text || '',
        is_approved: r.is_approved !== undefined ? Boolean(r.is_approved) : true,
        created_at: r.created_at || new Date().toISOString(),
        response: r.response,
      }));
    } catch (error) {
      if (options.throwOnError) throw error;
      return [];
    }
  },

  async createReview(data: { course: number; rating: number; review_title?: string; review_text: string }): Promise<Review | null> {
    try {
      const scope = getCurrentRoleScope();
      const endpoint = scope === 'staff' ? '/api/staff/reviews/' : scope === 'student' ? '/api/student/reviews/' : '/api/admin/reviews/';
      const res = await apiClient.post(endpoint, {
        course: data.course,
        rating: data.rating,
        review_title: data.review_title || '',
        comment: data.review_text,
      });
      const r = res.data;
      return {
        id: r.id,
        course_id: r.course_id || r.course,
        course_title: r.course_title || '',
        course_category: r.course_category || '',
        student_id: r.student_id || r.student,
        student_name: r.student_name || 'Verified Scholar',
        student_avatar: r.student_avatar || '',
        rating: Number(r.rating) || data.rating,
        review_title: r.review_title || data.review_title,
        comment: r.comment || data.review_text,
        is_approved: Boolean(r.is_approved),
        created_at: r.created_at || new Date().toISOString(),
      };
    } catch (err) {
      console.error('Error submitting review:', err);
      return null;
    }
  },

  async approveReview(id: number): Promise<boolean> {
    try {
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/reviews' : '/api/admin/reviews';
      await apiClient.post(`${base}/${id}/approve/`);
      return true;
    } catch {
      return false;
    }
  },

  async rejectReview(id: number): Promise<boolean> {
    try {
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/reviews' : '/api/admin/reviews';
      await apiClient.post(`${base}/${id}/reject/`);
      return true;
    } catch {
      return false;
    }
  },

  async deleteReview(id: number): Promise<boolean> {
    try {
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/reviews' : '/api/admin/reviews';
      await apiClient.delete(`${base}/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  async getStaffReviews(options: { throwOnError?: boolean } = {}): Promise<Review[]> {
    try {
      return await api.getReviews(undefined, options);
    } catch (err) {
      if (options.throwOnError) throw err;
      return [];
    }
  },

  async respondToReview(id: number, response: string): Promise<any> {
    try {
      const base = getCurrentRoleScope() === 'staff' ? '/api/staff/reviews' : '/api/admin/reviews';
      const res = await apiClient.post(`${base}/${id}/respond/`, { response });
      return res.data;
    } catch {
      return null;
    }
  },

  // Staff Attendance & Students
  async getAttendanceRecords(options: { throwOnError?: boolean } = {}): Promise<AttendanceRecord[]> {
    try {
      const res = await apiClient.get('/api/staff/attendance/attendance-records/');
      return safeArray<AttendanceRecord>(res.data);
    } catch (err) {
      if (options.throwOnError) throw err;
      return [];
    }
  },

  async getStaffStudents(params: {
    page: number;
    pageSize: number;
    search: string;
    status: 'all' | 'active' | 'inactive';
  }): Promise<StaffStudentsPage> {
    const res = await apiClient.get('/api/staff/student-profiles/', {
      params: {
        page: params.page,
        page_size: params.pageSize,
        search: params.search || undefined,
        status: params.status === 'all' ? undefined : params.status,
      },
    });
    const data = res.data;
    const list = Array.isArray(data?.results) ? data.results : [];
    return {
      count: Number(data?.count) || 0,
      next: data?.next || null,
      previous: data?.previous || null,
      results: list.map((s: any) => ({
        id: s.id,
        name: s.name || s.user_name || 'Student',
        email: s.email || s.user_email || '',
        avatar: s.avatar || s.profile_image,
        enrolled_courses: Array.isArray(s.enrolled_courses) ? s.enrolled_courses : [],
        assigned_courses: Array.isArray(s.assigned_courses) ? s.assigned_courses : [],
        progress_average: typeof s.progress_average === 'number' ? s.progress_average : 0,
        last_active: s.last_active || 'Active',
        created_at: s.created_at || null,
        created_date: s.created_date || '—',
        status: s.status || 'active',
      })),
      stats: {
        active_count: Number(data?.stats?.active_count) || 0,
        course_enrollment_count: Number(data?.stats?.course_enrollment_count) || 0,
        average_progress: Number(data?.stats?.average_progress) || 0,
      },
    };
  },

  async createStaffStudent(data: {
    first_name: string;
    last_name: string;
    email: string;
    username?: string;
    phone?: string;
    password: string;
    qualification?: string;
    course_id?: number;
    status?: 'active' | 'inactive';
  }): Promise<StaffStudent> {
    const res = await apiClient.post('/api/staff/student-profiles/create-student/', data);
    const s = res.data;
    return {
      id: s.id,
      name: s.name || s.user_name || `${data.first_name} ${data.last_name}`.trim(),
      email: s.email || s.user_email || data.email,
      avatar: s.avatar || s.profile_image,
      enrolled_courses: Array.isArray(s.enrolled_courses) ? s.enrolled_courses : [],
      progress_average: typeof s.progress_average === 'number' ? s.progress_average : 0,
      last_active: s.last_active || 'Active',
      status: s.status || data.status || 'active',
      email_sent: s.email_sent,
      email_error: s.email_error ?? null,
    };
  },

  async getStaffReports(period?: '6m' | '12m'): Promise<any> {
    const endpoint = getCurrentRoleScope() === 'staff' ? '/api/staff/dashboard/' : '/api/admin/dashboard/';
    const res = await apiClient.get(endpoint, { params: period ? { period } : undefined });
    return res.data;
  },

  // CMS Pages
  async getCMSPages(): Promise<CMSPage[]> {
    try {
      const res = await apiClient.get('/admin/cms/website-pages/');
      return safeArray<CMSPage>(res.data);
    } catch {
      return [];
    }
  },

  async createCMSPage(data: Partial<CMSPage>): Promise<CMSPage | null> {
    try {
      const res = await apiClient.post('/admin/cms/website-pages/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async updateCMSPage(id: number, data: Partial<CMSPage>): Promise<CMSPage | null> {
    try {
      const res = await apiClient.patch(`/admin/cms/website-pages/${id}/`, data);
      return res.data;
    } catch {
      return null;
    }
  },

  async deleteCMSPage(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/admin/cms/website-pages/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  // Audit Logs
  async getAuditLogs(params?: { module?: string; search?: string; role?: string; all?: boolean }): Promise<AuditLogEntry[]> {
    try {
      const query = new URLSearchParams();
      if (params?.all !== false) query.append('all', 'true'); // Fetch complete log set by default for full audit review
      if (params?.role && params.role !== 'all') query.append('role', params.role);
      if (params?.module && params.module !== 'all') query.append('module', params.module);
      if (params?.search) query.append('search', params.search);

      const qs = query.toString();
      const res = await apiClient.get(`/api/admin/audit-logs/${qs ? `?${qs}` : ''}`);
      return safeArray<AuditLogEntry>(res.data);
    } catch {
      return [];
    }
  },

  async getAuditLogStats(): Promise<AuditLogStats | null> {
    try {
      const res = await apiClient.get('/api/admin/audit-logs/stats/');
      return res.data;
    } catch {
      return null;
    }
  },

  async exportAuditLogsCsv(params?: { module?: string; search?: string; role?: string }): Promise<Blob | null> {
    try {
      const query = new URLSearchParams();
      if (params?.role && params.role !== 'all') query.append('role', params.role);
      if (params?.module && params.module !== 'all') query.append('module', params.module);
      if (params?.search) query.append('search', params.search);
      const qs = query.toString();
      const res = await apiClient.get(`/api/admin/audit-logs/export_csv/${qs ? `?${qs}` : ''}`, {
        responseType: 'blob'
      });
      return res.data;
    } catch {
      return null;
    }
  },

  // System Notifications & Client Notification Center (no backend notifications app; avoid dead polling)
  async getNotifications(_scope?: 'all' | 'me'): Promise<SystemNotification[]> {
    return [];
  },

  async getMyNotifications(): Promise<UserNotification[]> {
    return [];
  },

  async getUnreadNotificationCount(): Promise<number> {
    return 0;
  },

  async markNotificationRead(_id: number): Promise<UserNotification | null> {
    return null;
  },

  async markAllNotificationsRead(): Promise<boolean> {
    return true;
  },

  async clearReadNotifications(): Promise<boolean> {
    return true;
  },

  async getNotificationPreferences(): Promise<NotificationPreferences | null> {
    return null;
  },

  async updateNotificationPreferences(_data: Partial<NotificationPreferences>): Promise<NotificationPreferences | null> {
    return null;
  },

  async createNotification(_data: Partial<SystemNotification>): Promise<SystemNotification | null> {
    return null;
  },

  async deleteNotification(_id: number): Promise<boolean> {
    return false;
  },

  // Roles & Permissions
  async getRolesPermissions(): Promise<RolePermission[]> {
    try {
      const res = await apiClient.get('/roles-permissions/roles/');
      return safeArray<RolePermission>(res.data);
    } catch {
      return [];
    }
  },

  async createRole(data: Partial<RolePermission>): Promise<RolePermission | null> {
    try {
      const res = await apiClient.post('/roles-permissions/roles/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async updateRole(id: number, data: Partial<RolePermission>): Promise<RolePermission | null> {
    try {
      const res = await apiClient.patch(`/roles-permissions/roles/${id}/`, data);
      return res.data;
    } catch {
      return null;
    }
  },

  // Email Marketing Campaigns (backed by /api/admin/email-templates/ & /api/admin/email-logs/)
  async getCampaigns(): Promise<EmailCampaign[]> {
    try {
      const [templatesRes, logsRes] = await Promise.all([
        fetchAllPages(apiClient, '/api/admin/email-templates/'),
        fetchAllPages(apiClient, '/api/admin/email-logs/').catch(() => ({ items: [], totalCount: 0 })),
      ]);
      const logsByTemplate = new Map<number, number>();
      for (const log of logsRes.items) {
        if (log.template) logsByTemplate.set(log.template, (logsByTemplate.get(log.template) || 0) + 1);
      }
      return templatesRes.items.map((t: any) => {
        const count = logsByTemplate.get(t.id) || 0;
        return {
          id: t.id,
          name: t.code || t.subject || `Template #${t.id}`,
          subject: t.subject || '',
          audience: 'Template',
          sent_count: count,
          open_rate: 0,
          status: count > 0 ? 'sent' : 'draft',
          sent_at: t.updated_at || t.created_at || new Date().toISOString(),
        };
      }) as EmailCampaign[];
    } catch {
      return [];
    }
  },

  async createCampaign(data: Partial<EmailCampaign>): Promise<EmailCampaign | null> {
    try {
      const rawName = (data as any).campaign_name || data.name || 'campaign';
      const slug = rawName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `template-${Date.now()}`;
      const res = await apiClient.post('/api/admin/email-templates/', {
        code: slug,
        subject: data.subject || rawName,
        body_text: (data as any).email_content || '',
        body_html: '',
        is_active: true,
      });
      return res.data;
    } catch {
      return null;
    }
  },

  async sendCampaign(
    id: number,
    data: { audience: 'all' | 'students' | 'staff' | 'custom'; emails?: string }
  ): Promise<{ sent_count: number; failed_count: number; total_recipients: number; errors?: Array<{ recipient: string; error: string }> } | null> {
    try {
      const res = await apiClient.post(`/api/admin/email-templates/${id}/send/`, data);
      return res.data;
    } catch {
      return null;
    }
  },

  async setSignupPassword(data: {
    uid: string;
    token: string;
    password: string;
    confirm_password: string;
  }): Promise<{ message: string }> {
    const res = await apiClient.post('/api/auth/set-password/', data);
    return res.data;
  },

  async submitSignupRequest(data: {
    full_name: string;
    email: string;
    phone_number?: string;
    requested_role: 'student';
    message?: string;
  }): Promise<{ message: string; request_id: number; status: string; notification_sent: boolean }> {
    const res = await apiClient.post('/api/auth/signup-request/', data);
    return res.data;
  },

  async getCourseEnrollmentRequests(): Promise<any[]> {
    const { items } = await fetchAllPages(apiClient, '/api/admin/requests/', { type: 'course-enrollment' });
    return items;
  },

  async approveCourseEnrollmentRequest(id: number): Promise<{ detail: string; status: string; enrollment_id?: number }> {
    const res = await apiClient.post(`/api/admin/requests/${id}/approve/`);
    return res.data;
  },

  async rejectCourseEnrollmentRequest(id: number): Promise<{ detail: string; status: string }> {
    const res = await apiClient.post(`/api/admin/requests/${id}/reject/`);
    return res.data;
  },

  async getSignupRequests(forStaff = false): Promise<any[]> {
    const endpoint = forStaff ? '/api/staff/signup-requests/' : '/api/admin/signup-requests/';
    const { items } = await fetchAllPages(apiClient, endpoint);
    return items;
  },

  async updateSignupRequest(id: number, data: Record<string, any>, forStaff = false): Promise<any | null> {
    try {
      const endpoint = forStaff ? '/api/staff/signup-requests/' : '/api/admin/signup-requests/';
      const res = await apiClient.patch(`${endpoint}${id}/`, data);
      return res.data;
    } catch {
      return null;
    }
  },

  async resendSignupInvitation(id: number): Promise<{ message: string }> {
    const res = await apiClient.post(`/api/admin/signup-requests/${id}/resend-invitation/`);
    return res.data;
  },

  // Staff Monthly Analytics & Client Directory
  async getStaffMonthlyAnalytics(period: '6m' | '12m' = '12m'): Promise<StaffMonthlyAnalyticsResponse | null> {
    try {
      const res = await apiClient.get('/api/staff/dashboard/', { params: { period } });
      return res.data;
    } catch {
      return null;
    }
  },

  async getStaffClients(params?: { search?: string; filter?: string }): Promise<StaffClientsResponse | null> {
    try {
      const res = await apiClient.get('/api/staff/students/', { params });
      return res.data;
    } catch {
      return null;
    }
  },

  // Single Unified Staff Dashboard Endpoint
  async getStaffDashboard(period: '6m' | '12m' = '12m'): Promise<StaffDashboardResponse | null> {
    try {
      const res = await apiClient.get('/api/staff/dashboard/', { params: { period } });
      return res.data;
    } catch {
      return null;
    }
  },

  // Student Queries & Replies (/api/admin/student-queries/, /api/admin/query-replies/)
  async getStudentQueries(params?: Record<string, unknown>): Promise<any[]> {
    const { items } = await fetchAllPages(apiClient, '/api/admin/student-queries/', params);
    return items;
  },

  async updateStudentQuery(id: number, data: Record<string, unknown>): Promise<any> {
    const res = await apiClient.patch(`/api/admin/student-queries/${id}/`, data);
    return res.data;
  },

  async replyToAdminStudentQuery(queryId: number, message: string): Promise<any> {
    const res = await apiClient.post(`/api/admin/student-queries/${queryId}/reply/`, { message });
    return res.data;
  },

  async getQueryReplies(queryId?: number): Promise<any[]> {
    const params = queryId ? { query: queryId } : undefined;
    const { items } = await fetchAllPages(apiClient, '/api/admin/query-replies/', params);
    return items;
  },

  async createQueryReply(data: {
    query: number;
    author: number;
    message: string;
    attachment_url?: string;
    is_internal_note?: boolean;
  }): Promise<any> {
    const res = await apiClient.post('/api/admin/query-replies/', data);
    return res.data;
  },

  // Referrals & Rewards (/api/admin/referrals/, referral-codes, referral-rewards, reward-transactions)
  async getReferrals(params?: Record<string, unknown>): Promise<any[]> {
    const { items } = await fetchAllPages(apiClient, '/api/admin/referrals/', params);
    return items;
  },

  async updateReferral(id: number, data: Record<string, unknown>): Promise<any> {
    const res = await apiClient.patch(`/api/admin/referrals/${id}/`, data);
    return res.data;
  },

  async getReferralCodes(params?: Record<string, unknown>): Promise<any[]> {
    const { items } = await fetchAllPages(apiClient, '/api/admin/referral-codes/', params);
    return items;
  },

  async updateReferralCode(id: number, data: Record<string, unknown>): Promise<any> {
    const res = await apiClient.patch(`/api/admin/referral-codes/${id}/`, data);
    return res.data;
  },

  async getReferralRewards(params?: Record<string, unknown>): Promise<any[]> {
    const { items } = await fetchAllPages(apiClient, '/api/admin/referral-rewards/', params);
    return items;
  },

  async updateReferralReward(id: number, data: Record<string, unknown>): Promise<any> {
    const res = await apiClient.patch(`/api/admin/referral-rewards/${id}/`, data);
    return res.data;
  },

  async getRewardTransactions(params?: Record<string, unknown>): Promise<any[]> {
    const { items } = await fetchAllPages(apiClient, '/api/admin/reward-transactions/', params);
    return items;
  },

  // Email Templates & Logs (/api/admin/email-templates/, /api/admin/email-logs/)
  async getEmailTemplates(params?: Record<string, unknown>): Promise<any[]> {
    const { items } = await fetchAllPages(apiClient, '/api/admin/email-templates/', params);
    return items;
  },

  async getEmailLogs(params?: Record<string, unknown>): Promise<any[]> {
    const { items } = await fetchAllPages(apiClient, '/api/admin/email-logs/', params);
    return items;
  }
};
