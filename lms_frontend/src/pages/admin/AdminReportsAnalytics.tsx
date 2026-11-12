import React, { useState } from 'react';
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
import { mockPlatformStats } from '../../services/mockData';

export const AdminReportsAnalytics: React.FC = () => {
  const [timeRange, setTimeRange] = useState('30d');

  const topCourses = [
    { name: 'Full-Stack React & Django REST Enterprise Mastery', students: 2450, revenue: 219275.50, rating: 4.95 },
    { name: 'Applied Generative AI, RAG & Vector Databases Masterclass', students: 1820, revenue: 163618.00, rating: 4.90 },
    { name: 'Modern Cloud Architecture with Docker, K8s & AWS', students: 1540, revenue: 61584.60, rating: 4.80 },
    { name: 'Enterprise UI/UX Design Systems & Figma Tokens', students: 1890, revenue: 56681.10, rating: 4.88 }
  ];

  const monthlyBreakdown = [
    { month: 'Sep 2025', revenue: 18400, students: 820 },
    { month: 'Oct 2025', revenue: 22100, students: 1100 },
    { month: 'Nov 2025', revenue: 28900, students: 1450 },
    { month: 'Dec 2025', revenue: 34200, students: 1980 },
    { month: 'Jan 2026', revenue: 41000, students: 2400 },
    { month: 'Feb 2026 (MTD)', revenue: 48250, students: 3100 },
  ];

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
            ${mockPlatformStats.totalRevenue.toLocaleString()}
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" />
            +18.4% YoY growth
          </span>
        </div>
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Enrolled Learners</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            {mockPlatformStats.totalStudents.toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Across 85 countries</span>
        </div>
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Graduation & Completion</span>
          <p className="text-2xl font-black text-purple-600 mt-1">
            {mockPlatformStats.completionRate}%
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Exceeds 15% MOOC average</span>
        </div>
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Faculty Payout Share</span>
          <p className="text-2xl font-black text-slate-900 mt-1">71.2%</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Creator economy engine</span>
        </div>
      </div>

      {/* Revenue Trajectory Visual */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">Monthly Revenue & User Acquisition Trajectory</h3>
            <p className="text-xs text-slate-500">PostgreSQL payment ledger aggregation</p>
          </div>
          <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Consecutive 6-Month Growth
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {monthlyBreakdown.map((item, idx) => (
            <div key={idx} className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{item.month}</span>
              <p className="text-lg font-black text-slate-900">${item.revenue.toLocaleString()}</p>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Students:</span>
                <span className="font-bold text-indigo-600">+{item.students}</span>
              </div>
            </div>
          ))}
        </div>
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
              {topCourses.map((c, i) => (
                <tr key={i} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4 font-bold text-slate-900 max-w-sm line-clamp-1">
                    {c.name}
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-700">
                    {c.students.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 font-mono font-bold text-emerald-600">
                    ${c.revenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-6 py-4 font-bold text-amber-500">
                    ★ {c.rating}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[10px] border border-indigo-200">
                      Tier 1 Best Seller
                    </span>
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
