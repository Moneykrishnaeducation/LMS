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
  Sliders,
  FolderTree,
  Award,
  Video,
  Mail,
  Bell,
  Tag,
  Star,
  BarChart3,
  FileText,
  Key,
  ShieldAlert,
  Sparkles,
  HelpCircle,
  CheckSquare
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

  const moduleCategories = [
    {
      title: 'Identity & Access Control',
      links: [
        { to: '/admin/users', label: 'User Directory', desc: 'All registered accounts', icon: Users, color: 'text-indigo-600 bg-indigo-50' },
        { to: '/admin/staff', label: 'Staff Roster', desc: 'Support agents & ops', icon: ShieldAlert, color: 'text-amber-600 bg-amber-50' },
        { to: '/admin/instructors', label: 'Faculty & Creators', desc: 'Vetting & payouts', icon: Award, color: 'text-purple-600 bg-purple-50' },
        { to: '/admin/roles-permissions', label: 'Roles & RBAC', desc: 'Granular permissions', icon: Key, color: 'text-blue-600 bg-blue-50' },
      ]
    },
    {
      title: 'Curriculum & Academic Ops',
      links: [
        { to: '/admin/courses', label: 'Course Catalog', desc: 'Moderation & QA', icon: BookOpen, color: 'text-indigo-600 bg-indigo-50' },
        { to: '/admin/categories', label: 'Categories & Tracks', desc: 'Catalog taxonomy', icon: FolderTree, color: 'text-emerald-600 bg-emerald-50' },
        { to: '/admin/enrollments', label: 'Student Enrollments', desc: 'Active seat ledger', icon: Users, color: 'text-purple-600 bg-purple-50' },
        { to: '/admin/live-classes', label: 'Live Streams & Webinars', desc: 'Video broadcasting', icon: Video, color: 'text-rose-600 bg-rose-50' },
        { to: '/admin/assignments', label: 'Assignments', desc: 'Submissions & grading', icon: CheckSquare, color: 'text-amber-600 bg-amber-50' },
        { to: '/admin/quizzes', label: 'Quizzes Bank', desc: 'Automated test bank', icon: HelpCircle, color: 'text-cyan-600 bg-cyan-50' },
        { to: '/admin/certificates', label: 'Certificates', desc: 'Digital diplomas', icon: Award, color: 'text-emerald-600 bg-emerald-50' },
        { to: '/admin/reviews', label: 'Reviews Moderation', desc: 'Ratings & testimonials', icon: Star, color: 'text-amber-600 bg-amber-50' },
      ]
    },
    {
      title: 'Monetization & Financials',
      links: [
        { to: '/admin/memberships', label: 'Membership Tiers', desc: 'Subscription packaging', icon: Sparkles, color: 'text-purple-600 bg-purple-50' },
        { to: '/admin/subscriptions', label: 'Customer Subscriptions', desc: 'Recurring MRR accounts', icon: CreditCard, color: 'text-indigo-600 bg-indigo-50' },
        { to: '/admin/payments', label: 'Payment Processors', desc: 'Stripe & PayPal gateways', icon: DollarSign, color: 'text-emerald-600 bg-emerald-50' },
        { to: '/admin/transactions', label: 'Transactions Ledger', desc: 'Invoices & refunds', icon: CreditCard, color: 'text-blue-600 bg-blue-50' },
        { to: '/admin/coupons', label: 'Promotional Coupons', desc: 'Discount voucher engine', icon: Tag, color: 'text-rose-600 bg-rose-50' },
      ]
    },
    {
      title: 'Marketing, Analytics & Governance',
      links: [
        { to: '/admin/community', label: 'Community Forums', desc: 'Post moderation & flags', icon: Users, color: 'text-indigo-600 bg-indigo-50' },
        { to: '/admin/email-marketing', label: 'Email Campaigns', desc: 'Broadcast sequences', icon: Mail, color: 'text-blue-600 bg-blue-50' },
        { to: '/admin/notifications', label: 'System Banners', desc: 'In-app alert dispatch', icon: Bell, color: 'text-amber-600 bg-amber-50' },
        { to: '/admin/reports-analytics', label: 'Reports & Analytics', desc: 'Business intelligence', icon: BarChart3, color: 'text-purple-600 bg-purple-50' },
        { to: '/admin/cms', label: 'CMS & Static Content', desc: 'Policies & landing pages', icon: FileText, color: 'text-cyan-600 bg-cyan-50' },
        { to: '/admin/settings', label: 'System Settings', desc: 'Environment variables', icon: Sliders, color: 'text-slate-600 bg-slate-100' },
        { to: '/admin/audit-logs', label: 'Security Audit Logs', desc: 'Immutable forensic trail', icon: ShieldCheck, color: 'text-emerald-600 bg-emerald-50' },
      ]
    }
  ];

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
            to="/admin/transactions"
            className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-md shadow-purple-200 flex items-center gap-2"
          >
            <CreditCard className="w-4 h-4" />
            <span>Financials & Orders</span>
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

      {/* Module Directory */}
      <div className="space-y-6">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-lg font-black text-slate-900 tracking-tight">Super Admin Operational Modules</h2>
          <p className="text-xs text-slate-500">Direct shortcuts to all platform administrative modules.</p>
        </div>

        {moduleCategories.map((cat, idx) => (
          <div key={idx} className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">{cat.title}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {cat.links.map((link, lidx) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={lidx}
                    to={link.to}
                    className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs hover:border-indigo-400 hover:shadow-md transition-all flex items-start gap-3 group"
                  >
                    <div className={`p-2.5 rounded-xl shrink-0 group-hover:scale-105 transition-transform ${link.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 group-hover:text-indigo-600 transition-colors truncate">
                        {link.label}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                        {link.desc}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
