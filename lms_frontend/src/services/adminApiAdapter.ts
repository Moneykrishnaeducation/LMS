import type { AxiosInstance } from 'axios';
import type {
  AdminDashboardData,
  AdminRecentUser,
  AdminRevenueDataset,
  AdminRevenuePoint,
  AdminTopCourse,
  Assignment,
  AssignmentSubmission,
  Certificate,
  Course,
  CourseCategory,
  Enrollment,
  LiveClass,
  Quiz,
  RoleType,
  User,
} from '../types';

export function extractArray(data: unknown): any[] {
  if (Array.isArray(data)) {
    return data.filter((item) => item != null && typeof item === 'object');
  }
  if (data && typeof data === 'object' && Array.isArray((data as any).results)) {
    return (data as any).results.filter((item: any) => item != null && typeof item === 'object');
  }
  return [];
}

/**
 * Fetches all pages of a DRF PageNumberPagination endpoint (capped safely at maxPages).
 * Handles both paginated `{ count, next, results }` responses and plain arrays.
 */
export async function fetchAllPages(
  client: AxiosInstance,
  url: string,
  params?: Record<string, unknown>,
  maxPages = 10
): Promise<{ items: any[]; totalCount: number }> {
  const firstRes = await client.get(url, { params: { ...(params || {}), page: 1 } });
  const firstData = firstRes.data;
  if (Array.isArray(firstData)) {
    return { items: firstData.filter(Boolean), totalCount: firstData.length };
  }

  const collected = extractArray(firstData);
  const totalCount = typeof firstData?.count === 'number' ? firstData.count : collected.length;
  const pageSize = collected.length || 20;
  const totalPages = Math.min(maxPages, Math.ceil(totalCount / pageSize));

  if (firstData?.next && totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        client
          .get(url, { params: { ...(params || {}), page: i + 2 } })
          .then((r) => extractArray(r.data))
          .catch(() => [])
      )
    );
    for (const batch of rest) {
      collected.push(...batch);
    }
  }

  return { items: collected, totalCount };
}

export function normalizeBackendRole(raw: any): RoleType {
  const role = String(raw?.role || '').trim().toLowerCase();
  if (role === 'admin' || role === 'super_admin' || raw?.is_superuser) return 'admin';
  if (role === 'instructor') return 'instructor';
  if (role === 'staff' || raw?.is_staff) return 'staff';
  return 'student';
}

export function normalizeAdminUser(u: any): User {
  const role = normalizeBackendRole(u);
  const fullName =
    `${u?.first_name || ''} ${u?.last_name || ''}`.trim() ||
    u?.full_name ||
    u?.username ||
    u?.email ||
    'User';
  return {
    ...u,
    id: u.id,
    email: u.email || '',
    username: u.username || '',
    first_name: u.first_name || '',
    last_name: u.last_name || '',
    full_name: fullName,
    phone: u.phone ?? u.phone_number ?? '',
    profile_image: u.profile_image || u.avatar_url || undefined,
    role,
    is_active: u.is_active !== false,
    is_verified: Boolean(u.is_verified ?? u.is_email_verified),
    is_staff: Boolean(u.is_staff),
    is_superuser: Boolean(u.is_superuser),
    created_at: u.created_at || u.date_joined || undefined,
  } as User;
}

export function normalizeAdminCategory(c: any, courseCountMap?: Map<number, number>): CourseCategory {
  return {
    ...c,
    id: c.id,
    name: c.name || '',
    slug: c.slug || '',
    description: c.description || '',
    image: c.image || c.image_url || '📁',
    is_active: c.is_active !== false,
    course_count:
      typeof c.course_count === 'number'
        ? c.course_count
        : courseCountMap?.get(c.id) ?? 0,
  } as CourseCategory;
}

export function courseStatusToApproval(status?: string): 'approved' | 'pending' | 'rejected' {
  if (status === 'published') return 'approved';
  if (status === 'archived') return 'rejected';
  return 'pending';
}

