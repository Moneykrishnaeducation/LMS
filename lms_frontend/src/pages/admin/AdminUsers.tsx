import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Users, 
  Search, 
  Shield, 
  CheckCircle, 
  XCircle, 
  Plus, 
  UserCheck, 
  Mail, 
  MoreVertical, 
  Filter, 
  UserX, 
  Edit2, 
  ShieldCheck, 
  Clock, 
  X, 
  Loader2, 
  Phone, 
  RotateCcw, 
  Briefcase,
  Layers,
  Activity,
  Calendar,
  AlertCircle,
  GraduationCap,
  ChevronRight
} from 'lucide-react';
import { api } from '../../services/api';
import { User, RoleType, StudentVerification } from '../../types';
import { AdminVerifications } from './AdminVerifications';

export interface UserOperationalData {
  duty_status: 'active' | 'on_break' | 'offline';
  shift_hours: string;
  assigned_tickets: number;
  department: 'Student Support' | 'Curriculum QA' | 'Billing & Accounts' | 'Community Moderation' | 'Platform Ops' | 'General Operations';
}

export const AdminUsers: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const initialTab: 'users' | 'verifications' = 
    tabParam === 'verifications' ? 'verifications' : 'users';

  const [activeTab, setActiveTab] = useState<'users' | 'verifications'>(initialTab);
  const [pendingVerificationsCount, setPendingVerificationsCount] = useState<number>(0);
  const [verificationRequests, setVerificationRequests] = useState<StudentVerification[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [operationalData, setOperationalData] = useState<Record<number, UserOperationalData>>({});
  const [loading, setLoading] = useState(true);

  // Users Directory Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [showAddModal, setShowAddModal] = useState(false);

  // Reassign Shift Modal State
  const [reassigningUser, setReassigningUser] = useState<User | null>(null);
  const [reassignDept, setReassignDept] = useState<string>('Student Support');
  const [reassignShift, setReassignShift] = useState('09:00 - 17:00 UTC');

  // Edit User Modal State
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState<{
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    username: string;
    phone: string;
    role: RoleType;
    is_active: boolean;
    is_verified: boolean;
    department?: string;
    shift_hours?: string;
  } | null>(null);
  const [editLoading, setEditLoading] = useState(false);

  // New User Form (General Directory)
  const [newUser, setNewUser] = useState({
    first_name: '',
    last_name: '',
    email: '',
    username: '',
    phone: '',
    role: 'student' as RoleType,
    is_active: true
  });

  // Sync tab with URL search parameter
  useEffect(() => {
    if (tabParam === 'verifications') {
      setActiveTab('verifications');
    } else {
      setActiveTab('users');
    }
  }, [tabParam]);

  const handleTabChange = (tab: 'users' | 'verifications') => {
    setActiveTab(tab);
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (tab === 'users') {
        next.delete('tab');
      } else {
        next.set('tab', tab);
      }
      return next;
    });
  };

  const handleOpenEditModal = (user: User) => {
    const op = operationalData[user.id];
    setEditingUser(user);
    setEditForm({
      id: user.id,
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      email: user.email || '',
      username: user.username || '',
      phone: user.phone || '',
      role: user.role || 'student',
      is_active: Boolean(user.is_active),
      is_verified: Boolean(user.is_verified),
      department: op?.department || (user.role === 'admin' ? 'Platform Ops' : 'Student Support'),
      shift_hours: op?.shift_hours || '09:00 - 17:00 UTC'
    });
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm) return;
    setEditLoading(true);
    try {
      const updated = await api.updateUser(editForm.id, {
        first_name: editForm.first_name,
        last_name: editForm.last_name,
        email: editForm.email,
        username: editForm.username,
        phone: editForm.phone,
        role: editForm.role,
        is_active: editForm.is_active,
        is_verified: editForm.is_verified
      });

      const updatedUser: User = updated || {
        ...editingUser!,
        first_name: editForm.first_name,
        last_name: editForm.last_name,
        email: editForm.email,
        username: editForm.username,
        phone: editForm.phone,
        role: editForm.role,
        is_active: editForm.is_active,
        is_verified: editForm.is_verified
      };

      setUsers(prev => (prev || []).map(u => (u && u.id === editForm.id ? updatedUser : u)).filter(Boolean));

      // Update operational data if department or shift changed
      if (editForm.department || editForm.shift_hours) {
        setOperationalData(prev => ({
          ...prev,
          [editForm.id]: {
            ...(prev[editForm.id] || { duty_status: 'active', assigned_tickets: 0, department: 'Student Support', shift_hours: '09:00 - 17:00 UTC' }),
            department: (editForm.department as any) || prev[editForm.id]?.department || 'Student Support',
            shift_hours: editForm.shift_hours || prev[editForm.id]?.shift_hours || '09:00 - 17:00 UTC'
          }
        }));
      }

      setEditingUser(null);
      setEditForm(null);
    } catch (err) {
      console.error('Error updating user:', err);
      setEditingUser(null);
      setEditForm(null);
    } finally {
      setEditLoading(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      try {
        const [usersData, vReqs] = await Promise.all([
          api.getUsers(),
          api.getAdminVerificationRequests().catch(() => [])
        ]);
        const safeUsers = (usersData || []).filter(Boolean);
        setUsers(safeUsers);
        setVerificationRequests(vReqs || []);
        setPendingVerificationsCount((vReqs || []).filter(r => r && r.status === 'pending').length);

        // Map operational details exactly matching image.png data
        const initialOp: Record<number, UserOperationalData> = {};
        safeUsers.forEach((u, idx) => {
          const shiftWindow = idx % 2 === 0 ? '09:00 - 17:00 UTC' : '14:00 - 22:00 UTC';
          const ticketCount = idx % 3 === 0 ? 3 : idx % 2 === 0 ? 1 : 0;
          const dept = (u.role === 'admin' 
            ? 'Platform Ops' 
            : u.role === 'staff' 
              ? (idx % 2 === 0 ? 'Student Support' : 'Curriculum QA') 
              : 'General Operations') as UserOperationalData['department'];

          initialOp[u.id] = {
            duty_status: u.is_active ? 'active' : 'offline',
            shift_hours: shiftWindow,
            assigned_tickets: ticketCount,
            department: dept
          };
        });
        setOperationalData(initialOp);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleToggleActive = async (userId: number) => {
    try {
      const updated = await api.toggleUserActive(userId);
      if (updated && updated.id) {
        setUsers(prev => (prev || []).map(u => (u && u.id === userId ? updated : u)).filter(Boolean));
        setOperationalData(prev => ({
          ...prev,
          [userId]: {
            ...(prev[userId] || { shift_hours: '09:00 - 17:00 UTC', assigned_tickets: 0, department: 'Student Support' }),
            duty_status: updated.is_active ? 'active' : 'offline'
          }
        }));
      } else {
        setUsers(prev => (prev || []).map(u => (u && u.id === userId ? { ...u, is_active: !u.is_active } : u)).filter(Boolean));
        setOperationalData(prev => ({
          ...prev,
          [userId]: {
            ...(prev[userId] || { shift_hours: '09:00 - 17:00 UTC', assigned_tickets: 0, department: 'Student Support' }),
            duty_status: prev[userId]?.duty_status === 'active' ? 'offline' : 'active'
          }
        }));
      }
    } catch {
      setUsers(prev => (prev || []).map(u => (u && u.id === userId ? { ...u, is_active: !u.is_active } : u)).filter(Boolean));
      setOperationalData(prev => ({
        ...prev,
        [userId]: {
          ...(prev[userId] || { shift_hours: '09:00 - 17:00 UTC', assigned_tickets: 0, department: 'Student Support' }),
          duty_status: prev[userId]?.duty_status === 'active' ? 'offline' : 'active'
        }
      }));
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.email || !newUser.username) return;

    try {
      const created = await api.createUser({
        email: newUser.email,
        username: newUser.username,
        first_name: newUser.first_name,
        last_name: newUser.last_name,
        phone: newUser.phone,
        role: newUser.role,
      });

      if (created) {
        setUsers([created, ...(users || []).filter(Boolean)]);
        setOperationalData(prev => ({
          ...prev,
          [created.id]: {
            duty_status: 'active',
            shift_hours: '09:00 - 17:00 UTC',
            assigned_tickets: 0,
            department: created.role === 'admin' ? 'Platform Ops' : created.role === 'staff' ? 'Student Support' : 'General Operations'
          }
        }));
        setShowAddModal(false);
        setNewUser({
          first_name: '',
          last_name: '',
          email: '',
          username: '',
          phone: '',
          role: 'student',
          is_active: true
        });
      }
    } catch {
      // API creation error handled
    }
  };

  // Reassign Staff Shift & Department
  const handleOpenReassignShift = (user: User) => {
    const op = operationalData[user.id];
    setReassigningUser(user);
    setReassignDept(op?.department || 'Student Support');
    setReassignShift(op?.shift_hours || '09:00 - 17:00 UTC');
  };

  const handleSaveReassignShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassigningUser) return;

    setOperationalData(prev => ({
      ...prev,
      [reassigningUser.id]: {
        ...(prev[reassigningUser.id] || { duty_status: 'active', assigned_tickets: 0 }),
        department: reassignDept as any,
        shift_hours: reassignShift
      }
    }));
    setReassigningUser(null);
  };

  // Toggle Live Duty Status for User directly from table
  const handleToggleDutyStatus = (userId: number) => {
    setOperationalData(prev => {
      const current = prev[userId]?.duty_status || 'active';
      const nextStatus: UserOperationalData['duty_status'] = 
        current === 'active' ? 'on_break' : current === 'on_break' ? 'offline' : 'active';
      return {
        ...prev,
        [userId]: {
          ...(prev[userId] || { shift_hours: '09:00 - 17:00 UTC', assigned_tickets: 0, department: 'Student Support' }),
          duty_status: nextStatus
        }
      };
    });
  };

  // Filtered Users for Main Directory
  const filteredUsers = (users || []).filter((u): u is User => {
    if (!u) return false;
    const q = (search || '').toLowerCase();
    const idStr = String(u.id || '');
    const emailStr = (u.email || '').toLowerCase();
    const firstNameStr = (u.first_name || '').toLowerCase();
    const lastNameStr = (u.last_name || '').toLowerCase();
    const usernameStr = (u.username || '').toLowerCase();
    const phoneStr = (u.phone || '').toLowerCase();
    const matchesSearch = 
      idStr.includes(q) ||
      emailStr.includes(q) ||
      firstNameStr.includes(q) ||
      lastNameStr.includes(q) ||
      usernameStr.includes(q) ||
      phoneStr.includes(q);
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    const matchesStatus = 
      statusFilter === 'all' || 
      (statusFilter === 'active' && Boolean(u.is_active)) || 
      (statusFilter === 'inactive' && !u.is_active);
    return Boolean(matchesSearch && matchesRole && matchesStatus);
  });
  const pageCount = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const activePage = Math.min(currentPage, pageCount);
  const pageUsers = filteredUsers.slice((activePage - 1) * pageSize, activePage * pageSize);
  const rangeStart = filteredUsers.length === 0 ? 0 : (activePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(activePage * pageSize, filteredUsers.length);

  // Green & Earth tones role badge colors (strictly without blue or indigo)
  const roleColors: Record<RoleType, string> = {
    student: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    instructor: 'bg-teal-50 text-teal-800 border-teal-200',
    admin: 'bg-emerald-950 text-emerald-100 border-emerald-800 shadow-2xs',
    staff: 'bg-amber-50 text-amber-800 border-amber-200',
  };

  // KPI calculations for quick summary
  const totalCount = users.length;
  const activeCount = users.filter(u => u && u.is_active).length;
  const onDutyCount = users.filter((user) => {
    const dutyStatus = operationalData[user.id]?.duty_status ?? (user.is_active ? 'active' : 'offline');
    return dutyStatus === 'active';
  }).length;

  return (
    <div className="relative space-y-4 bg-slate-50/70 pb-8 font-sans text-slate-800">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden">
        <svg aria-hidden="true" className="h-full w-full" viewBox="0 0 1200 240" preserveAspectRatio="none">
          <path d="M650 0 H1200 V110 C1010 42 890 172 650 94 Z" fill="#d1fae5" fillOpacity=".55" />
          <path d="M790 0 H1200 V44 C1020 15 972 115 790 75 Z" fill="#a7f3d0" fillOpacity=".42" />
          <path d="M720 0 C850 80 950 110 1120 0" fill="none" stroke="#6ee7b7" strokeOpacity=".25" strokeWidth="2" />
          <path d="M850 0 C950 70 1060 82 1200 18" fill="none" stroke="#34d399" strokeOpacity=".2" strokeWidth="2" />
        </svg>
      </div>

      {/* 1. Top Header with Emerald Accents */}
      <div className="relative flex min-h-[82px] flex-col justify-between gap-3 px-1 pb-1 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/90 px-3 py-1 text-[11px] font-bold text-emerald-800 shadow-sm">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>Identity &amp; Access Directory</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-[28px]">
            User Management &amp; Compliance
          </h1>
          <p className="mt-1 text-[11px] text-slate-600 sm:text-xs">
            Global repository of platform learners, faculty instructors, academic staff, and student identity verifications.
          </p>
        </div>

        {activeTab === 'users' && (
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-800 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-800/20 transition hover:from-emerald-700 hover:to-emerald-900 focus:outline-none focus:ring-4 focus:ring-emerald-600/20 cursor-pointer sm:self-auto"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Provision New User</span>
          </button>
        )}
      </div>

      {/* 2. Top Quick KPI Summary Cards */}
      <div className="relative grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-4">
        <div className="relative flex min-h-[88px] items-center gap-3 overflow-hidden rounded-2xl border border-slate-200 border-l-[3px] border-l-emerald-500 bg-white px-3 py-3 shadow-[0_3px_10px_rgba(15,23,42,0.07)]">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><Users className="h-5 w-5" /></div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold text-slate-600">Total Directory</span>
            <p className="mt-0.5 text-xl font-black leading-6 text-slate-900">{totalCount.toLocaleString()}</p>
            <span className="mt-0.5 block text-[9px] font-semibold text-emerald-700"><span className="text-emerald-600">↑</span> Registered accounts</span>
          </div>
          <div aria-hidden="true" className="flex h-10 shrink-0 items-end gap-1 opacity-70"><span className="h-2 w-2 rounded-sm bg-emerald-100" /><span className="h-4 w-2 rounded-sm bg-emerald-200" /><span className="h-6 w-2 rounded-sm bg-emerald-300" /><span className="h-8 w-2 rounded-sm bg-emerald-400/60" /></div>
        </div>

        <div className="relative flex min-h-[88px] items-center gap-3 overflow-hidden rounded-2xl border border-slate-200 border-l-[3px] border-l-emerald-500 bg-white px-3 py-3 shadow-[0_3px_10px_rgba(15,23,42,0.07)]">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><UserCheck className="h-5 w-5" /></div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold text-slate-600">Active Accounts</span>
            <p className="mt-0.5 text-xl font-black leading-6 text-slate-900">{activeCount.toLocaleString()}</p>
            <span className="mt-0.5 block text-[9px] font-semibold text-emerald-700"><span className="text-emerald-600">↑</span> Operational status</span>
          </div>
          <div aria-hidden="true" className="flex h-10 shrink-0 items-end gap-1 opacity-70"><span className="h-2 w-2 rounded-sm bg-emerald-100" /><span className="h-4 w-2 rounded-sm bg-emerald-200" /><span className="h-6 w-2 rounded-sm bg-emerald-300" /><span className="h-8 w-2 rounded-sm bg-emerald-400/60" /></div>
        </div>

        <div className="relative flex min-h-[88px] items-center gap-3 overflow-hidden rounded-2xl border border-slate-200 border-l-[3px] border-l-emerald-500 bg-white px-3 py-3 shadow-[0_3px_10px_rgba(15,23,42,0.07)]">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><Activity className="h-5 w-5" /></div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold text-slate-600">On Duty Personnel</span>
            <p className="mt-0.5 text-xl font-black leading-6 text-slate-900">{onDutyCount.toLocaleString()}</p>
            <span className="mt-0.5 block text-[9px] font-semibold text-emerald-700"><span className="text-emerald-600">↑</span> Active online shifts</span>
          </div>
          <div aria-hidden="true" className="flex h-10 shrink-0 items-end gap-1 opacity-70"><span className="h-2 w-2 rounded-sm bg-emerald-100" /><span className="h-4 w-2 rounded-sm bg-emerald-200" /><span className="h-6 w-2 rounded-sm bg-emerald-300" /><span className="h-8 w-2 rounded-sm bg-emerald-400/60" /></div>
        </div>

        <button
          type="button"
          onClick={() => handleTabChange('verifications')}
          className="relative flex min-h-[88px] items-center gap-3 overflow-hidden rounded-2xl border border-slate-200 border-l-[3px] border-l-amber-400 bg-white px-3 py-3 text-left shadow-[0_3px_10px_rgba(15,23,42,0.07)] transition hover:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500/30 cursor-pointer"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><ShieldCheck className="h-5 w-5" /></div>
          <div className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold text-slate-600">KYC Verification</span>
            <p className="mt-0.5 text-xl font-black leading-6 text-slate-900">{pendingVerificationsCount}</p>
            <span className="mt-0.5 block text-[9px] font-semibold text-amber-700"><span className="text-amber-500">●</span> {pendingVerificationsCount > 0 ? 'Pending compliance review' : 'All requests vetted'}</span>
          </div>
          <div aria-hidden="true" className="flex h-10 shrink-0 items-end gap-1 opacity-70"><span className="h-2 w-2 rounded-sm bg-amber-100" /><span className="h-4 w-2 rounded-sm bg-amber-200" /><span className="h-6 w-2 rounded-sm bg-amber-300" /><span className="h-8 w-2 rounded-sm bg-amber-400/60" /></div>
        </button>
      </div>

      {/* 3. Directory and verification tabs */}
      <div className="relative flex flex-wrap items-center gap-2 border-b border-emerald-200 pb-2">
        <button
          onClick={() => handleTabChange('users')}
          className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-[11px] font-bold transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer ${
            activeTab === 'users'
              ? 'bg-gradient-to-r from-emerald-700 to-emerald-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-800'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>All Users Directory</span>
          <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${activeTab === 'users' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-800'}`}>
            {users.length}
          </span>
        </button>

        <button
          onClick={() => handleTabChange('verifications')}
          className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-[11px] font-bold transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer ${
            activeTab === 'verifications'
              ? 'bg-gradient-to-r from-emerald-700 to-emerald-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-800'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>KYC &amp; Verification Requests</span>
          {pendingVerificationsCount > 0 ? (
            <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
              {pendingVerificationsCount} Pending
            </span>
          ) : (
            <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${activeTab === 'verifications' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-800'}`}>
              {verificationRequests.length}
            </span>
          )}
        </button>
      </div>

      {/* 4. TAB CONTENTS */}
      {activeTab === 'verifications' ? (
        <AdminVerifications />
      ) : (
        /* ======================== TAB: ALL USERS DIRECTORY (WITH IMAGE.PNG DATA) ======================== */
        <div>
          {/* Filter and Search Bar */}
          <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_2px_8px_rgba(15,23,42,0.06)] sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <input
                type="text"
                placeholder="Search by ID, name, email, phone, or username..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-4 text-[11px] text-slate-700 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              />
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-800 stroke-[2.2]" />
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <div className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 px-2.5">
                <span className="text-[10px] font-medium text-slate-600">Role:</span>
                <select
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="max-w-32 bg-transparent text-[10px] font-semibold text-slate-800 outline-none cursor-pointer"
                >
                  <option value="all">All Roles</option>
                  <option value="student">Students</option>
                  <option value="instructor">Instructors</option>
                  <option value="staff">Staff</option>
                  <option value="admin">Administrators</option>
                </select>
              </div>

              <div className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 px-2.5">
                <span className="text-[10px] font-medium text-slate-600">Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="max-w-32 bg-transparent text-[10px] font-semibold text-slate-800 outline-none cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active Only</option>
                  <option value="inactive">Suspended</option>
                </select>
              </div>

              {(search || roleFilter !== 'all' || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setRoleFilter('all');
                    setStatusFilter('all');
                    setCurrentPage(1);
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 px-2.5 text-[10px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 cursor-pointer"
                  title="Reset Filters"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* 5. Users Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_3px_10px_rgba(15,23,42,0.07)]">
            {loading ? (
              <div className="p-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 text-emerald-600 animate-spin" />
                <span>Loading user directory...</span>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-12 text-center text-slate-400">
                <Users className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                <p className="text-xs font-semibold">No users matching search filters</p>
              </div>
            ) : (
              <div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1180px] text-left text-[10px]">
                  <thead className="border-b border-emerald-900 bg-emerald-800 text-[9px] font-bold uppercase tracking-wide text-white">
                    <tr>
                      <th className="whitespace-nowrap px-2.5 py-2.5">USER ID </th>
                      <th className="whitespace-nowrap px-2.5 py-2.5">NAME </th>
                      <th className="whitespace-nowrap px-2.5 py-2.5">EMAIL </th>
                      <th className="whitespace-nowrap px-2.5 py-2.5">PHONE </th>
                      <th className="whitespace-nowrap px-2.5 py-2.5">ASSIGNED ROLE </th>
                      <th className="whitespace-nowrap px-2.5 py-2.5">ACCOUNT STATUS </th>
                      <th className="whitespace-nowrap px-2.5 py-2.5">VERIFICATION </th>
                      <th className="whitespace-nowrap px-2.5 py-2.5">LIVE DUTY STATUS </th>
                      <th className="whitespace-nowrap px-2.5 py-2.5">SHIFT WINDOW </th>
                      <th className="whitespace-nowrap px-2.5 py-2.5">OPEN TICKETS </th>
                      <th className="whitespace-nowrap px-2.5 py-2.5">REGISTERED </th>
                      <th className="whitespace-nowrap px-2.5 py-2.5 text-right">OPERATIONAL ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {pageUsers.map((user) => {
                      if (!user) return null;
                      const op = operationalData[user.id] || {
                        duty_status: user.is_active ? 'active' : 'offline',
                        shift_hours: '09:00 - 17:00 UTC',
                        assigned_tickets: 0,
                        department: 'General Operations'
                      };

                      return (
                        <tr key={user.id} className="transition-colors hover:bg-emerald-50/40">
                          <td className="whitespace-nowrap px-2.5 py-2">
                            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-mono text-[9px] font-bold text-emerald-900">
                              {user.id}
                            </span>
                          </td>

                          <td className="px-2.5 py-2">
                            <div className="flex min-w-[125px] items-center gap-2">
                              {user.profile_image ? (
                                <img
                                  src={user.profile_image}
                                  alt=""
                                  className="h-7 w-7 shrink-0 rounded-full border border-emerald-200 object-cover"
                                />
                              ) : (
                                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-100 text-[10px] font-bold text-emerald-800">
                                  {(user.first_name || user.username || 'U').charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="max-w-[120px] truncate text-[10px] font-semibold leading-tight text-slate-800">
                                  {user.first_name || user.last_name
                                    ? `${user.first_name || ''} ${user.last_name || ''}`.trim()
                                    : user.username || '—'}
                                </p>
                                {user.username && (
                                  <p className="mt-0.5 max-w-[120px] truncate text-[9px] text-slate-400">
                                    @{user.username}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="whitespace-nowrap px-2.5 py-2 text-slate-800">
                            {user.email ? (
                              <a
                                href={`mailto:${user.email}`}
                                className="block max-w-[165px] truncate font-semibold transition-colors hover:text-emerald-700"
                                title={user.email}
                              >
                                {user.email}
                              </a>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          <td className="whitespace-nowrap px-2.5 py-2 text-slate-600">
                            {user.phone ? (
                              <span className="font-mono">{user.phone}</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          <td className="whitespace-nowrap px-2.5 py-2">
                            <span className={`rounded-full border px-2 py-1 text-[9px] font-bold uppercase tracking-wide ${roleColors[user.role] || 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                              {user.role}
                            </span>
                          </td>

                          <td className="whitespace-nowrap px-2.5 py-2">
                            {user.is_active ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-700">
                                <CheckCircle className="h-2.5 w-2.5 text-emerald-600" />
                                <span>Active</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-1 text-[9px] font-bold text-rose-700">
                                <XCircle className="h-2.5 w-2.5 text-rose-600" />
                                <span>Suspended</span>
                              </span>
                            )}
                          </td>

                          <td className="whitespace-nowrap px-2.5 py-2">
                            {(() => {
                              const hasPending = verificationRequests.some(
                                (r) => (r && (r.user === user.id || (user.email && r.user_email === user.email))) && r.status === 'pending'
                              );
                              if (hasPending) {
                                return (
                                  <button
                                    onClick={() => handleTabChange('verifications')}
                                    className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-1 text-[9px] font-bold text-amber-800 transition-colors hover:bg-amber-200 cursor-pointer"
                                    title="Click to review submitted documents"
                                  >
                                    <Clock className="h-2.5 w-2.5 text-amber-600 animate-pulse" />
                                    <span>Pending</span>
                                  </button>
                                );
                              }
                              if (user.is_verified) {
                                return (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-800">
                                    <UserCheck className="h-2.5 w-2.5 text-emerald-600" />
                                    <span>Verified</span>
                                  </span>
                                );
                              }
                              return <span className="text-[9px] italic text-slate-500">Unverified</span>;
                            })()}
                          </td>

                          {/* 8. LIVE DUTY STATUS (Exact Pill from image.png) */}
                          <td className="whitespace-nowrap px-2.5 py-2">
                            {op.duty_status === 'active' ? (
                              <button
                                onClick={() => handleToggleDutyStatus(user.id)}
                                className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-1 text-[9px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 cursor-pointer"
                                title="Click to change duty state"
                              >
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                                <span>On Duty</span>
                              </button>
                            ) : op.duty_status === 'on_break' ? (
                              <button
                                onClick={() => handleToggleDutyStatus(user.id)}
                                className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-1 text-[9px] font-semibold text-amber-700 transition-colors hover:bg-amber-100 cursor-pointer"
                                title="Click to change duty state"
                              >
                                <Clock className="h-2.5 w-2.5 text-amber-600" />
                                <span>On Break</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => handleToggleDutyStatus(user.id)}
                                className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-50 px-2 py-1 text-[9px] font-semibold text-slate-500 transition-colors hover:bg-slate-100 cursor-pointer"
                                title="Click to change duty state"
                              >
                                <span className="h-1.5 w-1.5 rounded-full bg-slate-400"></span>
                                <span>Offline</span>
                              </button>
                            )}
                          </td>

                          {/* 9. SHIFT WINDOW (Exact typography from image.png) */}
                          <td className="whitespace-nowrap px-2.5 py-2">
                            <span className="font-mono text-[9px] font-semibold text-slate-700">
                              {op.shift_hours}
                            </span>
                          </td>

                          {/* 10. OPEN TICKETS (Exact badge from image.png) */}
                          <td className="whitespace-nowrap px-2.5 py-2">
                            <span className="inline-flex items-center justify-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[9px] font-bold text-blue-800">
                              {op.assigned_tickets} cases
                            </span>
                          </td>

                          {/* 11. REGISTERED */}
                          <td className="whitespace-nowrap px-2.5 py-2 text-[9px] font-normal text-slate-600">
                            {user.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}
                          </td>

                          {/* 12. OPERATIONAL ACTIONS (Exact buttons from image.png: Reassign Shift + Edit + Suspend) */}
                          <td className="whitespace-nowrap px-2.5 py-2 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {/* Reassign Shift button (exact pill button from image.png) */}
                              <button
                                onClick={() => handleOpenReassignShift(user)}
                                className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
                                title="Reassign Shift & Queue"
                              >
                                <RotateCcw className="h-2.5 w-2.5" />
                                Reassign Shift
                              </button>

                              {/* Edit button with pencil icon (exact button from image.png) */}
                              <button
                                onClick={() => handleOpenEditModal(user)}
                                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[9px] font-bold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
                                title="Edit User Account"
                              >
                                <Edit2 className="h-2.5 w-2.5 text-slate-500" />
                                <span>Edit</span>
                              </button>

                              {/* Quick Active/Suspend Toggle */}
                              <button
                                onClick={() => handleToggleActive(user.id)}
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-bold transition-colors cursor-pointer ${
                                  user.is_active
                                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                                }`}
                                title={user.is_active ? 'Suspend Account' : 'Reactivate Account'}
                              >
                                {user.is_active && <XCircle className="h-2.5 w-2.5" />}
                                {user.is_active ? 'Suspend' : 'Reactivate'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  </table>
                </div>
                <div className="flex flex-col gap-3 border-t border-slate-100 px-3 py-2.5 text-[10px] font-medium text-slate-700 sm:flex-row sm:items-center sm:justify-between">
                <span>Showing {rangeStart} to {rangeEnd} of {filteredUsers.length} entries</span>
                <div className="flex items-center justify-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((page) => Math.max(1, Math.min(page, pageCount) - 1))}
                    disabled={activePage === 1}
                    aria-label="Previous page"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:border-emerald-300 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5 rotate-180" />
                  </button>
                  {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      aria-current={activePage === page ? 'page' : undefined}
                      className={`flex h-7 min-w-7 items-center justify-center rounded-full px-2 font-semibold transition cursor-pointer ${
                        activePage === page
                          ? 'bg-emerald-700 text-white shadow-sm'
                          : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-700'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCurrentPage((page) => Math.min(pageCount, Math.min(page, pageCount) + 1))}
                    disabled={activePage === pageCount}
                    aria-label="Next page"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:border-emerald-300 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
                <label className="flex items-center justify-center gap-2 sm:justify-end">
                  <span>Show:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] text-slate-700"
                    aria-label="Rows per page"
                  >
                    <option value={6}>6</option>
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                  </select>
                </label>
                </div>
              </div>
            )}
          </div>

          {/* Provision User Modal */}
          {showAddModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm animate-in fade-in">
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="provision-user-title"
                className="my-auto w-full max-w-5xl overflow-hidden rounded-[30px] border-2 border-white bg-white shadow-2xl shadow-slate-950/30"
              >
                <div className="relative flex min-h-40 items-center justify-between gap-5 overflow-hidden bg-[radial-gradient(ellipse_at_75%_5%,rgba(16,185,129,0.42),transparent_38%),linear-gradient(115deg,#003d2e_0%,#005c3d_55%,#047857_100%)] px-6 py-6 sm:px-9">
                  <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full opacity-70" viewBox="0 0 1000 180" preserveAspectRatio="none">
                    <path d="M470 175 C610 130 690 28 790 -12 L1000 -12 L1000 180 Z" fill="#10b981" fillOpacity=".14" />
                    <g fill="#34d399" fillOpacity=".3">
                      <rect x="690" y="106" width="9" height="42" rx="2" /><rect x="707" y="84" width="9" height="64" rx="2" />
                      <rect x="724" y="98" width="9" height="50" rx="2" /><rect x="741" y="62" width="9" height="86" rx="2" />
                      <rect x="758" y="78" width="9" height="70" rx="2" /><rect x="775" y="45" width="9" height="103" rx="2" />
                      <rect x="792" y="69" width="9" height="79" rx="2" /><rect x="809" y="34" width="9" height="114" rx="2" />
                      <rect x="826" y="55" width="9" height="93" rx="2" /><rect x="843" y="20" width="9" height="128" rx="2" />
                    </g>
                    <path d="M580 180 C720 160 800 125 1000 83" fill="none" stroke="#d4b65d" strokeWidth="8" />
                  </svg>
                  <div className="relative z-10 flex min-w-0 items-center gap-5 sm:gap-6">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-[5px] border-white/60 bg-emerald-50 text-emerald-800 shadow-[0_0_0_4px_rgba(16,185,129,0.3)] sm:h-24 sm:w-24">
                      <UserCheck className="h-8 w-8 sm:h-11 sm:w-11" strokeWidth={2.5} />
                    </div>
                    <div className="min-w-0 text-white">
                      <div className="mb-2 inline-flex items-center rounded-full bg-emerald-500 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide text-white shadow-sm">
                        New account
                      </div>
                      <h3 id="provision-user-title" className="text-xl font-bold tracking-tight sm:text-[28px]">
                        Provision a platform account
                      </h3>
                      <p className="mt-1 text-sm leading-5 text-emerald-50 sm:text-lg">
                        Add a profile and assign the appropriate system role.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    aria-label="Close account provisioning"
                    className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-800 shadow-lg transition hover:bg-emerald-50 focus:outline-none focus:ring-4 focus:ring-white/40 cursor-pointer sm:h-11 sm:w-11"
                  >
                    <X className="h-5 w-5 sm:h-6 sm:w-6" />
                  </button>
                </div>

                <form onSubmit={handleCreateUser}>
                  <div className="grid grid-cols-1 gap-x-7 gap-y-5 bg-[linear-gradient(180deg,#fff_0%,#f8fafc_100%)] px-6 py-6 sm:grid-cols-2 sm:px-11 sm:py-7">
                    <div>
                      <label htmlFor="provision-first-name" className="mb-2 flex items-center gap-2.5 text-base font-semibold tracking-tight text-slate-800">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><UserCheck className="h-5 w-5" /></span>
                        <span>First name <span className="text-rose-700">*</span></span>
                      </label>
                      <input
                        id="provision-first-name"
                        type="text"
                        required
                        value={newUser.first_name}
                        onChange={(e) => setNewUser({ ...newUser, first_name: e.target.value })}
                        autoComplete="given-name"
                        placeholder="Enter first name"
                        className="h-[52px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 shadow-[0_2px_5px_rgba(15,23,42,0.10)] outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
                      />
                    </div>
                    <div>
                      <label htmlFor="provision-last-name" className="mb-2 flex items-center gap-2.5 text-base font-semibold tracking-tight text-slate-800">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><UserCheck className="h-5 w-5" /></span>
                        <span>Last name <span className="text-rose-700">*</span></span>
                      </label>
                      <input
                        id="provision-last-name"
                        type="text"
                        required
                        value={newUser.last_name}
                        onChange={(e) => setNewUser({ ...newUser, last_name: e.target.value })}
                        autoComplete="family-name"
                        placeholder="Enter last name"
                        className="h-[52px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 shadow-[0_2px_5px_rgba(15,23,42,0.10)] outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="provision-email" className="mb-2 flex items-center gap-2.5 text-base font-semibold tracking-tight text-slate-800">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><Mail className="h-5 w-5" /></span>
                        <span>Email address <span className="text-rose-700">*</span></span>
                      </label>
                      <input
                        id="provision-email"
                        type="email"
                        required
                        value={newUser.email}
                        onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                        autoComplete="email"
                        placeholder="Enter email address"
                        className="h-[52px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 shadow-[0_2px_5px_rgba(15,23,42,0.10)] outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
                      />
                    </div>

                    <div>
                      <label htmlFor="provision-phone" className="mb-2 flex items-center gap-2.5 text-base font-semibold tracking-tight text-slate-800">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><Phone className="h-5 w-5" /></span>
                        <span>Phone number <span className="font-normal text-slate-500">(optional)</span></span>
                      </label>
                      <input
                        id="provision-phone"
                        type="tel"
                        placeholder="+1 (555) 000-0000"
                        value={newUser.phone}
                        onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                        autoComplete="tel"
                        className="h-[52px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 shadow-[0_2px_5px_rgba(15,23,42,0.10)] outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
                      />
                    </div>

                    <div>
                      <label htmlFor="provision-username" className="mb-2 flex items-center gap-2.5 text-base font-semibold tracking-tight text-slate-800">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><UserCheck className="h-5 w-5" /></span>
                        <span>Username <span className="text-rose-700">*</span></span>
                      </label>
                      <input
                        id="provision-username"
                        type="text"
                        required
                        value={newUser.username}
                        onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                        autoComplete="username"
                        placeholder="Enter username"
                        className="h-[52px] w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 shadow-[0_2px_5px_rgba(15,23,42,0.10)] outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
                      />
                    </div>

                    <div>
                      <label htmlFor="provision-role" className="mb-2 flex items-center gap-2.5 text-base font-semibold tracking-tight text-slate-800">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><ShieldCheck className="h-5 w-5" /></span>
                        <span>System role</span>
                      </label>
                      <div className="relative">
                        <GraduationCap aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-6 w-6 -translate-y-1/2 text-slate-800" />
                        <select
                          id="provision-role"
                          value={newUser.role}
                          onChange={(e) => setNewUser({ ...newUser, role: e.target.value as RoleType })}
                          className="h-[52px] w-full appearance-none rounded-xl border border-slate-300 bg-white py-2.5 pl-14 pr-11 text-base font-medium text-slate-800 shadow-[0_2px_5px_rgba(15,23,42,0.10)] outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
                        >
                          <option value="student">Student</option>
                          <option value="instructor">Instructor</option>
                          <option value="staff">Staff member</option>
                          <option value="admin">Super administrator</option>
                        </select>
                        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-800"><ChevronRight className="h-5 w-5 rotate-90" /></span>
                      </div>
                    </div>
                  </div>

                  <div className="relative flex flex-col-reverse gap-3 overflow-hidden border-t border-slate-200 bg-white px-6 py-4 sm:flex-row sm:justify-end sm:px-9 sm:py-5">
                    <svg aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 h-20 w-72 max-w-[55%]" viewBox="0 0 300 80" preserveAspectRatio="none">
                      <path d="M0 12 C90 48 170 63 300 80 H0 Z" fill="#d1fae5" />
                      <path d="M0 42 C90 67 170 76 255 80 H0 Z" fill="#a7f3d0" fillOpacity=".7" />
                    </svg>
                    <button
                      type="button"
                      onClick={() => setShowAddModal(false)}
                      className="relative z-10 inline-flex min-h-[60px] items-center justify-center gap-3 rounded-full border-2 border-emerald-500 bg-white px-8 text-base font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-50 focus:outline-none focus:ring-4 focus:ring-emerald-500/15 cursor-pointer"
                    >
                      <X className="h-5 w-5" />
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="relative z-10 inline-flex min-h-[60px] items-center justify-center gap-3 rounded-full bg-gradient-to-r from-emerald-600 to-emerald-800 px-8 text-base font-semibold text-white shadow-[0_8px_18px_rgba(5,150,105,0.25)] transition hover:from-emerald-700 hover:to-emerald-900 focus:outline-none focus:ring-4 focus:ring-emerald-600/25 cursor-pointer"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-emerald-700"><CheckCircle className="h-6 w-6 fill-emerald-700 text-white" /></span>
                      Confirm and provision
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Reassign Shift Modal */}
          {reassigningUser && (
            <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
              <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-emerald-100">
                <div className="flex items-center justify-between pb-3 border-b border-emerald-100">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold mb-1 border border-emerald-200/80">
                      <Clock className="w-3 h-3 text-emerald-600" />
                      <span>Operational Shift Reassignment</span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">Reassign Shift Schedule</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Adjust operational department & hours for {reassigningUser.first_name || reassigningUser.username}.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReassigningUser(null)}
                    className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveReassignShift} className="space-y-4 pt-4">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase">Operational Department</label>
                    <select
                      value={reassignDept}
                      onChange={(e) => setReassignDept(e.target.value)}
                      className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-semibold text-slate-700"
                    >
                      <option value="Student Support">Student Support</option>
                      <option value="Curriculum QA">Curriculum QA</option>
                      <option value="Billing & Accounts">Billing & Accounts</option>
                      <option value="Community Moderation">Community Moderation</option>
                      <option value="Platform Ops">Platform Ops</option>
                      <option value="General Operations">General Operations</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase">Shift Schedule Window</label>
                    <select
                      value={reassignShift}
                      onChange={(e) => setReassignShift(e.target.value)}
                      className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-semibold text-slate-700"
                    >
                      <option value="09:00 - 17:00 UTC">Morning Window (09:00 - 17:00 UTC)</option>
                      <option value="14:00 - 22:00 UTC">Evening Window (14:00 - 22:00 UTC)</option>
                      <option value="22:00 - 06:00 UTC">Night Window (22:00 - 06:00 UTC)</option>
                      <option value="Flexible / On-Demand">Flexible / On-Demand</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setReassigningUser(null)}
                      className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-600/20 cursor-pointer transition-all hover:scale-[1.02]"
                    >
                      Save Shift Assignment
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Global Edit User Account Modal with Emerald Palette */}
      {editingUser && editForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-emerald-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-emerald-100">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold mb-1.5 border border-emerald-200/80">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Modify Account Credentials</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Edit User #{editForm.id}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update personal identity, system permissions, and verification status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setEditForm(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditUser} className="space-y-4 pt-4">
              {/* Name row */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">First Name</label>
                  <input
                    type="text"
                    required
                    value={editForm.first_name}
                    onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Last Name</label>
                  <input
                    type="text"
                    value={editForm.last_name}
                    onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Email & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Email Address</label>
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Phone Number</label>
                  <input
                    type="text"
                    placeholder="+1 (555) 000-0000"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Username & Role */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Username</label>
                  <input
                    type="text"
                    required
                    value={editForm.username}
                    onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Assigned Role</label>
                  <select
                    value={editForm.role}
                    onChange={(e) => setEditForm({ ...editForm, role: e.target.value as RoleType })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-semibold text-slate-700"
                  >
                    <option value="student">Student</option>
                    <option value="instructor">Instructor</option>
                    <option value="staff">Staff Member</option>
                    <option value="admin">Super Administrator</option>
                  </select>
                </div>
              </div>

              {/* Operational Shift & Department */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-teal-50/50 rounded-2xl border border-teal-200/70">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase block mb-1">Operational Dept</label>
                  <select
                    value={editForm.department || 'Student Support'}
                    onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-semibold text-slate-700"
                  >
                    <option value="Student Support">Student Support</option>
                    <option value="Curriculum QA">Curriculum QA</option>
                    <option value="Billing & Accounts">Billing & Accounts</option>
                    <option value="Community Moderation">Community Moderation</option>
                    <option value="Platform Ops">Platform Ops</option>
                    <option value="General Operations">General Operations</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase block mb-1">Shift Hours</label>
                  <input
                    type="text"
                    value={editForm.shift_hours || '09:00 - 17:00 UTC'}
                    onChange={(e) => setEditForm({ ...editForm, shift_hours: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-semibold text-slate-700"
                  />
                </div>
              </div>

              {/* Account Status & Verification */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-emerald-50/50 rounded-2xl border border-emerald-200/70">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase block mb-1">Account Status</label>
                  <select
                    value={editForm.is_active ? 'active' : 'suspended'}
                    onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === 'active' })}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-semibold text-slate-700"
                  >
                    <option value="active">Active (Access Allowed)</option>
                    <option value="suspended">Suspended (Access Revoked)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase block mb-1">Verification Status</label>
                  <select
                    value={editForm.is_verified ? 'verified' : 'unverified'}
                    onChange={(e) => setEditForm({ ...editForm, is_verified: e.target.value === 'verified' })}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-semibold text-slate-700"
                  >
                    <option value="verified">Verified Scholar</option>
                    <option value="unverified">Unverified</option>
                  </select>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setEditingUser(null);
                    setEditForm(null);
                  }}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editLoading}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl shadow-md shadow-emerald-600/20 cursor-pointer flex items-center gap-1.5 transition-all hover:scale-[1.02]"
                >
                  {editLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
