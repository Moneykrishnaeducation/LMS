import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  TrendingUp, 
  Award, 
  Clock, 
  CheckCircle2, 
  Flame, 
  Target,
  BookOpen,
  ArrowRight,
  Play,
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { api } from '../../services/api';
import { StudentProgressData } from '../../types';

export const MyProgress: React.FC = () => {
  const [data, setData] = useState<StudentProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchProgress = async () => {
    try {
      const res = await api.getStudentProgress();
      setData(res);
    } catch (err) {
      console.error('Failed to load progress telemetry:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchProgress();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchProgress();
  };

  const stats = data?.stats || {
    total_enrolled: 0,
    in_progress: 0,
    completed: 0,
    average_progress: 0,
    completed_lessons_count: 0,
    study_hours: 0,
    streak_days: 0,
    weekly_study_hours: 0,
  };

  const weeklyActivity = data?.weekly_activity || [
    { day: 'Mon', hours: 0, height: '4%' },
    { day: 'Tue', hours: 0, height: '4%' },
    { day: 'Wed', hours: 0, height: '4%' },
    { day: 'Thu', hours: 0, height: '4%' },
    { day: 'Fri', hours: 0, height: '4%' },
    { day: 'Sat', hours: 0, height: '4%' },
    { day: 'Sun', hours: 0, height: '4%' },
  ];

  const courses = data?.course_progress || [];

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Learning Analytics & Telemetry</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            My Learning Progress & Milestones
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time telemetry of your classroom attendance, completed lectures, study streak, and course progress.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleRefresh}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-2xs disabled:opacity-60"
            title="Refresh learning telemetry"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-indigo-600' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Telemetry'}</span>
          </button>
          <Link
            to="/student/my-courses"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors shadow-2xs"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>My Courses</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Study Streak */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs relative overflow-hidden group hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Study Streak</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
              <Flame className="w-4 h-4 text-amber-500" />
            </div>
          </div>
          {loading ? (
            <div className="h-8 w-24 bg-slate-100 rounded animate-pulse mt-2" />
          ) : (
            <p className="text-2xl font-black text-slate-900 mt-2">
              {stats.streak_days} {stats.streak_days === 1 ? 'Day' : 'Days'}
            </p>
          )}
          <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-1">
            {stats.streak_days > 0 ? (
              <>
                <Sparkles className="w-3 h-3" />
                Active Streak!
              </>
            ) : (
              'Start studying today to build streak'
            )}
          </span>
        </div>

        {/* Total Hours */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs relative overflow-hidden group hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Study Time</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
              <Clock className="w-4 h-4 text-indigo-600" />
            </div>
          </div>
          {loading ? (
            <div className="h-8 w-24 bg-slate-100 rounded animate-pulse mt-2" />
          ) : (
            <p className="text-2xl font-black text-slate-900 mt-2">{stats.study_hours} hrs</p>
          )}
          <span className="text-[11px] text-slate-400 block mt-1">
            {stats.completed_lessons_count} lessons watched
          </span>
        </div>

        {/* Average Completion */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs relative overflow-hidden group hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Average Completion</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
              <Target className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          {loading ? (
            <div className="h-8 w-24 bg-slate-100 rounded animate-pulse mt-2" />
          ) : (
            <p className="text-2xl font-black text-slate-900 mt-2">{stats.average_progress}%</p>
          )}
          <span className="text-[11px] text-slate-400 block mt-1">
            Across {stats.total_enrolled} enrolled courses
          </span>
        </div>

        {/* Completed Courses */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs relative overflow-hidden group hover:border-slate-300 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Completed Courses</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 text-purple-600" />
            </div>
          </div>
          {loading ? (
            <div className="h-8 w-24 bg-slate-100 rounded animate-pulse mt-2" />
          ) : (
            <p className="text-2xl font-black text-slate-900 mt-2">{stats.completed}</p>
          )}
          <span className="text-[11px] text-slate-400 block mt-1">
            {stats.in_progress} currently in progress
          </span>
        </div>
      </div>

      {/* Weekly Activity Chart */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">Weekly Study Telemetry</h3>
            <p className="text-xs text-slate-500">Daily hours dedicated to lessons and learning activities this week</p>
          </div>
          <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-full inline-block w-fit">
            {stats.weekly_study_hours} hrs this week
          </span>
        </div>

        <div className="flex items-end justify-between h-48 pt-8 px-2 sm:px-6 border-b border-slate-100 gap-2 sm:gap-6">
          {weeklyActivity.map((day) => (
            <div key={day.day} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
              <span className="text-[10px] font-bold text-slate-400 group-hover:text-indigo-600 transition-colors">
                {day.hours > 0 ? `${day.hours}h` : '0h'}
              </span>
              <div className="w-full max-w-[44px] bg-slate-100 rounded-t-xl overflow-hidden h-full flex items-end">
                <div
                  className={`w-full transition-all duration-300 rounded-t-xl ${
                    day.hours > 0 ? 'bg-indigo-600 group-hover:bg-indigo-700' : 'bg-slate-200'
                  }`}
                  style={{ height: day.height }}
                />
              </div>
              <span className="text-xs font-semibold text-slate-600 mt-1">{day.day}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Course By Course Detailed Progress */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Course Completion Status</h3>
            <p className="text-xs text-slate-500">Individual program breakdown, lesson counts, and milestone certifications</p>
          </div>
          <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
            {courses.length} {courses.length === 1 ? 'Course' : 'Courses'}
          </span>
        </div>

        {loading ? (
          <div className="p-8 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse flex items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-12 bg-slate-200 rounded-xl" />
                  <div className="space-y-2">
                    <div className="w-48 h-4 bg-slate-200 rounded" />
                    <div className="w-24 h-3 bg-slate-200 rounded" />
                  </div>
                </div>
                <div className="w-48 h-4 bg-slate-200 rounded" />
              </div>
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <BookOpen className="w-7 h-7" />
            </div>
            <h4 className="text-base font-bold text-slate-900">No active course enrollments</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-6">
              You haven't enrolled in any courses yet. Browse our comprehensive curriculum to start learning and tracking your milestones.
            </p>
            <Link
              to="/courses"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-2xs"
            >
              <span>Explore Course Catalog</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {courses.map((course) => {
              const isCompleted = course.progress_percentage >= 100 || course.status === 'completed';
              const continueUrl = course.first_lesson_id 
                ? `/learn/${course.course_id}/lesson/${course.first_lesson_id}` 
                : `/student/course/${course.course_id}`;

              return (
                <div 
                  key={course.enrollment_id} 
                  className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    {course.course_thumbnail ? (
                      <img
                        src={course.course_thumbnail}
                        alt={course.course_title}
                        className="w-20 h-14 rounded-xl object-cover shrink-0 border border-slate-100"
                      />
                    ) : (
                      <div className="w-20 h-14 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0 text-indigo-600">
                        <BookOpen className="w-6 h-6" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                          {course.category_name}
                        </span>
                        {isCompleted && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Completed
                          </span>
                        )}
                      </div>
                      <Link 
                        to={`/student/course/${course.course_id}`}
                        className="font-bold text-slate-900 text-sm hover:text-indigo-600 transition-colors line-clamp-1"
                      >
                        {course.course_title}
                      </Link>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Enrolled {new Date(course.enrolled_at).toLocaleDateString()}
                        {course.total_lessons > 0 && ` • ${course.completed_lessons} of ${course.total_lessons} lessons completed`}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 lg:gap-6 shrink-0">
                    <div className="w-full sm:w-56 space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-600">Progress</span>
                        <span className={isCompleted ? 'text-emerald-600' : 'text-indigo-600'}>
                          {course.progress_percentage}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isCompleted 
                              ? 'bg-emerald-500' 
                              : 'bg-gradient-to-r from-indigo-500 to-indigo-600'
                          }`}
                          style={{ width: `${course.progress_percentage}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <Link
                        to={continueUrl}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shadow-2xs"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{isCompleted ? 'Review' : 'Continue'}</span>
                      </Link>

                      {course.has_certificate ? (
                        <Link
                          to="/student/certificates"
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors"
                          title="View Certificate"
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Certificate</span>
                        </Link>
                      ) : (
                        <Link
                          to={`/student/course/${course.course_id}`}
                          className="inline-flex items-center justify-center px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                          title="View Course Syllabus"
                        >
                          Details
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyProgress;