export function approvalToCourseStatus(approval?: string): string | undefined {
  if (approval === 'approved') return 'published';
  if (approval === 'rejected') return 'archived';
  if (approval === 'pending') return 'review';
  return undefined;
}

export function normalizeAdminCourse(
  c: any,
  categoryMap?: Map<number, CourseCategory>,
  userMap?: Map<number, User>,
  enrollmentCountMap?: Map<number, number>
): Course {
  const catId = typeof c.category === 'number' ? c.category : c.category?.id;
  const resolvedCategory =
    typeof c.category === 'object' && c.category !== null
      ? c.category
      : catId
        ? categoryMap?.get(catId)
        : undefined;

  const creatorId = typeof c.created_by === 'number' ? c.created_by : c.instructor;
  const creator = creatorId ? userMap?.get(creatorId) : undefined;
  const creatorName =
    c.instructor_name ||
    (creator ? `${creator.first_name || ''} ${creator.last_name || ''}`.trim() || creator.username : '') ||
    'Instructor';

  return {
    ...c,
    id: c.id,
    title: c.title || 'Untitled Course',
    slug: c.slug || '',
    description: c.description || c.short_description || '',
    thumbnail: c.thumbnail || c.thumbnail_url || '',
    price: Number(c.price) || 0,
    discount_price: c.discount_price ? Number(c.discount_price) : undefined,
    rating: Number(c.rating) || 0,
    reviews_count: Number(c.reviews_count) || 0,
    students_count:
      typeof c.students_count === 'number'
        ? c.students_count
        : enrollmentCountMap?.get(c.id) ?? 0,
    sections: Array.isArray(c.sections) ? c.sections : [],
    category: resolvedCategory,
    status: c.status === 'published' ? 'published' : 'draft',
    approval_status: c.approval_status || courseStatusToApproval(c.status),
    instructor_name: creatorName,
    instructor_email: c.instructor_email || creator?.email || undefined,
    instructor_avatar: c.instructor_avatar || creator?.profile_image || undefined,
    updated_by_name: c.updated_by_name || creatorName,
    updated_by_email: c.updated_by_email || creator?.email || undefined,
  } as Course;
}

export function normalizeStaffCourse(c: any): Course {
  const catId = typeof c.category === 'number' ? c.category : c.category?.id;
  const resolvedCategory: CourseCategory | undefined =
    typeof c.category === 'object' && c.category !== null
      ? c.category
      : catId
        ? {
            id: catId,
            name: c.category_name || 'Curriculum',
            slug: '',
            is_active: true,
          }
        : undefined;

  const rawStatus = String(c.status || 'draft').toLowerCase();
  const mappedStatus: Course['status'] =
    rawStatus === 'published'
      ? 'published'
      : rawStatus === 'archived'
        ? 'archived'
        : rawStatus === 'review' || rawStatus === 'pending'
          ? 'pending'
          : 'draft';

  const sections = Array.isArray(c.sections)
    ? c.sections.map((section: any) => ({
        id: section.id,
        course_id: section.course_id ?? c.id,
        title: section.title || 'Untitled Module',
        description: section.description || '',
        sort_order: section.sort_order ?? section.position ?? 0,
        is_published: Boolean(section.is_published),
        lessons: Array.isArray(section.lessons)
          ? section.lessons.map((lesson: any) => ({
              id: lesson.id,
              section_id: lesson.section_id ?? section.id,
              title: lesson.title || 'Untitled Lesson',
              description: lesson.description || '',
              lesson_type: lesson.lesson_type || (lesson.video_url ? 'video' : 'text'),
              video_url: lesson.video_url || undefined,
              attachment_url: lesson.attachment_url || undefined,
              duration_seconds: Number(lesson.duration_seconds) || 0,
              sort_order: lesson.sort_order ?? lesson.position ?? 0,
              is_preview: Boolean(lesson.is_preview),
              is_downloadable: Boolean(lesson.is_downloadable),
              is_published: Boolean(lesson.is_published),
            }))
          : [],
      }))
    : [];

  return {
    ...c,
    id: c.id,
    category: resolvedCategory,
    category_id: catId,
    title: c.title || 'Untitled Course',
    slug: c.slug || '',
    subtitle: c.subtitle ?? c.short_description ?? '',
    description: c.description || c.short_description || '',
    thumbnail: c.thumbnail || c.thumbnail_url || '',
    course_level: c.course_level || 'all_levels',
    language: c.language || 'English',
    duration_minutes: Number(c.duration_minutes ?? c.estimated_duration_minutes) || 0,
    access_type: c.access_type === 'invite' ? 'membership' : (c.access_type || 'free'),
    price: Number(c.price) || 0,
    rating: Number(c.rating) || 0,
    reviews_count: Number(c.reviews_count) || 0,
    students_count: Number(c.students_count) || 0,
    status: mappedStatus,
    approval_status: c.approval_status || courseStatusToApproval(rawStatus),
    sections,
  } as Course;
}

