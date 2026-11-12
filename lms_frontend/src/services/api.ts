import axios from 'axios';
import { 
  User, 
  Course, 
  CourseCategory, 
  Enrollment, 
  Quiz, 
  LiveClass, 
  Certificate, 
  PlatformStats,
  Order,
  Coupon
} from '../types';
import {
  mockUsers,
  mockCategories,
  mockCourses,
  mockEnrollments,
  mockQuizzes,
  mockLiveClasses,
  mockCertificates,
  mockPlatformStats,
  mockOrders,
  mockCoupons,
  mockCommunityPosts,
  mockConversations,
  mockChatMessages,
  mockSubscriptions,
  mockStudentPayments,
  mockWishlist,
  mockAssignments,
  mockStaffReviews,
  mockAttendanceRecords,
  mockStaffStudents,
  mockStaffReports,
} from './mockData';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 8000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('zenler_access_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function safeArray<T>(data: any, fallback: T[], preferFallbackIfEmpty: boolean = true): T[] {
  let arr: T[] | null = null;
  if (Array.isArray(data)) {
    arr = data;
  } else if (data && typeof data === 'object' && Array.isArray(data.results)) {
    arr = data.results;
  }
  if (arr) {
    if (arr.length === 0 && preferFallbackIfEmpty) {
      return fallback;
    }
    return arr;
  }
  return fallback;
}

// Local state cache for live edits during demo mode
let localCourses: Course[] = [...mockCourses];
let localEnrollments: Enrollment[] = [...mockEnrollments];
let localLiveClasses: LiveClass[] = [...mockLiveClasses];
let localUsers: User[] = [...mockUsers];
let localCertificates: Certificate[] = [...mockCertificates];

