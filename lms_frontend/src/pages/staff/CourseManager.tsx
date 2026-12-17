import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Search, Edit2, Trash2, Eye, BookOpen, Lock } from 'lucide-react';
import { api } from '../../services/api';
import { Course } from '../../types';
import { useAuth } from '../../context/AuthContext';

export const CourseManager: React.FC = () => {
  const { user, role } = useAuth();
  const isAdmin = role === 'admin' || Boolean(user?.is_superuser);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    const data = await api.getCourses();
    setCourses(data);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id: number) => {
    if (window.confirm('Are you sure you want to delete this course? This action cannot be undone.')) {
      setDeletingId(id);
      await api.deleteCourse(id);
      setCourses(prev => prev.filter(c => c.id !== id));
      setDeletingId(null);
    }
  };

  const filtered = courses.filter(c => 
    (c.title || '').toLowerCase().includes((search || '').toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {isAdmin ? 'Course Management Studio' : 'Course Catalog (View Only)'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isAdmin
              ? 'Create, update curriculum, and publish your courses.'
              : 'Browse course listings and preview curriculum details. Only Administrators can upload course videos and contents.'}
          </p>
        </div>

        {isAdmin ? (
          <Link
            to="/admin/course-create"
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Create New Course</span>
          </Link>
        ) : (
          <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold flex items-center gap-2 self-start sm:self-auto">
            <Lock className="w-3.5 h-3.5 text-amber-600" />
            <span>View Only • Admin Manages Uploads</span>
          </div>
        )}
      </div>

      {/* Search Bar */}
      <div className="max-w-md relative">
        <input
          type="text"
          placeholder="Filter your courses..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none"
        />
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
      </div>

      {/* Courses Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading courses...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-xs text-slate-500">No courses found matching your filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3.5">Course Info</th>
                  <th className="px-6 py-3.5">Level</th>
                  <th className="px-6 py-3.5">Students</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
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
                          className="w-14 h-9 rounded-lg object-cover shrink-0 border border-slate-200"
                        />
                      ) : (
                        <div className="w-14 h-9 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shrink-0">
                          <BookOpen className="w-4 h-4 opacity-75" />
                        </div>
                      )}
                      <div className="max-w-xs sm:max-w-sm">
                        <p className="font-bold text-slate-900 truncate">{course.title}</p>
                        <p className="text-[11px] text-slate-400 truncate">{course.category?.name || 'Curriculum'}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 capitalize">{course.course_level}</td>
                    <td className="px-6 py-4 font-bold text-slate-900">
                      {(course.students_count || 0).toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                        {course.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/courses/${course.id}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                          title="Preview Landing Page"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        {!isAdmin && (
                          <Link
                            to={`/staff/course-edit/${course.id}`}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-colors"
                            title="View Course Curriculum & Videos"
                          >
                            View Content
                          </Link>
                        )}
                        {isAdmin && (
                          <>
                            <Link
                              to={`/admin/course-edit/${course.id}`}
                              className="p-1.5 rounded-lg text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 transition-colors"
                              title="Edit Course"
                            >
                              <Edit2 className="w-4 h-4" />
                            </Link>
                            <button
                              onClick={() => handleDelete(course.id)}
                              disabled={deletingId === course.id}
                              className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                              title="Delete Course"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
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