export function normalizeAdminEnrollment(
  e: any,
  userMap?: Map<number, User>,
  courseMap?: Map<number, Course>,
  progressMap?: Map<string, number>
): Enrollment {
  const studentId = typeof e.student === 'number' ? e.student : e.student_id || e.student?.id;
  const courseId = typeof e.course === 'number' ? e.course : e.course_id || e.course?.id;
  const studentObj = studentId ? userMap?.get(studentId) : undefined;
  const courseObj =
    typeof e.course === 'object' && e.course !== null
      ? e.course
      : e.course_details || (courseId ? courseMap?.get(courseId) : null);

  const progressKey = `${studentId}:${courseId}`;
  const progress =
    e.progress_percentage !== undefined
      ? Number(e.progress_percentage) || 0
      : progressMap?.get(progressKey) ?? 0;

  return {
    ...e,
    id: e.id,
    student: studentId,
    student_id: studentId,
    student_name:
      e.student_name ||
      (studentObj
        ? `${studentObj.first_name || ''} ${studentObj.last_name || ''}`.trim() ||
          studentObj.username ||
          studentObj.email
        : 'Student'),
    student_email: e.student_email || studentObj?.email || '',
    student_avatar: e.student_avatar || studentObj?.profile_image || '',
    course: courseObj,
    progress_percentage: progress,
    status: e.status || 'active',
    enrolled_at: e.enrolled_at || e.created_at || new Date().toISOString(),
    completed_at: e.completed_at || undefined,
  } as Enrollment;
}

export function normalizeAdminQuiz(
  q: any,
  courseMap?: Map<number, Course>,
  questionsByQuiz?: Map<number, any[]>
): Quiz {
  const courseId = typeof q.course === 'number' ? q.course : q.course?.id || q.course_id || 0;
  const courseObj = courseMap?.get(courseId);
  const questions = Array.isArray(q.questions)
    ? q.questions
    : questionsByQuiz?.get(q.id) || [];
  const durationMinutes =
    typeof q.duration_minutes === 'number' && q.duration_minutes > 0
      ? q.duration_minutes
      : Math.max(1, Math.round((Number(q.time_limit_seconds) || 1800) / 60));

  return {
    ...q,
    id: q.id,
    course_id: courseId,
    course_title: q.course_title || q.course?.title || courseObj?.title || 'General Curriculum',
    title: q.title || 'Untitled Assessment',
    description: q.description || '',
    total_marks: Number(q.total_marks) || questions.reduce((sum: number, item: any) => sum + (Number(item.marks ?? item.points) || 0), 0) || 100,
    pass_percentage: Number(q.pass_percentage) || 50,
    duration_minutes: durationMinutes,
    attempts_allowed: Number(q.attempts_allowed ?? q.max_attempts) || 0,
    questions,
  } as Quiz;
}

