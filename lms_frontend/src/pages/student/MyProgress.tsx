import React, { useEffect, useState } from 'react';
import { 
  TrendingUp, 
  Award, 
  Clock, 
  CheckCircle2, 
  Flame, 
  Calendar, 
  Target,
  BarChart3,
  BookOpen
} from 'lucide-react';
import { api } from '../../services/api';
import { Enrollment } from '../../types';

export const MyProgress: React.FC = () => {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await api.getEnrollments();
      setEnrollments(data);
      setLoading(false);
    };
    load();
  }, []);

  const totalCourses = enrollments.length;
  const completedCourses = enrollments.filter(e => e.progress_percentage >= 100).length;
  const averageProgress = totalCourses > 0 
    ? Math.round(enrollments.reduce((acc, e) => acc + Number(e.progress_percentage), 0) / totalCourses) 
    : 0;

  const weeklyActivity = [
    { day: 'Mon', hours: 2.5, height: '65%' },
    { day: 'Tue', hours: 3.2, height: '80%' },
    { day: 'Wed', hours: 1.8, height: '45%' },
    { day: 'Thu', hours: 4.0, height: '100%' },
    { day: 'Fri', hours: 2.1, height: '52%' },
    { day: 'Sat', hours: 3.5, height: '88%' },
    { day: 'Sun', hours: 1.5, height: '38%' },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-slate-200">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Learning Analytics</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          My Learning Progress & Milestones
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Comprehensive telemetry of your study habits, lecture completion rates, and learning streaks.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Study Streak</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">14 Days</p>
          <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-1">
            Personal Best Record!
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Hours</span>
            <Clock className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">48.6 hrs</p>
          <span className="text-[11px] text-slate-400">Time spent in classroom</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Average Completion</span>
            <Target className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{averageProgress}%</p>
          <span className="text-[11px] text-slate-400">Across {totalCourses} enrollments</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Completed Courses</span>
            <CheckCircle2 className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{completedCourses}</p>
          <span className="text-[11px] text-slate-400">Fully finished programs</span>
        </div>
      </div>

      {/* Weekly Activity Chart */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Weekly Study Activity</h3>
            <p className="text-xs text-slate-500">Hours spent watching lessons and completing assessments</p>
          </div>
          <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
            18.6 hrs this week
          </span>
        </div>

        <div className="flex items-end justify-between h-48 pt-8 px-4 border-b border-slate-100 gap-3 sm:gap-6">
          {weeklyActivity.map((day) => (
            <div key={day.day} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
              <span className="text-[10px] font-bold text-slate-400 group-hover:text-indigo-600 transition-colors">
                {day.hours}h
              </span>
              <div className="w-full max-w-[40px] bg-slate-100 rounded-t-xl overflow-hidden h-full flex items-end">
                <div
                  className="w-full bg-indigo-600 group-hover:bg-indigo-700 transition-all duration-300 rounded-t-xl"
                  style={{ height: day.height }}
                ></div>
              </div>
              <span className="text-xs font-semibold text-slate-600 mt-1">{day.day}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Course By Course Detailed Progress */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Course Completion Status</h3>
          <p className="text-xs text-slate-500">Individual program breakdown and milestone achievements</p>
        </div>

        <div className="divide-y divide-slate-100">
          {enrollments.map((enr) => (
            <div key={enr.id} className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors">
              <div className="flex items-center gap-4">
                <img
                  src={enr.course.thumbnail}
                  alt={enr.course.title}
                  className="w-16 h-10 rounded-xl object-cover shrink-0"
                />
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">{enr.course.title}</h4>
                  <p className="text-xs text-slate-400">
                    Enrolled {new Date(enr.enrolled_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="w-full sm:w-64 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-600">Completion</span>
                  <span className="text-indigo-600">{enr.progress_percentage}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-indigo-600 rounded-full"
                    style={{ width: `${enr.progress_percentage}%` }}
                  ></div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
