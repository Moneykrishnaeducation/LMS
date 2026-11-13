import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Search, ArrowRight, Clock, CheckCircle2, PlayCircle } from 'lucide-react';
import { api } from '../../services/api';
import { Enrollment } from '../../types';
import { CourseCard } from '../../components/course/CourseCard';

export const MyCourses: React.FC = () => {
  const [filter, setFilter] = useState<'all' | 'in_progress' | 'completed'>('all');
  const [search, setSearch] = useState('');
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [tabCounts, setTabCounts] = useState<{ all: number; in_progress: number; completed: number }>({
    all: 0,
    in_progress: 0,
    completed: 0,
  });
  const [loading, setLoading] = useState(true);

  // Active-tab-based API call: triggers whenever filter (active tab) or search changes
  useEffect(() => {
    let isMounted = true;
    const fetchCoursesByTab = async () => {
      try {
        setLoading(true);
        const [courseList, summary] = await Promise.all([
          api.getEnrollments({
            tab: filter,
            search: search.trim() ? search.trim() : undefined,
          }),
          api.getEnrollmentTabSummary(),
        ]);

        if (isMounted) {
          setEnrollments(courseList);
          setTabCounts(summary);
        }
      } catch (err) {
        console.error('Failed to load courses for active tab:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchCoursesByTab();

    return () => {
      isMounted = false;
    };
  }, [filter, search]);

  const validEnrollments = enrollments.filter((e) => Boolean(e && e.course));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-2">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Enrolled Programs</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            My Courses & Bootcamp Library
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time curriculum progress across active, ongoing, and completed certifications.
          </p>
        </div>

        <Link
          to="/courses"
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto transition-all"
        >
          <span>Explore More Courses</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Filter Tabs and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        {/* Active-tab buttons */}
        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto">
          <button
            onClick={() => setFilter('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              filter === 'all'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>All Courses</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                filter === 'all' ? 'bg-indigo-500 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {tabCounts.all}
            </span>
          </button>

          <button
            onClick={() => setFilter('in_progress')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              filter === 'in_progress'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>In Progress</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                filter === 'in_progress' ? 'bg-indigo-500 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {tabCounts.in_progress}
            </span>
          </button>

          <button
            onClick={() => setFilter('completed')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              filter === 'completed'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>Completed</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                filter === 'completed' ? 'bg-indigo-500 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {tabCounts.completed}
            </span>
          </button>
        </div>

        {/* Search input with live API query */}
        <div className="w-full sm:w-72 relative">
          <input
            type="text"
            placeholder="Search your courses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none transition-colors"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
        </div>
      </div>

      {/* Courses Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 bg-slate-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : validEnrollments.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-3">
          <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">
            {search
              ? `No courses matching "${search}"`
              : filter === 'completed'
              ? 'No completed courses yet'
              : filter === 'in_progress'
              ? 'No active courses in progress'
              : 'No courses found'}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {search
              ? 'Try adjusting your search terms or switch to another tab.'
              : filter === 'completed'
              ? 'Complete 100% of your lessons and assignments to earn accredited credentials.'
              : filter === 'in_progress'
              ? 'Resume a course or explore our catalog to start learning.'
              : 'You have not enrolled in any programs yet. Browse our catalog to get started!'}
          </p>
          <div className="pt-2">
            <Link
              to="/courses"
              className="inline-block px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-colors"
            >
              Browse Catalog
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {validEnrollments.map((enr) => (
            <CourseCard
              key={enr.id}
              course={enr.course}
              isEnrolled={true}
              progress={enr.progress_percentage}
            />
          ))}
        </div>
      )}
    </div>
  );
};