export function normalizeAdminAssignment(
  a: any,
  courseMap?: Map<number, Course>,
  userMap?: Map<number, User>,
  submissionStatsMap?: Map<number, { total: number; graded: number }>
): Assignment {
  const courseId = typeof a.course === 'number' ? a.course : a.course?.id || a.course_id || 0;
  const assignedById = typeof a.assigned_by === 'number' ? a.assigned_by : a.instructor_id || a.instructor;
  const courseObj = courseMap?.get(courseId);
  const staffObj = assignedById ? userMap?.get(assignedById) : undefined;
  const subStats = submissionStatsMap?.get(a.id);

  return {
    ...a,
    id: a.id,
    title: a.title || 'Untitled Assignment',
    description: a.description || a.instructions || '',
    course_id: courseId,
    course_title: a.course_title || courseObj?.title || 'Course',
    instructor_id: assignedById,
    instructor_name:
      a.instructor_name ||
      (staffObj ? `${staffObj.first_name || ''} ${staffObj.last_name || ''}`.trim() || staffObj.username : 'Staff'),
    instructor_email: a.instructor_email || staffObj?.email || '',
    due_date: a.due_date || a.due_at || undefined,
    total_marks: Number(a.total_marks ?? a.max_score) || 100,
    total_points: Number(a.total_points ?? a.max_score) || 100,
    passing_marks: Number(a.passing_marks) || Math.round((Number(a.max_score) || 100) * 0.4),
    status: a.status || (a.is_published ? 'published' : 'draft'),
    submissions_count: a.submissions_count ?? subStats?.total ?? 0,
    graded_count: a.graded_count ?? subStats?.graded ?? 0,
  } as Assignment;
}

export function normalizeAdminSubmission(
  s: any,
  userMap?: Map<number, User>,
  gradeMap?: Map<number, any>
): AssignmentSubmission {
  const studentId = typeof s.student === 'number' ? s.student : s.student?.id || s.student_id;
  const studentObj = studentId ? userMap?.get(studentId) : undefined;
  const gradeObj = gradeMap?.get(s.id);
  return {
    ...s,
    id: s.id,
    assignment: s.assignment,
    student: studentId,
    student_name:
      s.student_name ||
      (studentObj
        ? `${studentObj.first_name || ''} ${studentObj.last_name || ''}`.trim() || studentObj.username
        : 'Student'),
    student_email: s.student_email || studentObj?.email || '',
    notes: s.notes || s.text_answer || '',
    file_url: s.file_url || '',
    submitted_at: s.submitted_at || s.created_at || undefined,
    marks_obtained: s.marks_obtained ?? (gradeObj ? Number(gradeObj.score) : undefined),
    feedback: s.feedback ?? gradeObj?.feedback ?? '',
    status: s.status || 'submitted',
  } as AssignmentSubmission;
}

export function normalizeAdminLiveSession(
  s: any,
  courseMap?: Map<number, Course>,
  userMap?: Map<number, User>,
  regCountMap?: Map<number, number>
): LiveClass {
  const courseId = typeof s.course === 'number' ? s.course : s.course?.id || s.course_id || 0;
  const hostId = typeof s.host === 'number' ? s.host : s.instructor_id || s.instructor;
  const courseObj = courseMap?.get(courseId);
  const hostObj = hostId ? userMap?.get(hostId) : undefined;
  const meetingUrl = s.meeting_url || s.join_url || '';
  const provider =
    s.meeting_provider ||
    (s.zoom_meeting_id || meetingUrl.toLowerCase().includes('zoom') ? 'zoom' : 'custom');

  return {
    ...s,
    id: s.id,
    title: s.title || 'Live Session',
    description: s.description || '',
    course_id: courseId,
    course_title: s.course_title || courseObj?.title || 'General Session',
    instructor_id: hostId,
    instructor_name:
      s.instructor_name ||
      (hostObj ? `${hostObj.first_name || ''} ${hostObj.last_name || ''}`.trim() || hostObj.username : 'Host'),
    instructor_email: s.instructor_email || hostObj?.email || '',
    meeting_provider: provider,
    meeting_url: meetingUrl,
    meeting_id: s.meeting_id || s.zoom_meeting_id || undefined,
    scheduled_start: s.scheduled_start || s.starts_at || s.created_at,
    scheduled_end: s.scheduled_end || s.ends_at || s.starts_at || s.created_at,
    timezone: s.timezone || s.timezone_name || 'UTC',
    recording_url: s.recording_url || '',
    status: s.status || 'scheduled',
    participants_count: s.participants_count ?? regCountMap?.get(s.id) ?? 0,
  } as LiveClass;
}

