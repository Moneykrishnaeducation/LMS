import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  DollarSign, 
  Users, 
  BookOpen, 
  Star, 
  PlusCircle, 
  Video, 
  ArrowRight,
  TrendingUp,
  CheckSquare,
  Clock,
  Sparkles,
  BarChart3
} from 'lucide-react';
import { api } from '../../services/api';
import { Course } from '../../types';
import { useAuth } from '../../context/AuthContext';

export const StaffDashboard: React.FC = () => {
  const { user } = useAuth();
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

  const totalStudents = courses.reduce((acc, c) => acc + c.students_count, 0);
  const totalRevenue = courses.reduce((acc, c) => acc + (c.students_count * (c.discount_price || c.price)), 0);
  const totalReviews = courses.reduce((acc, c) => acc + (c.reviews_count || 0), 0);
  const avgRating = courses.length > 0 && totalReviews > 0
    ? (courses.reduce((acc, c) => acc + (Number(c.rating || 0) * (c.reviews_count || 1)), 0) / totalReviews).toFixed(1)
    : (courses.length > 0 ? (courses.reduce((acc, c) => acc + Number(c.rating || 0), 0) / courses.length).toFixed(1) : '0.0');

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Staff & Instructor Studio</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Instructor Command Center
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor curriculum engagement, scheduled workshops, student gradebooks, and monetization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/staff/live-classes"
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-2xs flex items-center gap-2"
          >
            <Video className="w-4 h-4 text-purple-600" />
            <span>Host Live Class</span>
          </Link>
          <Link
            to="/staff/course-create"
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Create Course</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Gross Royalties</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">
            ${totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Aggregated gross revenue across courses
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Learners</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">
            {totalStudents.toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400">Enrolled across all courses</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Programs</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{courses.length}</p>
          <span className="text-[11px] text-slate-400">Published curriculum</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Student Satisfaction</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Star className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{avgRating} / 5.0</p>
          <span className="text-[11px] text-slate-400">{totalReviews.toLocaleString()} verified rating{totalReviews !== 1 ? 's' : ''}</span>
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          to="/staff/lessons"
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all space-y-2 group"
        >
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-105 transition-transform">
            <BookOpen className="w-4 h-4" />
          </div>
          <h4 className="font-bold text-slate-900 text-sm">Curriculum & Lessons</h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            Organize modules, upload video lectures, and edit lesson materials.
          </p>
        </Link>

        <Link
          to="/staff/students"
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all space-y-2 group"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
            <Users className="w-4 h-4" />
          </div>
          <h4 className="font-bold text-slate-900 text-sm">Student Roster & Progress</h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            Inspect individual student progress bars, attendance, and activity logs.
          </p>
        </Link>

        <Link
          to="/staff/assignments"
          className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all space-y-2 group"
        >
          <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform">
            <CheckSquare className="w-4 h-4" />
          </div>
          <h4 className="font-bold text-slate-900 text-sm">Assignment Gradebook</h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            Review capstone submissions, enter scores, and publish feedback.
          </p>
        </Link>
      </div>

      {/* Courses List Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Course Portfolio Performance</h3>
            <p className="text-xs text-slate-500">Live analytics and curriculum management</p>
          </div>
          <Link
            to="/staff/my-courses"
            className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
          >
            View All Courses
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Course</th>
                <th className="px-6 py-3.5">Category</th>
                <th className="px-6 py-3.5">Enrolled</th>
                <th className="px-6 py-3.5">Price</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {courses.map((course) => (
                <tr key={course.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4 flex items-center gap-3">
                    <img
                      src={course.thumbnail}
                      alt={course.title}
                      className="w-12 h-8 rounded-lg object-cover shrink-0"
                    />
                    <div>
                      <p className="font-bold text-slate-900">{course.title}</p>
                      <p className="text-[11px] text-slate-400">{course.sections?.length || 0} modules</p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      {course.category?.name || 'General'}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-900">
                    {course.students_count.toLocaleString()}
                  </td>
                  <td className="px-6 py-4">
                    ${course.discount_price || course.price}
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                      {course.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      to={`/staff/course-edit/${course.id}`}
                      className="inline-block px-3 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold hover:bg-indigo-100 transition-colors mr-2"
                    >
                      Edit
                    </Link>
                    <Link
                      to={`/courses/${course.id}`}
                      className="inline-block px-3 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 transition-colors"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
