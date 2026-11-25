import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  BookOpen, 
  Search, 
  Check, 
  X, 
  Eye, 
  Clock, 
  Users, 
  Star, 
  CheckCircle, 
  XCircle,
  Plus, 
  Video, 
  Mail, 
  UserCheck 
} from 'lucide-react';
import { api } from '../../services/api';
import { Course } from '../../types';
import { useAuth } from '../../context/AuthContext';

export const AdminCourses: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [approvalFilter, setApprovalFilter] = useState('all');

  useEffect(() => {
    const load = async () => {
      const data = await api.getCourses();
      setCourses(data);
      setLoading(false);
    };
    load();
  }, []);

  const handleUpdateApproval = async (courseId: number, status: 'approved' | 'rejected') => {
    await api.updateCourse(courseId, { approval_status: status });
    const currentStaffName = currentUser 
      ? (`${currentUser.first_name || ''} ${currentUser.last_name || ''}`.trim() || currentUser.username || currentUser.email)
      : '';
    const currentStaffEmail = currentUser?.email || '';

    setCourses(prev => prev.map(c => c.id === courseId ? { 
      ...c, 
      approval_status: status,
      updated_by_name: currentStaffName,
      updated_by_email: currentStaffEmail,
      updated_at: new Date().toISOString()
    } : c));
  };

  const filtered = courses.filter(c => {
    const q = (search || '').toLowerCase();
    const matchesSearch = (c.title || '').toLowerCase().includes(q) || 
                          (c.instructor_name || '').toLowerCase().includes(q) ||
                          (c.instructor_email || '').toLowerCase().includes(q) ||
                          (c.updated_by_name || '').toLowerCase().includes(q) ||
                          (c.updated_by_email || '').toLowerCase().includes(q) ||
                          ((c.category?.name || '').toLowerCase().includes(q));
    const matchesApproval = approvalFilter === 'all' || c.approval_status === approvalFilter;
    const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
    return matchesSearch && matchesApproval && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Curriculum Governance</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Course Catalog & Moderation
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Audit instructor curriculum submissions, verify video compliance, track staff updates, and approve public catalog listings.
          </p>
        </div>

        <Link
          to="/admin/course-create"
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Course & Upload Videos</span>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Courses</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{courses.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            {courses.filter(c => c.approval_status === 'approved').length} Published
          </span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Pending QA Review</span>
          <p className="text-2xl font-black text-amber-600 mt-1">
            {courses.filter(c => c.approval_status === 'pending').length}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Awaiting syllabus audit</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Enrollments</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            {courses.reduce((acc, c) => acc + (c.students_count || 0), 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Across all active batches</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Avg Program Rating</span>
          <p className="text-2xl font-black text-purple-600 mt-1 flex items-center gap-1">
            <span>
              {(() => {
                const rated = courses.filter(c => Number(c.rating || 0) > 0);
                return rated.length > 0
                  ? (rated.reduce((acc, c) => acc + Number(c.rating || 0), 0) / rated.length).toFixed(2)
                  : '0.00';
              })()}
            </span>
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            {courses.reduce((acc, c) => acc + (c.reviews_count || 0), 0).toLocaleString()} verified reviews
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search by title, instructor, staff, category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium">Review:</span>
            <select
              value={approvalFilter}
              onChange={(e) => setApprovalFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-semibold text-slate-700 outline-none"
            >
              <option value="all">All Approvals</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending QA</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-500 font-medium">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-semibold text-slate-700 outline-none"
            >
              <option value="all">All States</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>
      </div>

      {/* Course Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading platform courses...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <BookOpen className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="text-xs font-semibold">No courses found matching filter criteria</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3.5">Course Program</th>
                  <th className="px-6 py-3.5">Instructor</th>
                  <th className="px-6 py-3.5">Category & Tier</th>
                  <th className="px-6 py-3.5">Updated By Staff</th>
                  <th className="px-6 py-3.5">QA Status</th>
                  <th className="px-6 py-3.5 text-right">Moderation Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filtered.map((course) => (
                  <tr key={course.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4 flex items-center gap-3">
                      {course.thumbnail ? (
                        <img
                          src={course.thumbnail}
                          alt={course.title}
                          className="w-14 h-9 rounded-lg object-cover shrink-0 border border-slate-200 shadow-2xs"
                        />
                      ) : (
                        <div className="w-14 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
                          <BookOpen className="w-4 h-4 text-slate-400" />
                        </div>
                      )}
                      <div className="max-w-xs">
                        <Link
                          to={`/courses/${course.id}`}
                          className="font-bold text-slate-900 hover:text-indigo-600 transition-colors line-clamp-1"
                        >
                          {course.title}
                        </Link>
                        <p className="text-[11px] text-slate-400 font-normal mt-0.5">
                          {course.students_count} students • {course.rating} ★
                        </p>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {course.instructor_avatar ? (
                          <img
                            src={course.instructor_avatar}
                            alt={course.instructor_name}
                            className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                            {(course.instructor_name || 'I').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <span className="font-bold text-slate-800 block truncate">{course.instructor_name}</span>
                          {course.instructor_email && (
                            <span className="text-[10px] text-slate-400 block truncate">{course.instructor_email}</span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                        {course.category?.name || 'General'}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1 min-w-[170px]">
                        <div className="flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="font-bold text-slate-900 leading-tight truncate">
                            {course.updated_by_name || course.instructor_name || 'Staff Member'}
                          </span>
                        </div>
                        {(course.updated_by_email || course.instructor_email) ? (
                          <div className="flex items-center gap-1 text-[11px] text-slate-500 font-normal">
                            <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                            <a
                              href={`mailto:${course.updated_by_email || course.instructor_email}`}
                              className="hover:text-indigo-600 transition-colors truncate max-w-[190px]"
                              title={course.updated_by_email || course.instructor_email}
                            >
                              {course.updated_by_email || course.instructor_email}
                            </a>
                          </div>
                        ) : null}
                        {course.updated_at && (
                          <span className="text-[10px] text-slate-400 font-mono">
                            Updated: {new Date(course.updated_at).toLocaleDateString(undefined, { 
                              month: 'short', 
                              day: 'numeric', 
                              year: 'numeric' 
                            })}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      {course.approval_status === 'approved' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Approved</span>
                        </span>
                      )}
                      {course.approval_status === 'pending' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Pending Review</span>
                        </span>
                      )}
                      {course.approval_status === 'rejected' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold border border-rose-200">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Rejected</span>
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right space-x-2">
                      <Link
                        to={`/admin/course-edit/${course.id}`}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold inline-flex items-center gap-1 transition-colors"
                        title="Upload Videos & Manage Curriculum"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>Upload Videos</span>
                      </Link>

                      <Link
                        to={`/courses/${course.id}`}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 transition-colors"
                        title="Preview Course"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </Link>

                      {course.approval_status !== 'approved' && (
                        <button
                          onClick={() => handleUpdateApproval(course.id, 'approved')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      )}

                      {course.approval_status !== 'rejected' && (
                        <button
                          onClick={() => handleUpdateApproval(course.id, 'rejected')}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
