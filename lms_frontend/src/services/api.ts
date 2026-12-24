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

const API_BASE = '';

const AUTH_FAILURE_EXEMPT_PATHS = [
  '/auth/login/',
  '/auth/2fa/verify-login/',
  '/auth/2fa/resend-login-otp/',
  '/accounts/auth/register/',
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

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const code = error.response?.status;
    if ((code === 401 || code === 403) && !isExpectedAuthenticationFailure(error.config?.url)) {
      expireAuthSession();
    }
    return Promise.reject(error);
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
  const userRes = await apiClient.get('/accounts/users/me/');
  const userData: User = {
    ...userRes.data,
    role: userRes.data.role || 'student',
  };
  setStoredUser(userData);
  return { user: userData };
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
      const res = await apiClient.get('/accounts/users/me/');
      return {
        ...res.data,
        role: res.data.role || (res.data.is_superuser ? 'admin' : res.data.is_staff ? 'instructor' : 'student'),
      };
    } catch {
      return null;
    }
  },

  async getUsers(): Promise<User[]> {
    try {
      const res = await apiClient.get('/accounts/users/');
      return safeArray<User>(res.data);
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
    const res = await apiClient.get('/accounts/users/', {
      params: {
        page: params?.page || 1,
        page_size: params?.page_size || 6,
        search: params?.search || undefined,
        role: params?.role && params.role !== 'all' ? params.role : undefined,
        status: params?.status && params.status !== 'all' ? params.status : undefined,
        include_stats: params?.include_stats ? 1 : undefined,
      },
    });
    const data = res.data;
    const rawList = safeArray<User>(data);
    return {
      count: typeof data?.count === 'number' ? data.count : rawList.length,
      next: data?.next ?? null,
      previous: data?.previous ?? null,
      results: rawList,
      stats: data?.stats,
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
        ...user,
        email_sent: res.data?.email_sent,
        email_error: res.data?.email_error ?? null,
      };
    } catch {
      return null;
    }
  },

  async toggleUserActive(userId: number): Promise<any> {
    try {
      const res = await apiClient.post(`/accounts/users/${userId}/toggle-active/`);
      return res.data;
    } catch {
      return null;
    }
  },

  async updateUser(userId: number, data: Partial<User>): Promise<User | null> {
    try {
      const res = await apiClient.patch(`/accounts/users/${userId}/`, data);
      return res.data as User;
    } catch (err) {
      console.error('Failed to update user:', err);
      return null;
    }
  },

  async deleteUser(userId: number): Promise<{ ok: boolean; error?: string }> {
    try {
      await apiClient.delete(`/accounts/users/${userId}/`);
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
    const res = await apiClient.patch('/accounts/users/me/', data);
    const updated = res.data as User;
    setStoredUser(updated);
    return updated;
  },

  async uploadAvatar(fileOrDataUrl: File | Blob | string): Promise<{ profile_image: string } | null> {
    try {
      let res;
      if (typeof fileOrDataUrl === 'string') {
        res = await apiClient.post('/accounts/users/me/avatar/', { profile_image: fileOrDataUrl });
      } else {
        const formData = new FormData();
        formData.append('profile_image', fileOrDataUrl);
        res = await apiClient.post('/accounts/users/me/avatar/', formData, {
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

  // Student Identity & Address Verification (KYC)
  async getStudentVerificationStatus(): Promise<StudentVerificationStatusResponse> {
    try {
      const res = await apiClient.get('/student/verifications/my_status/');
      return res.data;
    } catch {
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
    }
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
    try {
      const params: any = {};
      if (status && status !== 'all') params.status = status;
      if (search) params.search = search;
      const res = await apiClient.get('/student/verifications/', { params });
      const serverList = safeArray<StudentVerification>(res.data);
      const localList = getStoredVerifications();
      
      const map = new Map<number, StudentVerification>();
      localList.forEach((l) => map.set(l.id, l));
      serverList.forEach((s) => map.set(s.id, s));
      
      let combined = Array.from(map.values());
      if (status && status !== 'all') {
        combined = combined.filter((r) => r.status === status);
      }
      if (search) {
        const q = search.toLowerCase();
        combined = combined.filter((r) => 
          (r.user_email || '').toLowerCase().includes(q) ||
          (r.user_name || '').toLowerCase().includes(q) ||
          (r.id_proof_number || '').toLowerCase().includes(q)
        );
      }
      return combined;
    } catch {
      let list = getStoredVerifications();
      if (status && status !== 'all') {
        list = list.filter((r) => r.status === status);
      }
      if (search) {
        const q = search.toLowerCase();
        list = list.filter((r) => 
          (r.user_email || '').toLowerCase().includes(q) ||
          (r.user_name || '').toLowerCase().includes(q) ||
          (r.id_proof_number || '').toLowerCase().includes(q)
        );
      }
      return list;
    }
  },

  async approveVerificationRequest(id: number, adminNotes?: string): Promise<StudentVerification | null> {
    try {
      const res = await apiClient.post(`/student/verifications/${id}/approve/`, { admin_notes: adminNotes });
      const updated = res.data?.verification || res.data;
      if (updated) syncVerificationStatus(id, 'approved', adminNotes);
      return updated;
    } catch {
      return syncVerificationStatus(id, 'approved', adminNotes);
    }
  },

  async rejectVerificationRequest(id: number, rejectionReason: string, adminNotes?: string): Promise<StudentVerification | null> {
    try {
      const res = await apiClient.post(`/student/verifications/${id}/reject/`, {
        rejection_reason: rejectionReason,
        admin_notes: adminNotes,
      });
      const updated = res.data?.verification || res.data;
      if (updated) syncVerificationStatus(id, 'rejected', adminNotes, rejectionReason);
      return updated;
    } catch {
      return syncVerificationStatus(id, 'rejected', adminNotes, rejectionReason);
    }
  },

  // Course Categories
  async getCategories(params?: { is_active?: boolean }): Promise<CourseCategory[]> {
    try {
      const res = await apiClient.get('/staff/courses/categories/', { params });
      return safeArray<CourseCategory>(res.data);
    } catch {
      return [];
    }
  },

  async createCategory(data: Partial<CourseCategory>): Promise<CourseCategory | null> {
    try {
      const res = await apiClient.post('/staff/courses/categories/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async updateCategory(id: number, data: Partial<CourseCategory>): Promise<CourseCategory | null> {
    try {
      const res = await apiClient.patch(`/staff/courses/categories/${id}/`, data);
      return res.data;
    } catch {
      return null;
    }
  },

  async deleteCategory(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/staff/courses/categories/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  // Courses
  async getCourses(params?: { category?: string; level?: string; search?: string; approval_status?: string; instructor?: string | number }): Promise<Course[]> {
    try {
      const res = await apiClient.get('/staff/courses/courses/', { params });
      const rawList = safeArray<any>(res.data);
      return rawList.map(normalizeCourse);
    } catch {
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
    const res = await apiClient.get('/staff/courses/courses/', {
      params: {
        page: params?.page || 1,
        page_size: params?.page_size || 10,
        category: params?.category || undefined,
        level: params?.level || undefined,
        search: params?.search || undefined,
        approval_status: params?.approval_status && params.approval_status !== 'all' ? params.approval_status : undefined,
        status: params?.status && params.status !== 'all' ? params.status : undefined,
        instructor: params?.instructor || undefined,
        include_stats: params?.include_stats ? 1 : undefined,
      },
    });
    const data = res.data;
    const rawList = safeArray<any>(data);
    return {
      count: typeof data?.count === 'number' ? data.count : rawList.length,
      next: data?.next ?? null,
      previous: data?.previous ?? null,
      results: rawList.map(normalizeCourse),
      stats: data?.stats,
    };
  },

  async getCourseById(id: number | string): Promise<Course | null> {
    try {
      const res = await apiClient.get(`/staff/courses/courses/${id}/`);
      const c = res.data;
      if (!c) return null;
      return normalizeCourse(c);
    } catch {
      return null;
    }
  },

  async createCourse(courseData: Partial<Course>): Promise<Course> {
    const res = await apiClient.post('/staff/courses/courses/', courseData);
    return res.data;
  },

  async updateCourse(id: number, updates: Partial<Course>): Promise<Course> {
    const res = await apiClient.patch(`/staff/courses/courses/${id}/`, updates);
    return res.data;
  },

  async deleteCourse(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/staff/courses/courses/${id}/`);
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
    const res = await apiClient.post('/staff/lessons/upload/', formData, {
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
      const params = courseId ? { course: courseId } : {};
      const res = await apiClient.get('/staff/lessons/sections/', { params });
      return safeArray<CourseSection>(res.data);
    } catch {
      return [];
    }
  },

  async createSection(data: Partial<CourseSection>): Promise<CourseSection | null> {
    try {
      const res = await apiClient.post('/staff/lessons/sections/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async updateSection(id: number, data: Partial<CourseSection>): Promise<CourseSection | null> {
    try {
      const res = await apiClient.patch(`/staff/lessons/sections/${id}/`, data);
      return res.data;
    } catch {
      return null;
    }
  },

  async deleteSection(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/staff/lessons/sections/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  async getLessons(params?: { section?: number; course?: number }): Promise<CourseLesson[]> {
    try {
      const res = await apiClient.get('/staff/lessons/lessons/', { params });
      return safeArray<CourseLesson>(res.data);
    } catch {
      return [];
    }
  },

  async getLessonById(id: number | string): Promise<CourseLesson | null> {
    try {
      const res = await apiClient.get(`/staff/lessons/lessons/${id}/`);
      return res.data || null;
    } catch {
      return null;
    }
  },

  async createLesson(data: Partial<CourseLesson>): Promise<CourseLesson | null> {
    try {
      const res = await apiClient.post('/staff/lessons/lessons/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async updateLesson(id: number, data: Partial<CourseLesson>): Promise<CourseLesson | null> {
    try {
      const res = await apiClient.patch(`/staff/lessons/lessons/${id}/`, data);
      return res.data;
    } catch {
      return null;
    }
  },

  async deleteLesson(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/staff/lessons/lessons/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  // Student Dashboard
  async getStudentDashboard(): Promise<StudentDashboardData> {
    try {
      const res = await apiClient.get('/student/dashboard/');
      const data = res.data;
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
          ? {
              ...data.recent_course,
              progress_percentage: Number(data.recent_course.progress_percentage) || 0,
              course:
                typeof data.recent_course.course === 'object' && data.recent_course.course !== null
                  ? data.recent_course.course
                  : data.recent_course.course_details || null,
            }
          : null,
        enrollments: safeArray<Enrollment>(data.enrollments).map((item: any) => ({
          ...item,
          progress_percentage: Number(item.progress_percentage) || 0,
          course:
            typeof item.course === 'object' && item.course !== null
              ? item.course
              : item.course_details || null,
        })),
        upcoming_live_classes: safeArray<LiveClass>(data.upcoming_live_classes),
        certificates: safeArray<Certificate>(data.certificates),
        pending_course_requests: Number(data.pending_course_requests) || 0,
        referrals_count: Number(data.referrals_count) || 0,
        star_balance: Number(data.star_balance) || 0,
        unread_notifications: Number(data.unread_notifications) || 0,
        reward_tier: data.reward_tier || null,
        next_reward_tier: data.next_reward_tier || null,
        stars_to_next_tier: Number(data.stars_to_next_tier) || 0,
      };
    } catch {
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
    const res = await apiClient.get('/admin-operations/course-requests/');
    return safeArray(res.data);
  },

  async createStudentCourseRequest(courseId: number, message: string): Promise<void> {
    await apiClient.post('/admin-operations/course-requests/', { course_id: courseId, message });
  },

  async getStudentRewards(): Promise<{ star_balance: number; is_premium: boolean; current_tier: any; next_tier: any; stars_to_next_tier: number }> {
    const res = await apiClient.get('/admin-operations/students/rewards/');
    return res.data;
  },

  async getStudentStarHistory(): Promise<{ balance: number; transactions: Array<{ id: number; points_delta: number; transaction_type: string; source: string; description: string; created_at: string }> }> {
    const res = await apiClient.get('/admin-operations/students/stars/');
    return res.data;
  },

  // Student Progress Telemetry
  async getStudentProgress(): Promise<StudentProgressData> {
    try {
      const res = await apiClient.get('/student/progress/');
      const data = res.data;
      return {
        stats: {
          total_enrolled: Number(data.stats?.total_enrolled) || 0,
          in_progress: Number(data.stats?.in_progress) || 0,
          completed: Number(data.stats?.completed) || 0,
          average_progress: Number(data.stats?.average_progress) || 0,
          completed_lessons_count: Number(data.stats?.completed_lessons_count) || 0,
          study_hours: Number(data.stats?.study_hours) || 0,
          streak_days: Number(data.stats?.streak_days) || 0,
          weekly_study_hours: Number(data.stats?.weekly_study_hours) || 0,
        },
        weekly_activity: safeArray<WeeklyActivityDay>(data.weekly_activity),
        course_progress: safeArray<StudentCourseProgressItem>(data.course_progress).map((item: any) => ({
          ...item,
          progress_percentage: Number(item.progress_percentage) || 0,
          total_lessons: Number(item.total_lessons) || 0,
          completed_lessons: Number(item.completed_lessons) || 0,
        })),
      };
    } catch {
      // Fallback using getEnrollments
      const enrList = await api.getEnrollments();
      const completed = enrList.filter((e) => e.progress_percentage >= 100).length;
      const inProg = enrList.length - completed;
      const avgProg =
        enrList.length > 0
          ? Math.round(
              enrList.reduce((acc, e) => acc + (Number(e.progress_percentage) || 0), 0) /
                enrList.length
            )
          : 0;

      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      return {
        stats: {
          total_enrolled: enrList.length,
          in_progress: inProg,
          completed,
          average_progress: avgProg,
          completed_lessons_count: 0,
          study_hours: 0,
          streak_days: 0,
          weekly_study_hours: 0,
        },
        weekly_activity: days.map((d) => ({ day: d, hours: 0, height: '4%' })),
        course_progress: enrList.map((e) => ({
          enrollment_id: e.id,
          course_id: e.course?.id || e.course_id,
          course_title: e.course?.title || 'Course',
          course_slug: e.course?.slug || '',
          course_thumbnail: e.course?.thumbnail || '',
          category_name: (e.course as any)?.category_name || (typeof e.course?.category === 'object' ? (e.course?.category as any)?.name : '') || 'General',
          enrolled_at: e.enrolled_at,
          progress_percentage: Number(e.progress_percentage) || 0,
          status: e.status || 'active',
          total_lessons: 0,
          completed_lessons: 0,
          first_lesson_id: null,
          last_accessed_at: null,
          has_certificate: e.progress_percentage >= 100,
        })),
      };
    }
  },

  // Enrollments
  async getEnrollments(params?: { 
    tab?: 'all' | 'in_progress' | 'completed' | string;
    course?: number | string; 
    course_id?: number | string; 
    status?: string;
    search?: string;
  }): Promise<Enrollment[]> {
    try {
      const res = await apiClient.get('/student/enrollments/enrollments/', { params });
      const list = safeArray<Enrollment>(res.data);
      return list.map(normalizeEnrollment);
    } catch {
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
    const res = await apiClient.get('/student/enrollments/enrollments/', {
      params: {
        page: params?.page || 1,
        page_size: params?.page_size || 10,
        tab: params?.tab && params.tab !== 'all' ? params.tab : undefined,
        course_id: params?.course_id && String(params.course_id) !== 'all' ? params.course_id : undefined,
        status: params?.status && params.status !== 'all' ? params.status : undefined,
        search: params?.search || undefined,
        sort_by: params?.sort_by || undefined,
        include_stats: params?.include_stats ? 1 : undefined,
      },
    });
    const data = res.data;
    const list = safeArray<Enrollment>(data);
    return {
      count: typeof data?.count === 'number' ? data.count : list.length,
      next: data?.next ?? null,
      previous: data?.previous ?? null,
      results: list.map(normalizeEnrollment),
      stats: data?.stats,
    };
  },

  async getEnrollmentTabSummary(): Promise<{ all: number; in_progress: number; completed: number }> {
    try {
      const res = await apiClient.get('/student/enrollments/enrollments/tab-summary/');
      return {
        all: Number(res.data?.all) || 0,
        in_progress: Number(res.data?.in_progress) || 0,
        completed: Number(res.data?.completed) || 0,
      };
    } catch {
      return { all: 0, in_progress: 0, completed: 0 };
    }
  },

  async checkEnrollment(courseId: number | string): Promise<{ is_enrolled: boolean; enrollment: Enrollment | null }> {
    try {
      const res = await apiClient.get('/student/enrollments/enrollments/check/', { params: { course_id: courseId } });
      const data = res.data;
      if (data && data.is_enrolled && data.enrollment) {
        return {
          is_enrolled: true,
          enrollment: {
            ...data.enrollment,
            progress_percentage: Number(data.enrollment.progress_percentage) || 0,
            course: typeof data.enrollment.course === 'object' && data.enrollment.course !== null
              ? data.enrollment.course
              : data.enrollment.course_details || null
          }
        };
      }
      return { is_enrolled: false, enrollment: null };
    } catch {
      return { is_enrolled: false, enrollment: null };
    }
  },

  async enroll(courseId: number, studentId?: number): Promise<Enrollment> {
    const payload: { course: number; student_id?: number } = { course: courseId };
    if (studentId) {
      payload.student_id = studentId;
    }
    const res = await apiClient.post('/student/enrollments/enrollments/', payload);
    return res.data;
  },

  async getLessonProgress(): Promise<Array<{ id: number; lesson: number; is_completed: boolean }>> {
    try {
      const res = await apiClient.get('/student/learning-progress/progress/');
      return safeArray(res.data);
    } catch {
      return [];
    }
  },

  async toggleLessonComplete(enrollmentId?: number | null, lessonId?: number): Promise<{ completed: boolean; newProgress: number }> {
    try {
      const res = await apiClient.post(`/student/learning-progress/progress/toggle/`, { enrollment_id: enrollmentId, lesson_id: lessonId });
      return res.data;
    } catch {
      return { completed: true, newProgress: 100 };
    }
  },

  async revokeEnrollment(id: number): Promise<boolean> {
    try {
      const res = await apiClient.post(`/student/enrollments/enrollments/${id}/revoke/`);
      return !!res.data;
    } catch {
      try {
        await apiClient.patch(`/student/enrollments/enrollments/${id}/`, { status: 'cancelled' });
        return true;
      } catch {
        return false;
      }
    }
  },

  async resetEnrollmentProgress(id: number): Promise<boolean> {
    try {
      const res = await apiClient.post(`/student/enrollments/enrollments/${id}/reset-progress/`);
      return !!res.data;
    } catch {
      try {
        await apiClient.patch(`/student/enrollments/enrollments/${id}/`, { progress_percentage: 0, status: 'active' });
        return true;
      } catch {
        return false;
      }
    }
  },

  async reactivateEnrollment(id: number): Promise<boolean> {
    try {
      const res = await apiClient.post(`/student/enrollments/enrollments/${id}/reactivate/`);
      return !!res.data;
    } catch {
      try {
        await apiClient.patch(`/student/enrollments/enrollments/${id}/`, { status: 'active' });
        return true;
      } catch {
        return false;
      }
    }
  },

  async deleteEnrollment(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/student/enrollments/enrollments/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  // Quizzes
  async getQuizzes(): Promise<Quiz[]> {
    try {
      const res = await apiClient.get('/staff/quizzes/quizzes/');
      const raw = safeArray<any>(res.data);
      return raw.map((q: any) => ({
        ...q,
        total_marks: Number(q.total_marks) || 100,
        pass_percentage: Number(q.pass_percentage) || 50,
        duration_minutes: Number(q.duration_minutes) || 30,
        questions: Array.isArray(q.questions) ? q.questions : [],
      }));
    } catch {
      return [];
    }
  },

  async getQuiz(id: number): Promise<Quiz | null> {
    try {
      const res = await apiClient.get(`/staff/quizzes/quizzes/${id}/`);
      if (!res.data) return null;
      return {
        ...res.data,
        total_marks: Number(res.data.total_marks) || 100,
        pass_percentage: Number(res.data.pass_percentage) || 50,
        duration_minutes: Number(res.data.duration_minutes) || 30,
        questions: Array.isArray(res.data.questions) ? res.data.questions : [],
      };
    } catch {
      return null;
    }
  },

  async createQuiz(data: Partial<Quiz> & { course?: number }): Promise<Quiz | null> {
    try {
      const payload = { ...data, course: data.course ?? data.course_id };
      const res = await apiClient.post('/staff/quizzes/quizzes/', payload);
      return res.data;
    } catch {
      return null;
    }
  },

  async updateQuiz(id: number, data: Partial<Quiz> & { course?: number }): Promise<Quiz | null> {
    try {
      const payload = { ...data };
      if (payload.course === undefined && payload.course_id !== undefined) {
        payload.course = payload.course_id;
      }
      const res = await apiClient.patch(`/staff/quizzes/quizzes/${id}/`, payload);
      return res.data;
    } catch {
      return null;
    }
  },

  async deleteQuiz(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/staff/quizzes/quizzes/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  async uploadQuizQuestions(quizId: number, file: File, replaceExisting = false): Promise<any> {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('replace_existing', String(replaceExisting));
      const res = await apiClient.post(`/staff/quizzes/quizzes/${quizId}/upload-questions/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || 'Failed to upload questions file' };
    }
  },

  async parseQuizQuestionsDocument(file: File): Promise<any> {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiClient.post('/staff/quizzes/quizzes/parse-document/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    } catch (err: any) {
      return { error: err?.response?.data?.error || 'Failed to parse questions document' };
    }
  },

  async batchSaveQuizQuestions(quizId: number, questions: any[], replaceExisting = false): Promise<any> {
    try {
      const res = await apiClient.post(`/staff/quizzes/quizzes/${quizId}/batch-save-questions/`, {
        questions,
        replace_existing: replaceExisting,
      });
      return res.data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || 'Failed to save questions' };
    }
  },

  async submitQuiz(quizId: number, answers: Record<number, number>): Promise<any> {
    try {
      const res = await apiClient.post(`/staff/quizzes/quizzes/${quizId}/submit/`, { answers });
      return res.data;
    } catch (err: any) {
      return { success: false, error: err?.response?.data?.error || 'Failed to submit quiz' };
    }
  },

  async downloadQuizTemplate(format: 'docx' | 'txt' = 'docx'): Promise<Blob | null> {
    try {
      const res = await apiClient.get('/staff/quizzes/quizzes/sample-template/', {
        params: { file_format: format },
        responseType: 'blob',
      });
      return res.data;
    } catch {
      return null;
    }
  },

  // Live Classes & Zoom Meeting API Integration
  async getZoomIntegrationStatus(): Promise<ZoomIntegrationStatus | null> {
    try {
      const res = await apiClient.get('/staff/live-classes/live-classes/zoom-status/');
      return res.data;
    } catch {
      return null;
    }
  },

  async getLiveClasses(params?: { status?: string; provider?: string; course?: string | number }): Promise<LiveClass[]> {
    try {
      const res = await apiClient.get('/staff/live-classes/live-classes/', { params });
      return safeArray<LiveClass>(res.data);
    } catch {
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
    const res = await apiClient.get('/staff/live-classes/live-classes/', {
      params: {
        page: params?.page || 1,
        page_size: params?.page_size || 8,
        status: params?.status && params.status !== 'all' ? params.status : undefined,
        provider: params?.provider && params.provider !== 'all' ? params.provider : undefined,
        course: params?.course && String(params.course) !== 'all' ? params.course : undefined,
        search: params?.search || undefined,
        sort_by: params?.sort_by || undefined,
        include_stats: params?.include_stats ? 1 : undefined,
      },
    });
    const data = res.data;
    const list = safeArray<LiveClass>(data);
    return {
      count: typeof data?.count === 'number' ? data.count : list.length,
      next: data?.next ?? null,
      previous: data?.previous ?? null,
      results: list,
      stats: data?.stats,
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
      const res = await apiClient.post('/staff/live-classes/live-classes/', data);
      return res.data;
    } catch (err: any) {
      if (err?.response?.data?.detail) {
        throw new Error(err.response.data.detail);
      }
      return null;
    }
  },

  async updateLiveClass(id: number, data: Partial<LiveClass> & { course?: number; instructor?: number }): Promise<LiveClass | null> {
    try {
      const res = await apiClient.patch(`/staff/live-classes/live-classes/${id}/`, data);
      return res.data;
    } catch {
      return null;
    }
  },

  async deleteLiveClass(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/staff/live-classes/live-classes/${id}/`);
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
      const res = await apiClient.post(`/staff/live-classes/live-classes/${id}/start/`, { mark_live: markLive });
      return res.data;
    } catch {
      return null;
    }
  },

  async endLiveClass(id: number): Promise<(LiveClass & { zoom_ended?: boolean; zoom_message?: string }) | null> {
    try {
      const res = await apiClient.post(`/staff/live-classes/live-classes/${id}/end/`);
      return res.data;
    } catch {
      return null;
    }
  },

  async joinLiveClass(
    id: number
  ): Promise<{ id: number; zoom_meeting_id?: string | null; join_url: string; meeting_password?: string; status: string; can_join: boolean }> {
    const res = await apiClient.post(`/staff/live-classes/live-classes/${id}/join/`);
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
    try {
      const res = await apiClient.get('/staff/live-classes/zoom-webhooks/');
      return safeArray<ZoomWebhookLog>(res.data);
    } catch {
      return [];
    }
  },

  async cancelLiveClass(id: number): Promise<boolean> {
    try {
      await apiClient.patch(`/staff/live-classes/live-classes/${id}/`, { status: 'cancelled' });
      return true;
    } catch {
      return false;
    }
  },

  // Certificates
  async getCertificates(): Promise<Certificate[]> {
    try {
      const res = await apiClient.get('/staff/certificates/certificates/');
      return safeArray<Certificate>(res.data);
    } catch {
      return [];
    }
  },

  async claimCertificate(courseId: number): Promise<Certificate | null> {
    try {
      const res = await apiClient.post('/staff/certificates/certificates/claim/', { course_id: courseId });
      return res.data;
    } catch {
      return null;
    }
  },

  async verifyCertificate(code: string): Promise<Certificate | null> {
    try {
      const res = await apiClient.get(`/staff/certificates/certificates/verify/${encodeURIComponent(code)}/`);
      return res.data;
    } catch {
      return null;
    }
  },

  async approveCertificate(id: number): Promise<Certificate | null> {
    try {
      const res = await apiClient.post(`/staff/certificates/certificates/${id}/approve/`);
      return res.data;
    } catch {
      try {
        const patchRes = await apiClient.patch(`/staff/certificates/certificates/${id}/`, { status: 'approved' });
        return patchRes.data;
      } catch {
        return null;
      }
    }
  },

  async rejectCertificate(id: number): Promise<Certificate | null> {
    try {
      const res = await apiClient.post(`/staff/certificates/certificates/${id}/reject/`);
      return res.data;
    } catch {
      try {
        const patchRes = await apiClient.patch(`/staff/certificates/certificates/${id}/`, { status: 'rejected' });
        return patchRes.data;
      } catch {
        return null;
      }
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
      const res = await apiClient.get('/staff/assignments/assignments/', { params });
      return safeArray<Assignment>(res.data);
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
    const res = await apiClient.get('/staff/assignments/assignments/', {
      params: {
        page: params?.page || 1,
        page_size: params?.page_size || 10,
        course: params?.course && String(params.course) !== 'all' ? params.course : undefined,
        instructor: params?.instructor && String(params.instructor) !== 'all' ? params.instructor : undefined,
        search: params?.search || undefined,
        status: params?.status && params.status !== 'all' ? params.status : undefined,
        sort_by: params?.sort_by || undefined,
        include_stats: params?.include_stats ? 1 : undefined,
      },
    });
    const data = res.data;
    const list = safeArray<Assignment>(data);
    return {
      count: typeof data?.count === 'number' ? data.count : list.length,
      next: data?.next ?? null,
      previous: data?.previous ?? null,
      results: list,
      stats: data?.stats,
    };
  },

  async createAssignment(data: Partial<Assignment> & { course?: number; instructor?: number; instructor_id?: number }): Promise<Assignment | null> {
    try {
      const res = await apiClient.post('/staff/assignments/assignments/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async updateAssignment(id: number, data: Partial<Assignment> & { course?: number; instructor?: number; instructor_id?: number }): Promise<Assignment | null> {
    try {
      const res = await apiClient.patch(`/staff/assignments/assignments/${id}/`, data);
      return res.data;
    } catch {
      return null;
    }
  },

  async deleteAssignment(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/staff/assignments/assignments/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  async getStudentAssignments(params?: {
    tab?: 'all' | 'pending' | 'submitted' | 'graded' | string;
    course?: number | string;
    search?: string;
  }): Promise<Assignment[]> {
    try {
      const res = await apiClient.get('/staff/assignments/assignments/', { params });
      const list = safeArray<Assignment>(res.data);
      return list.map((item: any) => ({
        ...item,
        total_points: Number(item.total_points || item.total_marks) || 100,
        grade: item.grade !== null && item.grade !== undefined ? Number(item.grade) : undefined,
        submission_status: item.submission_status || (item.grade !== undefined ? 'graded' : 'pending'),
      }));
    } catch {
      return [];
    }
  },

  async getAssignmentTabSummary(): Promise<AssignmentTabSummary> {
    try {
      const res = await apiClient.get('/staff/assignments/assignments/tab-summary/');
      return {
        all: Number(res.data?.all) || 0,
        pending: Number(res.data?.pending) || 0,
        submitted: Number(res.data?.submitted) || 0,
        graded: Number(res.data?.graded) || 0,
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
      let payload: FormData | any = data;
      const isFormData = data instanceof FormData;
      if (!isFormData) {
        payload = new FormData();
        if (data.repo_url) payload.append('repo_url', data.repo_url);
        if (data.notes) payload.append('notes', data.notes);
        if (data.file) payload.append('file', data.file);
      }
      const res = await apiClient.post(`/staff/assignments/assignments/${id}/submit/`, payload, {
        headers: { 'Content-Type': undefined },
      });
      return res.data?.assignment || res.data || null;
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
      const res = await apiClient.get('/staff/assignments/assignments/', { params });
      return safeArray<Assignment>(res.data);
    } catch {
      return [];
    }
  },

  async getAssignmentSubmissions(assignmentId?: number): Promise<AssignmentSubmission[]> {
    try {
      const params = assignmentId ? { assignment: assignmentId } : undefined;
      const res = await apiClient.get('/staff/assignments/assignment-submissions/', { params });
      return safeArray<AssignmentSubmission>(res.data);
    } catch {
      return [];
    }
  },

  async gradeAssignmentSubmission(id: number, data: { marks_obtained?: number | null; feedback: string; status?: string }): Promise<any> {
    try {
      const res = await apiClient.patch(`/staff/assignments/assignment-submissions/${id}/`, data);
      return res.data;
    } catch {
      return null;
    }
  },

  // Platform Stats & BI
  async getAdminDashboard(timeRange = 'Last 30 Days'): Promise<AdminDashboardData | null> {
    try {
      const res = await apiClient.get('/admin/dashboard/', {
        params: { time_range: timeRange }
      });
      return res.data;
    } catch (err) {
      console.error('Failed to load admin dashboard telemetry:', err);
      return null;
    }
  },

  async getPlatformStats(): Promise<PlatformStats> {
    try {
      const res = await apiClient.get('/admin/dashboard/');
      const data = res.data?.overview || res.data || {};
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
      const res = await apiClient.get('/student/community/community-posts/');
      const raw = safeArray<any>(res.data);
      return raw.map((p: any) => ({
        ...p,
        author_name: p.author_name || (p.user_name || 'Community Member'),
        author_avatar: p.author_avatar || '',
        author_role: p.author_role || 'Student',
        category: p.category || 'Architecture & Security',
        tags: Array.isArray(p.tags) ? p.tags : ['General'],
        upvotes: Number(p.upvotes) || 0,
        replies_count: Number(p.replies_count) || (Array.isArray(p.comments) ? p.comments.length : 0),
        comments: Array.isArray(p.comments) ? p.comments : [],
        is_pinned: Boolean(p.is_pinned),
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
      const res = await apiClient.post('/student/community/community-posts/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async upvoteCommunityPost(id: number): Promise<boolean> {
    try {
      await apiClient.post(`/student/community/community-posts/${id}/upvote/`);
      return true;
    } catch {
      return false;
    }
  },

  async togglePinPost(id: number, isPinned: boolean): Promise<boolean> {
    try {
      await apiClient.patch(`/student/community/community-posts/${id}/`, { is_pinned: isPinned });
      return true;
    } catch {
      return false;
    }
  },

  async replyToCommunityPost(id: number, comment: string): Promise<CommunityComment | null> {
    try {
      const res = await apiClient.post(`/student/community/community-posts/${id}/reply/`, { comment });
      return res.data;
    } catch {
      return null;
    }
  },

  async deleteCommunityPost(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/student/community/community-posts/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  // Direct Messaging
  async getConversations(): Promise<ChatConversation[]> {
    try {
      const res = await apiClient.get('/staff/messaging/conversations/');
      return safeArray<ChatConversation>(res.data);
    } catch {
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

  // Wishlist
  async getWishlist(): Promise<any[]> {
    try {
      const res = await apiClient.get('/staff/courses/wishlist/');
      return safeArray<any>(res.data);
    } catch {
      return [];
    }
  },

  async addToWishlist(courseId: number): Promise<any> {
    try {
      const res = await apiClient.post('/staff/courses/wishlist/', { course_id: courseId });
      return res.data;
    } catch {
      return null;
    }
  },

  async toggleWishlist(courseId: number): Promise<any> {
    try {
      const res = await apiClient.post('/staff/courses/wishlist/toggle/', { course_id: courseId });
      return res.data;
    } catch {
      return null;
    }
  },

  async removeFromWishlist(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/staff/courses/wishlist/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  // Reviews
  async getReviews(params?: { is_approved?: boolean; course?: number }): Promise<Review[]> {
    try {
      const res = await apiClient.get('/student/reviews/course-reviews/', { params });
      const raw = safeArray<any>(res.data);
      return raw.map((r: any) => ({
        id: r.id,
        course_id: r.course_id || (typeof r.course === 'object' ? r.course?.id : r.course) || 0,
        course_title: r.course_title || (typeof r.course === 'object' ? r.course?.title : '') || 'Curriculum Course',
        course_category: r.course_category || (typeof r.course === 'object' ? r.course?.category?.name : '') || 'Software Engineering',
        student_id: r.student_id || (typeof r.student === 'object' ? r.student?.id : r.student) || 0,
        student_name: r.student_name || (r.student?.first_name ? `${r.student.first_name} ${r.student.last_name || ''}`.trim() : (r.student?.email || 'Verified Scholar')),
        student_avatar: r.student_avatar || r.student?.profile_image || '',
        rating: Number(r.rating) || 5,
        review_title: r.review_title || 'Outstanding learning experience',
        comment: r.comment || r.review_text || '',
        is_approved: r.is_approved !== undefined ? Boolean(r.is_approved) : false,
        created_at: r.created_at || new Date().toISOString(),
        response: r.response,
      }));
    } catch {
      return [];
    }
  },

  async createReview(data: { course: number; rating: number; review_title?: string; review_text: string }): Promise<Review | null> {
    try {
      const res = await apiClient.post('/student/reviews/course-reviews/', data);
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
        comment: r.comment || r.review_text || data.review_text,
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
      await apiClient.post(`/student/reviews/course-reviews/${id}/approve/`);
      return true;
    } catch {
      try {
        await apiClient.patch(`/student/reviews/course-reviews/${id}/`, { is_approved: true });
        return true;
      } catch {
        return false;
      }
    }
  },

  async rejectReview(id: number): Promise<boolean> {
    try {
      await apiClient.post(`/student/reviews/course-reviews/${id}/reject/`);
      return true;
    } catch {
      try {
        await apiClient.patch(`/student/reviews/course-reviews/${id}/`, { is_approved: false });
        return true;
      } catch {
        return false;
      }
    }
  },

  async deleteReview(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/student/reviews/course-reviews/${id}/`);
      return true;
    } catch {
      return false;
    }
  },

  async getStaffReviews(): Promise<Review[]> {
    try {
      const res = await apiClient.get('/student/reviews/course-reviews/');
      return safeArray<Review>(res.data);
    } catch {
      return [];
    }
  },

  async respondToReview(id: number, response: string): Promise<any> {
    try {
      const res = await apiClient.post(`/student/reviews/course-reviews/${id}/respond/`, { response });
      return res.data;
    } catch {
      return null;
    }
  },

  // Staff Attendance & Students
  async getAttendanceRecords(): Promise<AttendanceRecord[]> {
    try {
      const res = await apiClient.get('/staff/attendance/attendance-records/');
      return safeArray<AttendanceRecord>(res.data);
    } catch {
      return [];
    }
  },

  async getStaffStudents(params: {
    page: number;
    pageSize: number;
    search: string;
    status: 'all' | 'active' | 'inactive';
  }): Promise<StaffStudentsPage> {
    const res = await apiClient.get('/student/student-profiles/', {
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
        progress_average: typeof s.progress_average === 'number' ? s.progress_average : 0,
        last_active: s.last_active || 'Active',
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
    const res = await apiClient.post('/student/student-profiles/create-student/', data);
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

  async getStaffReports(): Promise<any> {
    const res = await apiClient.get('/admin/reports/');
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
      const res = await apiClient.get(`/admin/audit-logs/audit-logs/${qs ? `?${qs}` : ''}`);
      return safeArray<AuditLogEntry>(res.data);
    } catch {
      return [];
    }
  },

  async getAuditLogStats(): Promise<AuditLogStats | null> {
    try {
      const res = await apiClient.get('/admin/audit-logs/audit-logs/stats/');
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
      const res = await apiClient.get(`/admin/audit-logs/audit-logs/export_csv/${qs ? `?${qs}` : ''}`, {
        responseType: 'blob'
      });
      return res.data;
    } catch {
      return null;
    }
  },

  // System Notifications & Client Notification Center
  async getNotifications(scope?: 'all' | 'me'): Promise<SystemNotification[]> {
    try {
      const url = scope === 'all' ? '/student/notifications/notifications/?scope=all' : '/student/notifications/notifications/';
      const res = await apiClient.get(url);
      return safeArray<SystemNotification>(res.data);
    } catch {
      return [];
    }
  },

  async getMyNotifications(params?: { is_read?: boolean; notification_type?: string }): Promise<UserNotification[]> {
    try {
      const res = await apiClient.get('/student/notifications/notifications/', { params });
      return safeArray<UserNotification>(res.data);
    } catch {
      return [];
    }
  },

  async getUnreadNotificationCount(): Promise<number> {
    try {
      const res = await apiClient.get('/student/notifications/notifications/unread-count/');
      return typeof res.data?.unread_count === 'number' ? res.data.unread_count : 0;
    } catch {
      return 0;
    }
  },

  async markNotificationRead(id: number): Promise<UserNotification | null> {
    try {
      const res = await apiClient.post(`/student/notifications/notifications/${id}/mark-read/`);
      return res.data;
    } catch {
      return null;
    }
  },

  async markAllNotificationsRead(): Promise<boolean> {
    try {
      await apiClient.post('/student/notifications/notifications/mark-all-read/');
      return true;
    } catch {
      return false;
    }
  },

  async clearReadNotifications(): Promise<boolean> {
    try {
      await apiClient.post('/student/notifications/notifications/clear-read/');
      return true;
    } catch {
      return false;
    }
  },

  async getNotificationPreferences(): Promise<NotificationPreferences | null> {
    try {
      const res = await apiClient.get('/student/notifications/notification-preferences/me/');
      return res.data;
    } catch {
      return null;
    }
  },

  async updateNotificationPreferences(
    data: Partial<NotificationPreferences>
  ): Promise<NotificationPreferences | null> {
    try {
      const res = await apiClient.patch('/student/notifications/notification-preferences/me/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async createNotification(data: Partial<SystemNotification>): Promise<SystemNotification | null> {
    try {
      const res = await apiClient.post('/student/notifications/notifications/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  async deleteNotification(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/student/notifications/notifications/${id}/`);
      return true;
    } catch {
      return false;
    }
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

  // Email Marketing Campaigns
  async getCampaigns(): Promise<EmailCampaign[]> {
    try {
      const res = await apiClient.get('/admin/email-marketing/email-campaigns/');
      return safeArray<EmailCampaign>(res.data);
    } catch {
      return [];
    }
  },

  async createCampaign(data: Partial<EmailCampaign>): Promise<EmailCampaign | null> {
    try {
      const res = await apiClient.post('/admin/email-marketing/email-campaigns/', data);
      return res.data;
    } catch {
      return null;
    }
  },

  // Staff Monthly Analytics & Client Directory
  async getStaffMonthlyAnalytics(period: '6m' | '12m' = '12m'): Promise<StaffMonthlyAnalyticsResponse | null> {
    try {
      const res = await apiClient.get('/staff/monthly-analytics/', { params: { period } });
      return res.data;
    } catch {
      return null;
    }
  },

  async getStaffClients(params?: { search?: string; filter?: string }): Promise<StaffClientsResponse | null> {
    try {
      const res = await apiClient.get('/staff/clients/', { params });
      return res.data;
    } catch {
      return null;
    }
  },

  // Single Unified Staff Dashboard Endpoint
  async getStaffDashboard(period: '6m' | '12m' = '12m'): Promise<StaffDashboardResponse | null> {
    try {
      const res = await apiClient.get('/staff/dashboard/', { params: { period } });
      return res.data;
    } catch {
      return null;
    }
  }
};
