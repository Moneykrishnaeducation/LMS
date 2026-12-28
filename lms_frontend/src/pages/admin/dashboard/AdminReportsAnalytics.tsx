import React, { useState, useEffect } from 'react';
import { BarChart3, Download } from 'lucide-react';
import { api } from '../../../services/api';
import { PlatformStats, Course } from '../../../types';
import { AdminSectionHeader } from '../../../components/admin';

export const AdminReportsAnalytics: React.FC = () => {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [dailyAnalytics, setDailyAnalytics] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const loadReports = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [statData, courseData, reportData] = await Promise.all([
        api.getPlatformStats(),
        api.getCourses(),
        api.getStaffReports(),
      ]);
      setStats(statData);
      setCourses(courseData);
      if (reportData?.daily_analytics?.length) {
        setDailyAnalytics(reportData.daily_analytics);
      } else {
        setDailyAnalytics([]);
      }
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleExportCsv = () => {
    const header = ['Course Title', 'Total Learners', 'Modules', 'Rating'];
    const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = courses.map((c) => [
      c.title || '',
      c.students_count || 0,
      c.sections?.length || 0,
      c.rating ? Number(c.rating).toFixed(1) : '',
    ]);
    const csv = [header, ...rows].map((row) => row.map(escape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `course-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        eyebrow="Business intelligence"
        title="Reports & platform analytics"
        description="Overview of learner enrollments, course counts, and syllabus completion rates."
        actions={
          <button
            type="button"
            disabled={loading || courses.length === 0}
            onClick={handleExportCsv}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:text-sm"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        }
      />

      {loadError && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <span>Analytics could not be loaded right now.</span>
          <button
            type="button"
            onClick={loadReports}
            className="inline-flex min-h-9 items-center justify-center rounded-lg border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-800 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total enrolled learners</span>
          <p className="text-2xl font-bold text-teal-700 mt-1">
            {loading ? '—' : (stats?.totalStudents || 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Active user community</span>
        </div>
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Completion rate</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {loading ? '—' : `${stats?.completionRate || 0}%`}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Verified course completion rate</span>
        </div>
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Published courses</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {loading ? '—' : courses.length}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Active curriculum tracks</span>
        </div>
      </div>

      {/* User & Enrollment Trajectory Visual */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">Enrollment & user acquisition trajectory</h3>
            <p className="text-xs text-slate-500">Daily analytics aggregation</p>
          </div>
          <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1 rounded-full border border-slate-200 self-start sm:self-auto">
            Daily snapshots
          </span>
        </div>

        {dailyAnalytics.length === 0 ? (
          <div className="py-12 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <BarChart3 className="w-8 h-8 mx-auto mb-2 text-slate-300" aria-hidden="true" />
            <p className="text-xs font-medium text-slate-600">No historical analytics records captured yet.</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Snapshots appear as student enrollments occur.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {dailyAnalytics.slice(0, 6).map((item, idx) => (
              <div key={idx} className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  {item.analytics_date
                    ? new Date(item.analytics_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                    : `Day ${idx + 1}`}
                </span>
                <p className="text-lg font-bold text-slate-900">+{item.total_enrollments || 0}</p>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>New Users</span>
                  <span className="font-bold text-teal-700">+{item.new_users || 0}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top Enrolled Courses Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Enrolled curriculum programs</h3>
          <p className="text-xs text-slate-500">Ranked by learner enrollment and student rating</p>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-3 p-3 lg:hidden">
          {loading ? (
            <p className="py-8 text-center text-xs text-slate-500">Loading course analytics...</p>
          ) : courses.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No courses published yet.</p>
          ) : (
            courses.map((c) => (
              <article key={c.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="line-clamp-2 text-sm font-bold text-slate-900">{c.title}</h4>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-full font-semibold text-[10px] border ${
                      (c.students_count || 0) > 10
                        ? 'bg-teal-50 text-teal-800 border-teal-200'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {(c.students_count || 0) > 10 ? 'Popular' : 'Active'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span>
                    <strong className="text-slate-900">{(c.students_count || 0).toLocaleString()}</strong> learners
                  </span>
                  <span className="text-slate-300">&bull;</span>
                  <span>
                    <strong className="text-slate-900">{c.sections?.length || 0}</strong> modules
                  </span>
                  <span className="text-slate-300">&bull;</span>
                  <span className="font-semibold text-amber-600">
                    {c.rating ? `★ ${Number(c.rating).toFixed(1)}` : '—'}
                  </span>
                </div>
              </article>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-5 py-3.5">Course program</th>
                <th className="px-5 py-3.5">Total learners</th>
                <th className="px-5 py-3.5">Modules</th>
                <th className="px-5 py-3.5">Rating</th>
                <th className="px-5 py-3.5 text-right">Performance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">Loading course analytics...</td>
                </tr>
              ) : courses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">No courses published yet.</td>
                </tr>
              ) : (
                courses.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4 font-semibold text-slate-900 max-w-sm">
                      <span className="line-clamp-1">{c.title}</span>
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-700">
                      {(c.students_count || 0).toLocaleString()}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-700">
                      {c.sections?.length || 0}
                    </td>
                    <td className="px-5 py-4 font-semibold text-amber-600">
                      {c.rating ? `★ ${Number(c.rating).toFixed(1)}` : '—'}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <span
                        className={`px-2.5 py-1 rounded-full font-semibold text-[10px] border ${
                          (c.students_count || 0) > 10
                            ? 'bg-teal-50 text-teal-800 border-teal-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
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