export const api = {
  // Authentication
  async login(email: string, _password?: string): Promise<{ access: string; refresh: string; user: User }> {
    try {
      const response = await apiClient.post('/auth/login/', { email, password: _password });
      const token = response.data.access;
      const refresh = response.data.refresh;

      localStorage.setItem('zenler_access_token', token);
      if (refresh) {
        localStorage.setItem('zenler_refresh_token', refresh);
      }

      const userRes = await apiClient.get('/accounts/users/me/', {
        headers: { Authorization: `Bearer ${token}` },
      });

      const userData: User = {
        ...userRes.data,
        role: userRes.data.role || (userRes.data.is_superuser ? 'admin' : userRes.data.is_staff ? 'instructor' : 'student'),
      };

      localStorage.setItem('zenler_user', JSON.stringify(userData));
      localStorage.setItem('zenler_role', userData.role);

      return {
        access: token,
        refresh,
        user: userData,
      };
    } catch {
      // Demo fallback: find user or fallback to student
      const user = localUsers.find((u) => u.email.toLowerCase() === email.toLowerCase()) || localUsers[0];
      const token = `mock_jwt_token_${user.id}_${Date.now()}`;
      return {
        access: token,
        refresh: `mock_refresh_${token}`,
        user,
      };
    }
  },

  async register(data: { email: string; username: string; first_name: string; last_name: string; password?: string; role?: string }): Promise<User> {
    try {
      const res = await apiClient.post('/accounts/auth/register/', data);
      const rawUser = res.data.user || res.data;
      const userRole = rawUser.role || (rawUser.is_superuser ? 'admin' : rawUser.is_staff ? 'instructor' : (data.role as any) || 'student');
      const user: User = {
        ...rawUser,
        role: userRole,
      };

      if (res.data.tokens?.access) {
        localStorage.setItem('zenler_access_token', res.data.tokens.access);
        if (res.data.tokens.refresh) {
          localStorage.setItem('zenler_refresh_token', res.data.tokens.refresh);
        }
      }
      localStorage.setItem('zenler_user', JSON.stringify(user));
      localStorage.setItem('zenler_role', user.role);

      return user;
    } catch {
      const newUser: User = {
        id: Date.now(),
        email: data.email,
        username: data.username,
        first_name: data.first_name,
        last_name: data.last_name,
        role: (data.role as any) || 'student',
        is_active: true,
        is_verified: true,
        is_staff: data.role === 'instructor' || data.role === 'admin',
        is_superuser: data.role === 'admin',
        created_at: new Date().toISOString(),
      };
      localUsers.push(newUser);
      return newUser;
    }
  },

  async getCurrentUser(): Promise<User> {
    try {
      const res = await apiClient.get('/accounts/users/me/');
      return {
        ...res.data,
        role: res.data.role || (res.data.is_superuser ? 'admin' : res.data.is_staff ? 'instructor' : 'student'),
      };
    } catch {
      return localUsers[0];
    }
  },

  // Categories
  async getCategories(): Promise<CourseCategory[]> {
    try {
      const res = await apiClient.get('/courses/categories/');
      return safeArray<CourseCategory>(res.data, mockCategories);
    } catch {
      return mockCategories;
    }
  },

  // Courses
  async getCourses(params?: { category?: string; level?: string; search?: string }): Promise<Course[]> {
    try {
      const res = await apiClient.get('/courses/courses/', { params });
      const rawList = safeArray<any>(res.data, [], false);
      if (rawList.length > 0) {
        const mappedBackend: Course[] = rawList.map((c: any) => ({
          ...c,
          price: Number(c.price) || 0,
          discount_price: c.discount_price ? Number(c.discount_price) : undefined,
          rating: c.rating || 4.9,
          reviews_count: c.reviews_count || 12,
          students_count: c.students_count || 50,
          sections: Array.isArray(c.sections) ? c.sections : [],
          category: typeof c.category === 'object' && c.category !== null 
            ? c.category 
            : (mockCategories.find(cat => cat.id === c.category) || mockCategories[0]),
          instructor_name: c.instructor_name || 'Dr. Sarah Jenkins',
        }));
        const backendIds = new Set(mappedBackend.map(b => b.id));
        const additional = localCourses.filter(lc => !backendIds.has(lc.id));
        return [...mappedBackend, ...additional];
      }
      return localCourses;
    } catch {
      let filtered = [...localCourses];
      if (params?.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(c => c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q));
      }
      if (params?.category) {
        filtered = filtered.filter(c => c.category?.slug === params.category);
      }
      if (params?.level && params.level !== 'all') {
        filtered = filtered.filter(c => c.course_level === params.level);
      }
      return filtered;
    }
  },

  async getCourseById(id: number | string): Promise<Course | null> {
    try {
      const res = await apiClient.get(`/courses/courses/${id}/`);
      return res.data;
    } catch {
      const found = localCourses.find(c => c.id.toString() === id.toString() || c.slug === id.toString());
      return found || null;
    }
  },

  async createCourse(courseData: Partial<Course>): Promise<Course> {
    try {
      const res = await apiClient.post('/courses/courses/', courseData);
      return res.data;
    } catch {
      const newCourse: Course = {
        id: Date.now(),
        title: courseData.title || 'Untitled Course',
        slug: (courseData.title || 'course').toLowerCase().replace(/\s+/g, '-'),
        subtitle: courseData.subtitle || '',
        description: courseData.description || '',
        thumbnail: courseData.thumbnail || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=80',
        course_level: courseData.course_level || 'beginner',
        language: courseData.language || 'English',
        duration_minutes: courseData.duration_minutes || 60,
        price: courseData.price || 49.99,
        discount_price: courseData.discount_price,
        access_type: courseData.access_type || 'paid',
        status: courseData.status || 'published',
        approval_status: 'approved',
        rating: 5.0,
        reviews_count: 0,
        students_count: 0,
        category: mockCategories[0],
        instructor_id: 2,
        instructor_name: 'Dr. Sarah Jenkins',
        sections: courseData.sections || [],
        created_at: new Date().toISOString(),
      };
      localCourses = [newCourse, ...localCourses];
      return newCourse;
    }
  },

  async updateCourse(id: number, updates: Partial<Course>): Promise<Course> {
    try {
      const res = await apiClient.patch(`/courses/courses/${id}/`, updates);
      return res.data;
    } catch {
      localCourses = localCourses.map(c => c.id === id ? { ...c, ...updates } : c);
      const updated = localCourses.find(c => c.id === id);
      return updated!;
    }
  },

  async deleteCourse(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/courses/courses/${id}/`);
      return true;
    } catch {
      localCourses = localCourses.filter(c => c.id !== id);
      return true;
    }
  },

  // Enrollments
  async getEnrollments(): Promise<Enrollment[]> {
    try {
      const res = await apiClient.get('/enrollments/enrollments/');
      return safeArray<Enrollment>(res.data, localEnrollments);
    } catch {
      return localEnrollments;
    }
  },

  async enroll(courseId: number): Promise<Enrollment> {
    try {
      const res = await apiClient.post('/enrollments/enrollments/', { course: courseId });
      return res.data;
    } catch {
      const course = localCourses.find(c => c.id === courseId) || localCourses[0];
      const existing = localEnrollments.find(e => e.course_id === courseId);
      if (existing) return existing;

      const newEnrollment: Enrollment = {
        id: Date.now(),
        student_id: 1,
        course_id: course.id,
        course: course,
        enrolled_at: new Date().toISOString(),
        progress_percentage: 0,
        status: 'active',
      };
      localEnrollments = [newEnrollment, ...localEnrollments];
      return newEnrollment;
    }
  },

  async toggleLessonComplete(enrollmentId: number, lessonId: number): Promise<{ completed: boolean; newProgress: number }> {
    try {
      const res = await apiClient.post(`/learning-progress/progress/toggle/`, { enrollment_id: enrollmentId, lesson_id: lessonId });
      return res.data;
    } catch {
      const enrollment = localEnrollments.find(e => e.id === enrollmentId);
      if (enrollment) {
        enrollment.progress_percentage = Math.min(100, Math.round(enrollment.progress_percentage + 15));
        if (enrollment.progress_percentage >= 100) {
          enrollment.status = 'completed';
          // auto award certificate if not present
          if (!localCertificates.find(c => c.course_title === enrollment.course.title)) {
            localCertificates.push({
              id: Date.now(),
              certificate_number: `ZEN-2026-${Math.floor(10000 + Math.random() * 90000)}B`,
              course_title: enrollment.course.title,
              student_name: 'Alex Morgan',
              issue_date: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
              instructor_name: enrollment.course.instructor_name,
              verification_url: `https://zenler.io/verify/ZEN-${Date.now()}`,
              grade_percentage: 98.0,
            });
          }
        }
        return { completed: true, newProgress: enrollment.progress_percentage };
      }
      return { completed: true, newProgress: 50 };
    }
  },

  // Quizzes
  async getQuizzes(): Promise<Quiz[]> {
    try {
      const res = await apiClient.get('/quizzes/quizzes/');
      return safeArray<Quiz>(res.data, mockQuizzes);
    } catch {
      return mockQuizzes;
    }
  },

  async getQuiz(id: number): Promise<Quiz | null> {
    try {
      const res = await apiClient.get(`/quizzes/quizzes/${id}/`);
      return res.data;
    } catch {
      return mockQuizzes.find(q => q.id === id) || mockQuizzes[0];
    }
  },

  // Live Classes
  async getLiveClasses(): Promise<LiveClass[]> {
    try {
      const res = await apiClient.get('/live-classes/live-classes/');
      return safeArray<LiveClass>(res.data, localLiveClasses);
    } catch {
      return localLiveClasses;
    }
  },

  async toggleRegisterLiveClass(id: number): Promise<LiveClass> {
    try {
      const res = await apiClient.post(`/live-classes/live-classes/${id}/register/`);
      return res.data;
    } catch {
      localLiveClasses = localLiveClasses.map(lc => {
        if (lc.id === id) {
          const registered = !lc.is_registered;
          return {
            ...lc,
            is_registered: registered,
            participants_count: registered ? lc.participants_count + 1 : lc.participants_count - 1
          };
        }
        return lc;
      });
      return localLiveClasses.find(lc => lc.id === id)!;
    }
  },

  // Certificates
  async getCertificates(): Promise<Certificate[]> {
    try {
      const res = await apiClient.get('/certificates/certificates/');
      return safeArray<Certificate>(res.data, localCertificates);
    } catch {
      return localCertificates;
    }
  },

  // Admin & Analytics
  async getPlatformStats(): Promise<PlatformStats> {
    try {
      const res = await apiClient.get('/analytics/overview/');
      return res.data;
    } catch {
      return mockPlatformStats;
    }
  },

  async getUsers(): Promise<User[]> {
    try {
      const res = await apiClient.get('/accounts/users/');
      return safeArray<User>(res.data, localUsers);
    } catch {
      return localUsers;
    }
  },

  async toggleUserActive(userId: number): Promise<User> {
    try {
      const res = await apiClient.post(`/accounts/users/${userId}/toggle-active/`);
      return res.data;
    } catch {
      localUsers = localUsers.map(u => u.id === userId ? { ...u, is_active: !u.is_active } : u);
      return localUsers.find(u => u.id === userId)!;
    }
  },

  async getCoupons(): Promise<Coupon[]> {
    try {
      const res = await apiClient.get('/coupons/coupons/');
      return safeArray<Coupon>(res.data, mockCoupons);
    } catch {
      return mockCoupons;
    }
  },

  async getOrders(): Promise<Order[]> {
    try {
      const res = await apiClient.get('/payments/orders/');
      return safeArray<Order>(res.data, mockOrders);
    } catch {
      return mockOrders;
    }
  },

  // Student Community
  async getCommunityPosts(): Promise<any[]> {
    try {
      const res = await apiClient.get('/community/posts/');
      return safeArray<any>(res.data, mockCommunityPosts);
    } catch {
      return mockCommunityPosts;
    }
  },

  async createCommunityPost(data: { title: string; content: string; category: string }): Promise<any> {
    try {
      const res = await apiClient.post('/community/posts/', data);
      return res.data;
    } catch {
      const newPost = {
        id: Date.now(),
        author_name: 'Alex Morgan',
        author_role: 'Student',
        author_avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        title: data.title,
        content: data.content,
        category: data.category,
        tags: ['Discussion'],
        upvotes: 1,
        replies_count: 0,
        is_pinned: false,
        created_at: new Date().toISOString()
      };
      mockCommunityPosts.unshift(newPost);
      return newPost;
    }
  },

  // Student Messages
  async getConversations(): Promise<any[]> {
    try {
      const res = await apiClient.get('/messaging/conversations/');
      return safeArray<any>(res.data, mockConversations);
    } catch {
      return mockConversations;
    }
  },

  async getChatMessages(conversationId: number): Promise<any[]> {
    try {
      const res = await apiClient.get(`/messaging/messages/?conversation=${conversationId}`);
      return safeArray<any>(res.data, mockChatMessages.filter(m => m.conversation_id === conversationId));
    } catch {
      return mockChatMessages.filter(m => m.conversation_id === conversationId);
    }
  },

  async sendChatMessage(conversationId: number, content: string): Promise<any> {
    try {
      const res = await apiClient.post(`/messaging/messages/`, { conversation: conversationId, content });
      return res.data;
    } catch {
      const newMsg = {
        id: Date.now(),
        conversation_id: conversationId,
        sender_id: 1,
        sender_name: 'Alex Morgan',
        content,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        is_me: true
      };
      mockChatMessages.push(newMsg);
      return newMsg;
    }
  },

  // Student Subscriptions
  async getSubscriptions(): Promise<any[]> {
    try {
      const res = await apiClient.get('/subscriptions/subscriptions/');
      return safeArray<any>(res.data, mockSubscriptions);
    } catch {
      return mockSubscriptions;
    }
  },

  // Student Payments
  async getStudentPayments(): Promise<any[]> {
    try {
      const res = await apiClient.get('/payments/payments/my/');
      return safeArray<any>(res.data, mockStudentPayments);
    } catch {
      return mockStudentPayments;
    }
  },

  // Student Wishlist
  async getWishlist(): Promise<any[]> {
    try {
      const res = await apiClient.get('/courses/wishlist/');
      return safeArray<any>(res.data, mockWishlist);
    } catch {
      return mockWishlist;
    }
  },

  async removeFromWishlist(id: number): Promise<boolean> {
    try {
      await apiClient.delete(`/courses/wishlist/${id}/`);
      return true;
    } catch {
      const idx = mockWishlist.findIndex(w => w.id === id);
      if (idx !== -1) mockWishlist.splice(idx, 1);
      return true;
    }
  },

  // Student Assignments
  async getStudentAssignments(): Promise<any[]> {
    try {
      const res = await apiClient.get('/assignments/assignments/');
      return safeArray<any>(res.data, mockAssignments);
    } catch {
      return mockAssignments;
    }
  },

  // Staff & Reviews
  async getStaffReviews(): Promise<any[]> {
    try {
      const res = await apiClient.get('/reviews/reviews/');
      return safeArray<any>(res.data, mockStaffReviews);
    } catch {
      return mockStaffReviews;
    }
  },

  async respondToReview(id: number, response: string): Promise<any> {
    try {
      const res = await apiClient.post(`/reviews/reviews/${id}/respond/`, { response });
      return res.data;
    } catch {
      const review = mockStaffReviews.find(r => r.id === id);
      if (review) review.response = response;
      return review;
    }
  },

  // Staff Attendance
  async getAttendanceRecords(): Promise<any[]> {
    try {
      const res = await apiClient.get('/attendance/records/');
      return safeArray<any>(res.data, mockAttendanceRecords);
    } catch {
      return mockAttendanceRecords;
    }
  },

  // Staff Students Roster
  async getStaffStudents(): Promise<any[]> {
    try {
      const res = await apiClient.get('/students/students/');
      return safeArray<any>(res.data, mockStaffStudents);
    } catch {
      return mockStaffStudents;
    }
  },

  // Staff Analytics Reports
  async getStaffReports(): Promise<any> {
    try {
      const res = await apiClient.get('/analytics/instructor-reports/');
      return res.data;
    } catch {
      return mockStaffReports;
    }
  }
};
