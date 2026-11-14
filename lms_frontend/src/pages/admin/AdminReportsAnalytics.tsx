import React, { useState, useEffect } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  Download, 
  DollarSign, 
  Users, 
  BookOpen, 
  Award, 
  Clock, 
  CheckCircle2, 
  Calendar, 
  Layers, 
  ArrowUpRight 
} from 'lucide-react';
import { api } from '../../services/api';
import { PlatformStats, Course } from '../../types';

export const AdminReportsAnalytics: React.FC = () => {
  const [timeRange, setTimeRange] = useState('30d');
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [dailyAnalytics, setDailyAnalytics] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getPlatformStats(),
      api.getCourses(),
      api.getStaffReports()
    ]).then(([statData, courseData, reportData]) => {
      setStats(statData);
      setCourses(courseData);
      if (reportData?.daily_analytics?.length) {
        setDailyAnalytics(reportData.daily_analytics);
      }
    }).finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Executive Business Intelligence</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Reports & Platform Analytics
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Holistic telemetry across gross platform merchandise volume, cohort retention, syllabus completion rates, and churn.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-700 outline-none shadow-2xs"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last Quarter</option>
            <option value="1y">Trailing 12 Months</option>
          </select>

          <button className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 cursor-pointer">
            <Download className="w-4 h-4" />
            <span>Download Executive PDF</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Gross Lifetime GMV</span>
          <p className="text-2xl font-black text-slate-900 mt-1">
            ${(stats?.totalRevenue || 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-500 font-semibold mt-1 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
            Verified transactions
          </span>
        </div>
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Enrolled Learners</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            {(stats?.totalStudents || 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Active user community</span>
        </div>
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Graduation & Completion</span>
          <p className="text-2xl font-black text-purple-600 mt-1">
            {stats?.completionRate || 0}%
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Verified course completion rate</span>
        </div>
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Published Bootcamps</span>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {courses.length}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Active curriculum tracks</span>
        </div>
      </div>

      {/* Revenue Trajectory Visual */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">Revenue & User Acquisition Trajectory</h3>
            <p className="text-xs text-slate-500">PostgreSQL payment ledger aggregation</p>
          </div>
          <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
            Real-time Telemetry
          </span>
        </div>

        {dailyAnalytics.length === 0 ? (
          <div className="py-12 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <BarChart3 className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            <p className="text-xs font-medium text-slate-500">No historical analytics records captured yet.</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Telemetry aggregates automatically as student enrollments and transactions occur.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {dailyAnalytics.slice(0, 6).map((item, idx) => (
              <div key={idx} className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  {item.analytics_date ? new Date(item.analytics_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : `Day ${idx + 1}`}
                </span>
                <p className="text-lg font-black text-slate-900">${Number(item.total_revenue || 0).toLocaleString()}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Students:</span>
                  <span className="font-bold text-indigo-600">+{item.total_enrollments || item.new_users || 0}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top Earning Courses Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Highest Grossing Curriculum Programs</h3>
          <p className="text-xs text-slate-500">Ranked by revenue generation and student satisfaction</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Course Program</th>
                <th className="px-6 py-3.5">Total Learners</th>
                <th className="px-6 py-3.5">Gross Revenue</th>
                <th className="px-6 py-3.5">Rating</th>
                <th className="px-6 py-3.5 text-right">Performance Index</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">Loading course analytics...</td>
                </tr>
              ) : courses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">No courses published yet.</td>
                </tr>
              ) : (
                courses.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-900 max-w-sm line-clamp-1">
                      {c.title}
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-700">
                      {(c.students_count || 0).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 font-mono font-bold text-emerald-600">
                      ${(((c.discount_price ?? c.price) || 0) * (c.students_count || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-6 py-4 font-bold text-amber-500">
                      ★ {c.rating ? Number(c.rating).toFixed(1) : '—'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className={`px-2.5 py-1 rounded-full font-bold text-[10px] border ${(c.students_count || 0) > 10 ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                        {(c.students_count || 0) > 10 ? 'Popular' : 'Active'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
