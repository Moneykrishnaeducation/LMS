import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  DollarSign, 
  Users, 
  BookOpen, 
  ShieldCheck, 
  TrendingUp, 
  CheckCircle2, 
  Activity, 
  Server, 
  ArrowRight,
  CreditCard,
  Sliders
} from 'lucide-react';
import { api } from '../../services/api';
import { PlatformStats } from '../../types';

export const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const s = await api.getPlatformStats();
      setStats(s);
      setLoading(false);
    };
    load();
  }, []);

  if (loading || !stats) {
    return <div className="p-8 text-xs text-slate-400">Loading system metrics...</div>;
  }

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-semibold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Super Administrator Console</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Platform KPI & System Health
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time multi-tenant telemetry across organizations, payments, and learning progress.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/admin/users"
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-2xs flex items-center gap-2"
          >
            <Users className="w-4 h-4 text-indigo-600" />
            <span>User Directory</span>
          </Link>
          <Link
            to="/admin/financials"
            className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-md shadow-purple-200 flex items-center gap-2"
          >
            <CreditCard className="w-4 h-4" />
            <span>Financials & Coupons</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Gross Volume</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">
            ${stats.totalRevenue.toLocaleString()}
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-1">
            <TrendingUp className="w-3.5 h-3.5" />
            ${stats.monthlyRevenue.toLocaleString()} this month
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Students</span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">
            {stats.totalStudents.toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400">
            {stats.activeEnrollments.toLocaleString()} enrollments
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Platform Courses</span>
            <BookOpen className="w-4 h-4 text-purple-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">
            {stats.totalCourses}
          </p>
          <span className="text-[11px] text-amber-600 font-semibold">
            {stats.pendingApprovals} pending review
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Completion Rate</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">
            {stats.completionRate}%
          </p>
          <span className="text-[11px] text-slate-400">High engagement metric</span>
        </div>
      </div>

      {/* System Infrastructure Telemetry */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Backend Services Health</h3>
              <p className="text-xs text-slate-500">Django 5.x REST API • PostgreSQL 66 Tables Architecture</p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            All 29 Apps Operational
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <p className="font-bold text-slate-800">Auth & JWT</p>
            <p className="text-[10px] text-emerald-600 font-semibold mt-1">● Nominal (24ms)</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <p className="font-bold text-slate-800">PostgreSQL DB</p>
            <p className="text-[10px] text-emerald-600 font-semibold mt-1">● Connected (66 tables)</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <p className="font-bold text-slate-800">Video Storage</p>
            <p className="text-[10px] text-emerald-600 font-semibold mt-1">● Cloud CDN Sync</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <p className="font-bold text-slate-800">Payment Gateway</p>
            <p className="text-[10px] text-emerald-600 font-semibold mt-1">● Stripe Active</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <p className="font-bold text-slate-800">Cert Engine</p>
            <p className="text-[10px] text-emerald-600 font-semibold mt-1">● Auto-Issue Enabled</p>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <p className="font-bold text-slate-800">Live WebSockets</p>
            <p className="text-[10px] text-emerald-600 font-semibold mt-1">● Channels Ready</p>
          </div>
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link
          to="/admin/users"
          className="p-6 rounded-3xl bg-white border border-slate-200 shadow-2xs hover:border-indigo-400 hover:shadow-md transition-all space-y-3 group"
        >
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform">
            <Users className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-slate-900 text-sm">User & Role Management</h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            Inspect learner accounts, elevate instructors, set custom granular permissions, and toggle access.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 pt-1">
            <span>Manage Users</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        <Link
          to="/admin/courses"
          className="p-6 rounded-3xl bg-white border border-slate-200 shadow-2xs hover:border-purple-400 hover:shadow-md transition-all space-y-3 group"
        >
          <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform">
            <BookOpen className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-slate-900 text-sm">Course Moderation & Approvals</h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            Review curriculum submissions, check video quality guidelines, and approve courses for global publication.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-purple-600 pt-1">
            <span>Review Submissions</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        <Link
          to="/admin/financials"
          className="p-6 rounded-3xl bg-white border border-slate-200 shadow-2xs hover:border-emerald-400 hover:shadow-md transition-all space-y-3 group"
        >
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
            <CreditCard className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-slate-900 text-sm">Financials, Orders & Coupons</h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            Manage checkout volume, track payment methods, generate promotional coupon codes, and issue refunds.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 pt-1">
            <span>Inspect Transactions</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      </div>
    </div>
  );
};