export function normalizeAdminCertificate(
  c: any,
  userMap?: Map<number, User>,
  courseMap?: Map<number, Course>
): Certificate {
  const studentId = typeof c.student === 'number' ? c.student : c.student?.id;
  const courseId = typeof c.course === 'number' ? c.course : c.course?.id;
  const studentObj = studentId ? userMap?.get(studentId) : undefined;
  const courseObj = courseId ? courseMap?.get(courseId) : undefined;
  return {
    ...c,
    id: c.id,
    certificate_number: c.certificate_number || `CERT-${c.id}`,
    student_name:
      c.student_name ||
      (studentObj
        ? `${studentObj.first_name || ''} ${studentObj.last_name || ''}`.trim() || studentObj.email
        : `User #${studentId ?? '—'}`),
    course_title: c.course_title || courseObj?.title || `Course #${courseId ?? '—'}`,
    instructor_name: c.instructor_name || courseObj?.instructor_name || '—',
    issue_date: c.issue_date || c.issued_at || new Date().toISOString(),
    verification_url: c.verification_url || c.file_url || '',
    grade_percentage: Number(c.grade_percentage) || 100,
    status: c.status || (c.revoked_at ? 'rejected' : 'approved'),
  } as Certificate;
}

function formatRelativeTime(iso?: string): string {
  if (!iso) return '';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return 'Just now';
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  if (sec < 604800) return `${Math.floor(sec / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

function buildSparkPath(values: number[]): string {
  const max = Math.max(...values, 1);
  return values
    .map((v, i) => {
      const x = 2 + (i / Math.max(1, values.length - 1)) * 56;
      const y = 20 - (v / max) * 16;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

function buildPeriodDataset(
  period: 'Week' | 'Month' | 'Year',
  users: User[],
  enrollments: any[]
): AdminRevenueDataset {
  const now = new Date();
  const buckets: { label: string; start: number; end: number; clients: number; enrollments: number }[] = [];

  if (period === 'Week') {
    for (let i = 6; i >= 0; i--) {
      const day = new Date(now);
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() - i);
      const end = new Date(day);
      end.setDate(end.getDate() + 1);
      buckets.push({
        label: day.toLocaleDateString(undefined, { weekday: 'short' }),
        start: day.getTime(),
        end: end.getTime(),
        clients: 0,
        enrollments: 0,
      });
    }
  } else if (period === 'Month') {
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - i * 5 - 4);
      const end = new Date(start);
      end.setDate(end.getDate() + 5);
      buckets.push({
        label: start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        start: start.getTime(),
        end: end.getTime(),
        clients: 0,
        enrollments: 0,
      });
    }
  } else {
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      buckets.push({
        label: start.toLocaleDateString(undefined, { month: 'short' }),
        start: start.getTime(),
        end: end.getTime(),
        clients: 0,
        enrollments: 0,
      });
    }
  }

  for (const u of users) {
    const t = u.created_at ? new Date(u.created_at).getTime() : NaN;
    if (Number.isNaN(t)) continue;
    const bucket = buckets.find((b) => t >= b.start && t < b.end);
    if (bucket) bucket.clients += 1;
  }

  for (const e of enrollments) {
    const rawDate = e.enrolled_at || e.created_at;
    const t = rawDate ? new Date(rawDate).getTime() : NaN;
    if (Number.isNaN(t)) continue;
    const bucket = buckets.find((b) => t >= b.start && t < b.end);
    if (bucket) bucket.enrollments += 1;
  }

  const points: AdminRevenuePoint[] = buckets.map((b) => ({
    date: b.label,
    amount: b.enrollments,
    clients: b.clients,
    enrollments: b.enrollments,
  }));

  const total = points.reduce((sum, p) => sum + p.amount + (p.clients || 0), 0);
  const highestPt = points.reduce((best, cur) => (cur.amount >= best.amount ? cur : best), points[0]);

  return {
    labels: buckets.map((b) => b.label),
    points,
    total,
    highest: {
      date: highestPt?.date || '',
      amount: highestPt?.amount || 0,
      label: String(highestPt?.amount || 0),
    },
  };
}

function getRangeCutoffMs(timeRange: string): number {
  const now = Date.now();
  if (timeRange === 'Today') {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  if (timeRange === 'Last 7 Days') return now - 7 * 86400_000;
  if (timeRange === 'This Year') {
    const d = new Date();
    return new Date(d.getFullYear(), 0, 1).getTime();
  }
  return now - 30 * 86400_000;
}

export async function buildAdminDashboardData(
  client: AxiosInstance,
  summary: Record<string, any>,
  timeRange = 'Last 30 Days'
): Promise<AdminDashboardData> {
  const [usersRes, coursesRes, enrollmentsRes, progressRes] = await Promise.all([
    fetchAllPages(client, '/api/admin/users/', undefined, 5).catch(() => ({ items: [], totalCount: 0 })),
    fetchAllPages(client, '/api/admin/courses/', undefined, 5).catch(() => ({ items: [], totalCount: 0 })),
    fetchAllPages(client, '/api/admin/enrollments/', undefined, 5).catch(() => ({ items: [], totalCount: 0 })),
    fetchAllPages(client, '/api/admin/course-progress/', undefined, 5).catch(() => ({ items: [], totalCount: 0 })),
  ]);

  const users = usersRes.items.map(normalizeAdminUser);
  const enrollmentCountMap = new Map<number, number>();
  for (const e of enrollmentsRes.items) {
    const cid = typeof e.course === 'number' ? e.course : e.course?.id;
    if (cid) enrollmentCountMap.set(cid, (enrollmentCountMap.get(cid) || 0) + 1);
  }
  const courses = coursesRes.items.map((c) => normalizeAdminCourse(c, undefined, undefined, enrollmentCountMap));

  const cutoff = getRangeCutoffMs(timeRange);
  const newUsersInRange = users.filter((u) => u.created_at && new Date(u.created_at).getTime() >= cutoff).length;
  const newCoursesInRange = coursesRes.items.filter((c) => c.created_at && new Date(c.created_at).getTime() >= cutoff).length;
  const newEnrollmentsInRange = enrollmentsRes.items.filter(
    (e) => (e.enrolled_at || e.created_at) && new Date(e.enrolled_at || e.created_at).getTime() >= cutoff
  ).length;

  const totalUsers = typeof summary.users === 'number' ? summary.users : usersRes.totalCount;
  const totalCourses = typeof summary.courses === 'number' ? summary.courses : coursesRes.totalCount;
  const totalEnrollments = enrollmentsRes.totalCount;

  const studentsCount =
    typeof summary.students === 'number'
      ? summary.students
      : users.filter((u) => u.role === 'student').length;
  const instructorsCount = users.filter((u) => u.role === 'instructor').length;
  const staffCount =
    typeof summary.staff === 'number'
      ? summary.staff
      : users.filter((u) => u.role === 'staff' || u.role === 'admin').length;
  const roleDenominator = Math.max(1, studentsCount + instructorsCount + staffCount);

  const recentUsers: AdminRecentUser[] = [...users]
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
    .slice(0, 5)
    .map((u) => {
      const displayName = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || u.email;
      const roleLabel =
        u.role === 'instructor'
          ? 'Instructor'
          : u.role === 'staff'
            ? 'Staff'
            : u.role === 'admin'
              ? 'Admin'
              : 'Client';
      const initials = displayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join('') || 'U';
      return {
        id: u.id,
        name: displayName,
        email: u.email,
        role: roleLabel,
        role_badge_bg:
          roleLabel === 'Instructor'
            ? 'bg-amber-50 text-amber-800'
            : roleLabel === 'Staff'
              ? 'bg-teal-50 text-teal-800'
              : roleLabel === 'Admin'
                ? 'bg-slate-900 text-white'
                : 'bg-blue-50 text-blue-700',
        time_ago: formatRelativeTime(u.created_at),
        avatar: u.profile_image,
        initials,
        created_at: u.created_at,
      };
    });

  const topCourses: AdminTopCourse[] = [...courses]
    .sort((a, b) => (b.students_count || 0) - (a.students_count || 0))
    .slice(0, 5)
    .map((c, idx) => {
      const count = c.students_count || 0;
      const sparkValues = [
        Math.max(0, Math.round(count * 0.4)),
        Math.max(0, Math.round(count * 0.55)),
        Math.max(0, Math.round(count * 0.7)),
        Math.max(0, Math.round(count * 0.85)),
        count,
      ];
      return {
        id: c.id,
        title: c.title,
        thumbnail: c.thumbnail || null,
        students: `${count.toLocaleString()} ${count === 1 ? 'learner' : 'learners'}`,
        students_count: count,
        rating: c.rating > 0 ? c.rating.toFixed(1) : '—',
        revenue: `${c.price > 0 ? `₹${c.price.toLocaleString()}` : 'Free'}`,
        spark_color: idx === 0 ? '#0f766e' : idx === 1 ? '#1868f7' : '#d97706',
        spark_path: buildSparkPath(sparkValues),
      };
    });

  const avgCompletion =
    progressRes.items.length > 0
      ? Math.round(
          progressRes.items.reduce((sum, p) => sum + (Number(p.progress_percent) || 0), 0) /
            progressRes.items.length
        )
      : 0;

  return {
    kpi: {
      total_users: totalUsers,
      users_growth: `+${newUsersInRange}`,
      total_courses: totalCourses,
      courses_growth: `+${newCoursesInRange}`,
      total_revenue: 0,
      revenue_growth: '0%',
      total_enrollments: totalEnrollments,
      enrollments_growth: `+${newEnrollmentsInRange}`,
    },
    overview: {
      totalRevenue: 0,
      monthlyRevenue: 0,
      totalStudents: studentsCount,
      totalInstructors: instructorsCount || staffCount,
      totalCourses,
      activeEnrollments: totalEnrollments,
      completionRate: avgCompletion,
      pendingApprovals: Number(summary.pending_signups) || 0,
    },
    revenue_chart: {
      Week: buildPeriodDataset('Week', users, enrollmentsRes.items),
      Month: buildPeriodDataset('Month', users, enrollmentsRes.items),
      Year: buildPeriodDataset('Year', users, enrollmentsRes.items),
    },
    recent_users: recentUsers,
    top_courses: topCourses,
    platform_stats: {
      total_users: totalUsers,
      total_users_formatted: totalUsers.toLocaleString(),
      clients_percentage: Math.round((studentsCount / roleDenominator) * 100),
      instructors_percentage: Math.round((instructorsCount / roleDenominator) * 100),
      staff_percentage: Math.round((staffCount / roleDenominator) * 100),
      clients_count: studentsCount,
      instructors_count: instructorsCount,
      staff_count: staffCount,
    },
  };
}
