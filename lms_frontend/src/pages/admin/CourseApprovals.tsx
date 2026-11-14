import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileCheck, Check, X, Eye, BookOpen, Clock, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';
import { Course } from '../../types';

export const CourseApprovals: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await api.getCourses();
      setCourses(data);
      setLoading(false);
    };
    load();
  }, []);

  const handleUpdateStatus = async (courseId: number, status: 'approved' | 'rejected') => {
    await api.updateCourse(courseId, { approval_status: status });
    setCourses(prev => prev.map(c => c.id === courseId ? { ...c, approval_status: status } : c));
  };

  return (
    <div className="space-y-6">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Course Moderation & Quality Approvals
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Review instructor course submissions, syllabus structures, and video preview assets before publishing.
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading courses...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3.5">Course Program</th>
                  <th className="px-6 py-3.5">Instructor</th>
                  <th className="px-6 py-3.5">Duration</th>
                  <th className="px-6 py-3.5">Price</th>
                  <th className="px-6 py-3.5">Review Status</th>
                  <th className="px-6 py-3.5 text-right">Moderation Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {courses.map((course) => (
                  <tr key={course.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4 flex items-center gap-3">
                      {course.thumbnail ? (
                        <img
                          src={course.thumbnail}
                          alt={course.title}
                          className="w-12 h-8 rounded-lg object-cover shrink-0 border border-slate-200"
                        />
                      ) : (
                        <div className="w-12 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shrink-0">
                          <BookOpen className="w-4 h-4 opacity-75" />
                        </div>
                      )}
                      <div className="max-w-xs">
                        <p className="font-bold text-slate-900 truncate">{course.title}</p>
                        <p className="text-[11px] text-slate-400">{course.category?.name || 'Curriculum'}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {course.instructor_name || 'Staff Instructor'}
                    </td>
                    <td className="px-6 py-4">
                      {Math.round((course.duration_minutes || 0) / 60)} Hours
                    </td>
                    <td className="px-6 py-4 font-bold">
                      ${course.discount_price ?? course.price ?? 0}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase ${
                        course.approval_status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}>
                        {course.approval_status || 'pending'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/courses/${course.id}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100"
                          title="Preview Course"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => handleUpdateStatus(course.id, 'approved')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold hover:bg-emerald-100 flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          onClick={() => handleUpdateStatus(course.id, 'rejected')}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold hover:bg-rose-100 flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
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
