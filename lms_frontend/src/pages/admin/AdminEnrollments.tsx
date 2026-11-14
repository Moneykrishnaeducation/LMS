import React, { useState, useEffect } from 'react';
import { 
  UserCheck, 
  Search, 
  Plus, 
  CheckCircle2, 
  Clock, 
  BookOpen, 
  AlertCircle, 
  RotateCcw, 
  Trash2, 
  TrendingUp 
} from 'lucide-react';
import { api } from '../../services/api';
import { Enrollment, Course, User } from '../../types';

export const AdminEnrollments: React.FC = () => {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showManualModal, setShowManualModal] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<number>(0);
  const [selectedCourse, setSelectedCourse] = useState<number>(0);

  const loadAll = () => {
    Promise.all([
      api.getEnrollments(),
      api.getCourses(),
      api.getUsers()
    ]).then(([enrollmentData, courseData, userData]) => {
      setEnrollments(enrollmentData);
      setCourses(courseData);
      setStudents(userData);
      if (userData.length > 0 && !selectedStudent) setSelectedStudent(userData[0].id);
      if (courseData.length > 0 && !selectedCourse) setSelectedCourse(courseData[0].id);
    }).finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleRevoke = async (id: number) => {
    setEnrollments(prev => prev.map(e => e.id === id ? { ...e, status: 'cancelled' } : e));
    await api.revokeEnrollment(id);
  };

  const handleResetProgress = async (id: number) => {
    setEnrollments(prev => prev.map(e => e.id === id ? { ...e, progress_percentage: 0 } : e));
    await api.resetEnrollmentProgress(id);
  };

  const handleManualEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;

    await api.enroll(Number(selectedCourse));
    loadAll();
    setShowManualModal(false);
  };

  const filtered = enrollments.filter(e => {
    const courseTitle = (e.course?.title || '').toLowerCase();
    const matchesSearch = courseTitle.includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || e.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Learner Admission & Registrations</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Platform Enrollments Ledger
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Audit student seat assignments, course access windows, learning milestones, and manual admission grants.
          </p>
        </div>

        <button
          onClick={() => setShowManualModal(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Manual Student Enrollment</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Active Enrollments</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{enrollments.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Active curriculum seats</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Avg Completion Pace</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">42.5%</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Healthy progression</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Completed Diplomas</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">1,280</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Certified alumni</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Churn / Drops</span>
          <p className="text-2xl font-black text-slate-900 mt-1">2.1%</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Below industry average</span>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search enrollment by course..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-slate-500 font-medium">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-semibold text-slate-700 outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Enrolled Course</th>
                <th className="px-6 py-3.5">Student ID</th>
                <th className="px-6 py-3.5">Enrollment Date</th>
                <th className="px-6 py-3.5">Learning Progress</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">Loading enrollments from database...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">No enrollments recorded.</td>
                </tr>
              ) : (
                filtered.map((enrollment) => (
                  <tr key={enrollment.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4 flex items-center gap-3">
                      {enrollment.course?.thumbnail ? (
                        <img
                          src={enrollment.course.thumbnail}
                          alt={enrollment.course?.title || 'Course'}
                          className="w-12 h-8 rounded-lg object-cover shrink-0 border border-slate-200"
                        />
                      ) : (
                        <div className="w-12 h-8 rounded-lg bg-indigo-950 flex items-center justify-center shrink-0 border border-slate-200 text-indigo-400">
                          <BookOpen className="w-4 h-4" />
                        </div>
                      )}
                      <div>
                        <p className="font-bold text-slate-900 line-clamp-1">{enrollment.course?.title || 'Enrolled Course'}</p>
                        <p className="text-[11px] text-slate-400 font-normal">
                          Instructor: {enrollment.course?.instructor_name || 'Instructor'}
                        </p>
                      </div>
                    </td>

                    <td className="px-6 py-4 font-mono font-bold text-slate-700">
                      USR-{(enrollment.student_id || 1).toString().padStart(4, '0')}
                    </td>

                    <td className="px-6 py-4 text-slate-500 text-[11px]">
                      {new Date(enrollment.enrolled_at || Date.now()).toLocaleDateString()}
                    </td>

                    <td className="px-6 py-4">
                      <div className="w-36">
                        <div className="flex justify-between text-[11px] font-bold text-slate-700 mb-1">
                          <span>Progress</span>
                          <span>{Math.round(enrollment.progress_percentage || 0)}%</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-indigo-600 h-full rounded-full"
                            style={{ width: `${enrollment.progress_percentage || 0}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      {enrollment.status === 'active' && (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          Active
                        </span>
                      )}
                      {enrollment.status === 'completed' && (
                        <span className="inline-flex items-center gap-1 text-indigo-600 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      )}
                      {enrollment.status === 'cancelled' && (
                        <span className="inline-flex items-center gap-1 text-rose-500 font-bold">
                          Cancelled
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => handleResetProgress(enrollment.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        title="Reset Progress"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                      {enrollment.status === 'active' && (
                        <button
                          onClick={() => handleRevoke(enrollment.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <span>Revoke</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Enrollment Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Manual Student Admission</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Grant immediate course access bypass (scholarship, administrative override).
            </p>

            <form onSubmit={handleManualEnroll} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Select Student</label>
                <select
                  value={selectedStudent}
                  onChange={(e) => setSelectedStudent(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-semibold text-slate-700"
                >
                  {students.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.first_name} {u.last_name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Select Target Course</label>
                <select
                  value={selectedCourse}
                  onChange={(e) => setSelectedCourse(Number(e.target.value))}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-semibold text-slate-700"
                >
                  {courses.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.title} (${c.price})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-200 cursor-pointer"
                >
                  Grant Course Access
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
