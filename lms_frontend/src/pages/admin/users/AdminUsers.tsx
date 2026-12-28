import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Users, 
  Search, 
  CheckCircle, 
  XCircle, 
  Plus, 
  UserCheck, 
  Mail, 
  Edit2, 
  ShieldCheck, 
  Clock, 
  X, 
  Loader2, 
  Phone, 
  RotateCcw, 
  GraduationCap, 
  ChevronRight,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import { api } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { User, RoleType, StudentVerification, UsersPageStats } from '../../../types';

export const AdminUsers: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [pendingVerificationsCount, setPendingVerificationsCount] = useState<number>(0);
  const [verificationRequestsLoading, setVerificationRequestsLoading] = useState(true);
  const [verificationRequestsError, setVerificationRequestsError] = useState(false);
  const [verificationReloadKey, setVerificationReloadKey] = useState(0);
  const [verificationRequests, setVerificationRequests] = useState<StudentVerification[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [statsAvailable, setStatsAvailable] = useState(false);

  // Users Directory Filters & Backend Pagination
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [filteredTotalCount, setFilteredTotalCount] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [directoryStats, setDirectoryStats] = useState<UsersPageStats>({
    total_count: 0,
    active_count: 0,
    verified_count: 0,
  });
  const [showAddModal, setShowAddModal] = useState(false);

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
  } | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // New User Form (General Directory)
  const [newUser, setNewUser] = useState({
    first_name: '',
    last_name: '',
    email: '',
    username: '',
    phone: '',
    password: '',
    role: 'student' as RoleType,
    is_active: true
  });
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [createUserError, setCreateUserError] = useState('');
  const [toast, setToast] = useState<{
    type: 'success' | 'warning' | 'error';
    title: string;
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const activeUserDialogRef = useRef<HTMLDivElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const closeDialogRef = useRef<() => void>(() => undefined);
  const userDialogOpen = showAddModal || Boolean(editingUser) || Boolean(deletingUser);

  closeDialogRef.current = () => {
    if (showAddModal && !createLoading) {
      setShowAddModal(false);
    } else if (editingUser && !editLoading) {
      setEditingUser(null);
      setEditForm(null);
    } else if (deletingUser && !deleteLoading) {
      setDeletingUser(null);
    }
  };

  useEffect(() => {
    if (!userDialogOpen) return;

    const dialog = activeUserDialogRef.current;
    returnFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const getFocusableElements = () => dialog?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ) ?? [];
    const focusable = getFocusableElements();
    (focusable[0] || dialog)?.focus();

    const handleDialogKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDialogRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;

      const elements = getFocusableElements();
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
      } else if (!dialog.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleDialogKeyDown);
    return () => {
      document.removeEventListener('keydown', handleDialogKeyDown);
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
      returnFocusRef.current = null;
    };
  }, [userDialogOpen]);

  const showToast = (type: 'success' | 'warning' | 'error', title: string, message: string) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ type, title, message });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 6000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleTabChange = (tab: 'users' | 'verifications') => {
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
      is_verified: Boolean(user.is_verified)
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

      if (!updated) {
        showToast('error', 'Update Failed', 'Unable to save these changes. Please try again.');
        return;
      }

      setUsers(prev => (prev || []).map(u => (u && u.id === editForm.id ? updated : u)).filter(Boolean));
      setEditingUser(null);
      setEditForm(null);
      setReloadKey((k) => k + 1);
      showToast('success', 'User Updated', `Account details updated for ${updated.email}.`);
    } catch (err) {
      console.error('Error updating user:', err);
      setEditingUser(null);
      setEditForm(null);
      showToast('error', 'Update Failed', 'Unable to update user account details.');
    } finally {
      setEditLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    setVerificationRequestsLoading(true);
    setVerificationRequestsError(false);
    api.getAdminVerificationRequests()
      .then((vReqs) => {
        if (!active) return;
        const safeReqs = vReqs || [];
        setVerificationRequests(safeReqs);
        setPendingVerificationsCount(safeReqs.filter(r => r && r.status === 'pending').length);
      })
      .catch(() => {
        if (!active) return;
        setVerificationRequests([]);
        setVerificationRequestsError(true);
      })
      .finally(() => {
        if (active) setVerificationRequestsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [verificationReloadKey]);

  useEffect(() => {
    let active = true;
    const loadUsers = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const data = await api.getUsersPaginated({
          page: currentPage,
          page_size: pageSize,
          search: debouncedSearch,
          role: roleFilter,
          status: statusFilter,
          include_stats: true,
        });
        if (!active) return;
        const nextPageCount = Math.max(1, Math.ceil(data.count / pageSize));
        if (currentPage > nextPageCount && data.count > 0) {
          setCurrentPage(nextPageCount);
          return;
        }
        setUsers((data.results || []).filter(Boolean));
        setFilteredTotalCount(data.count);
        if (data.stats) {
          setDirectoryStats(data.stats);
          setStatsAvailable(true);
        } else {
          setStatsAvailable(false);
        }
      } catch {
        if (!active) return;
        setUsers([]);
        setFilteredTotalCount(0);
        setLoadError(true);
        setStatsAvailable(false);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadUsers();
    return () => {
      active = false;
    };
  }, [currentPage, pageSize, debouncedSearch, roleFilter, statusFilter, reloadKey]);

  const handleToggleActive = async (userId: number) => {
    try {
      const updated = await api.toggleUserActive(userId);
      if (updated && updated.id) {
        setUsers(prev => (prev || []).map(u => (u && u.id === userId ? updated : u)).filter(Boolean));
        setReloadKey((k) => k + 1);
        showToast(
          'success',
          updated.is_active ? 'Account Activated' : 'Account Suspended',
          `${updated.email} is now ${updated.is_active ? 'active' : 'suspended'}.`
        );
      } else {
        showToast('error', 'Status Not Changed', 'Unable to update this account. Please try again.');
      }
    } catch {
      showToast('error', 'Status Not Changed', 'Unable to update this account. Please try again.');
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deletingUser || deleteLoading) return;
    setDeleteLoading(true);
    try {
      const res = await api.deleteUser(deletingUser.id);
      if (res.ok) {
        const deletedEmail = deletingUser.email;
        const deletedId = deletingUser.id;
        setUsers((prev) => (prev || []).filter((u) => u && u.id !== deletedId));
        setVerificationRequests((prev) => (prev || []).filter((r) => r && r.user !== deletedId));
        setDeletingUser(null);
        setReloadKey((k) => k + 1);
        showToast('success', 'User Deleted', `Permanently removed ${deletedEmail} from the database.`);
      } else {
        showToast('error', 'Delete Failed', res.error || 'Unable to delete user account.');
      }
    } catch {
      showToast('error', 'Delete Failed', 'Server error while deleting user account.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleGeneratePassword = () => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    const symbols = '!@#$%^&*';
    const all = upper + lower + digits + symbols;
    const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
    const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
    while (chars.length < 12) chars.push(pick(all));
    for (let i = chars.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    setNewUser((prev) => ({ ...prev, password: chars.join('') }));
    setShowNewPassword(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createLoading) return;
    setCreateUserError('');
    if (!newUser.email || !newUser.username) return;
    if (!newUser.password || newUser.password.length < 8) {
      setCreateUserError('Password is required and must be at least 8 characters long.');
      return;
    }

    setCreateLoading(true);
    try {
      const created = await api.createUser({
        email: newUser.email,
        username: newUser.username,
        first_name: newUser.first_name,
        last_name: newUser.last_name,
        phone: newUser.phone,
        password: newUser.password,
        role: newUser.role,
      });

      if (created) {
        setUsers((prev) => [created, ...(prev || []).filter(Boolean)]);
        setShowAddModal(false);
        setShowNewPassword(false);
        setCurrentPage(1);
        setReloadKey((k) => k + 1);
        const fullName = `${created.first_name || ''} ${created.last_name || ''}`.trim() || created.username || created.email;
        if (created.email_sent === false) {
          showToast(
            'warning',
            'User Created Successfully',
            `Account created for ${fullName} (${created.email}), but the welcome email could not be delivered.`
          );
        } else {
          showToast(
            'success',
            'User Created Successfully',
            `Account created for ${fullName} (${created.email}). Login credentials sent via email.`
          );
        }
        setNewUser({
          first_name: '',
          last_name: '',
          email: '',
          username: '',
          phone: '',
          password: '',
          role: 'student',
          is_active: true
        });
      } else {
        setCreateUserError('Unable to create user. Check that email and username are unique.');
      }
    } catch {
      setCreateUserError('Failed to create user. Please verify the entered details.');
    } finally {
      setCreateLoading(false);
    }
  };

  const pageCount = Math.max(1, Math.ceil(filteredTotalCount / pageSize));
  const activePage = Math.min(currentPage, pageCount);
  const rangeStart = filteredTotalCount === 0 ? 0 : (activePage - 1) * pageSize + 1;
  const rangeEnd = Math.min((activePage - 1) * pageSize + users.length, filteredTotalCount);

  // Green & Earth tones role badge colors (strictly without blue or indigo)
  const roleColors: Record<RoleType, string> = {
    student: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    instructor: 'bg-teal-50 text-teal-800 border-teal-200',
    admin: 'bg-emerald-950 text-emerald-100 border-emerald-800 shadow-2xs',
    staff: 'bg-amber-50 text-amber-800 border-amber-200',
  };

  // KPI calculations from backend directory stats
  const totalCount = directoryStats.total_count;
  const activeCount = directoryStats.active_count;
  const verifiedCount = directoryStats.verified_count;
  const formatDirectoryMetric = (value: number) => {
    if (loading) return '…';
    if (!statsAvailable) return '—';
    return value.toLocaleString();
  };

  const renderVerificationStatus = (user: User) => {
    if (verificationRequestsLoading) {
      return <span className="text-[10px] text-slate-500">Checking…</span>;
    }
    if (verificationRequestsError) {
      return (
        <button
          type="button"
          onClick={() => handleTabChange('verifications')}
          className="inline-flex min-h-8 items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-600 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          title="Open KYC requests to check verification status"
        >
          Status unavailable
        </button>
      );
    }
    const hasPending = verificationRequests.some(
      (request) => request && (request.user === user.id || (user.email && request.user_email === user.email)) && request.status === 'pending'
    );
    if (hasPending) {
      return (
        <button
          type="button"
          onClick={() => handleTabChange('verifications')}
          className="inline-flex min-h-8 items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
          title="Review submitted documents"
        >
          <Clock aria-hidden="true" className="h-2.5 w-2.5 text-amber-600" />
          Pending
        </button>
      );
    }
    if (user.is_verified) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">
          <UserCheck aria-hidden="true" className="h-2.5 w-2.5 text-emerald-600" />
          Verified
        </span>
      );
    }
    return <span className="text-[10px] text-slate-500">Unverified</span>;
  };

  return (
    <div className="space-y-6 pb-8 font-sans text-slate-800">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-teal-700">People and access</p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-[28px]">Users</h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-600">
            Manage account details, roles, access status, and identity verification.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateUserError('');
            setShowAddModal(true);
          }}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:self-auto"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          <span>Add user</span>
        </button>
      </header>

      {/* Floating Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-5 top-5 z-[60] flex max-w-md items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-2xl backdrop-blur-md transition-all animate-in fade-in slide-in-from-top-2 ${
            toast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50/95 text-emerald-950 shadow-emerald-900/15'
              : toast.type === 'warning'
              ? 'border-amber-200 bg-amber-50/95 text-amber-950 shadow-amber-900/15'
              : 'border-rose-200 bg-rose-50/95 text-rose-950 shadow-rose-900/15'
          }`}
        >
          <div
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
              toast.type === 'success'
                ? 'bg-emerald-600 text-white'
                : toast.type === 'warning'
                ? 'bg-amber-500 text-white'
                : 'bg-rose-600 text-white'
            }`}
          >
            {toast.type === 'error' ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold">{toast.title}</p>
            <p className="mt-0.5 text-[11px] font-medium opacity-85">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-black/5 hover:text-slate-800 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Directory summary */}
      <div aria-busy={loading} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex min-h-28 items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><Users aria-hidden="true" className="h-5 w-5" /></span>
          <div><p className="text-sm font-medium text-slate-600">Total users</p><p className="mt-1 text-2xl font-bold tracking-tight text-slate-950">{formatDirectoryMetric(totalCount)}</p><p className="mt-1 text-xs text-slate-500">{statsAvailable ? 'All account roles' : loading ? 'Loading directory metrics' : 'Metrics unavailable'}</p></div>
        </div>
        <div className="flex min-h-28 items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><UserCheck aria-hidden="true" className="h-5 w-5" /></span>
          <div><p className="text-sm font-medium text-slate-600">Active accounts</p><p className="mt-1 text-2xl font-bold tracking-tight text-slate-950">{formatDirectoryMetric(activeCount)}</p><p className="mt-1 text-xs text-slate-500">{statsAvailable ? 'Access currently enabled' : loading ? 'Updating account stats' : 'Metrics unavailable'}</p></div>
        </div>
        <div className="flex min-h-28 items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><ShieldCheck aria-hidden="true" className="h-5 w-5" /></span>
          <div><p className="text-sm font-medium text-slate-600">Verified accounts</p><p className="mt-1 text-2xl font-bold tracking-tight text-slate-950">{formatDirectoryMetric(verifiedCount)}</p><p className="mt-1 text-xs text-slate-500">{statsAvailable ? 'Identity verified' : loading ? 'Updating account stats' : 'Metrics unavailable'}</p></div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (verificationRequestsError) setVerificationReloadKey((key) => key + 1);
            else handleTabChange('verifications');
          }}
          className="group flex min-h-28 items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-amber-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><ShieldCheck aria-hidden="true" className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-600">Pending verification</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
              {verificationRequestsLoading ? '…' : verificationRequestsError ? '—' : pendingVerificationsCount}
            </p>
            <p className="mt-1 text-xs font-medium text-amber-800">
              {verificationRequestsError ? 'Try again to load' : verificationRequestsLoading ? 'Loading requests' : pendingVerificationsCount > 0 ? 'Review requests' : 'No pending requests'}
            </p>
          </div>
          <ChevronRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-amber-700" />
        </button>
      </div>

      {/* User directory */}
      <div className="space-y-3">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-950">User directory</h2>
              <p className="mt-1 text-sm text-slate-500">Search accounts or narrow the list by role and status.</p>
            </div>
            <p className="text-sm font-medium text-slate-500" aria-live="polite">
              {loading ? 'Updating results…' : `${filteredTotalCount.toLocaleString()} ${filteredTotalCount === 1 ? 'user' : 'users'}`}
            </p>
          </div>

          {/* Filter and Search Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:p-4">
            <div className="relative min-w-0 flex-1">
              <input
                type="search"
                aria-label="Search users"
                placeholder="Search name, email, username, or phone"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
              <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/15">
                <span>Role</span>
                <select
                  aria-label="Filter by role"
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="max-w-36 bg-transparent text-sm font-semibold text-slate-800 outline-none cursor-pointer"
                >
                  <option value="all">All Roles</option>
                  <option value="student">Students</option>
                  <option value="instructor">Instructors</option>
                  <option value="staff">Staff</option>
                  <option value="admin">Administrators</option>
                </select>
              </label>

              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600 focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/15">
                <span>Status</span>
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="max-w-36 bg-transparent text-sm font-semibold text-slate-800 outline-none cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active Only</option>
                  <option value="inactive">Suspended</option>
                </select>
              </label>

              {(search || roleFilter !== 'all' || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setRoleFilter('all');
                    setStatusFilter('all');
                    setCurrentPage(1);
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 cursor-pointer"
                  title="Reset Filters"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* 5. Users Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {loading ? (
              <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500" role="status">
                <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
                <span>Loading user directory...</span>
              </div>
            ) : users.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                {loadError ? (
                  <>
                    <AlertTriangle aria-hidden="true" className="mx-auto mb-3 h-9 w-9 text-rose-500" />
                    <p className="text-sm font-semibold text-slate-800">Couldn’t load users</p>
                    <p className="mt-1 text-xs">Check your connection and try again.</p>
                    <button
                      type="button"
                      onClick={() => setReloadKey((key) => key + 1)}
                      className="mt-4 inline-flex min-h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                    >
                      Retry
                    </button>
                  </>
                ) : (
                  <>
                    <Users aria-hidden="true" className="mx-auto mb-3 h-9 w-9 text-slate-300" />
                    <p className="text-sm font-semibold text-slate-700">No users found</p>
                    <p className="mt-1 text-xs">Try another search or clear the role and status filters.</p>
                  </>
                )}
              </div>
            ) : (
              <div>
                <div className="space-y-3 p-3 xl:hidden">
                  {users.map((user) => {
                    if (!user) return null;
                    const displayName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username || 'Unnamed user';
                    return (
                      <article key={user.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div className="flex min-w-0 items-start gap-3">
                          {user.profile_image ? (
                            <img src={user.profile_image} alt="" className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover" />
                          ) : (
                            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 text-sm font-bold text-teal-800">
                              {(user.first_name || user.username || 'U').charAt(0).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-sm font-semibold text-slate-900">{displayName}</h3>
                            <a href={`mailto:${user.email}`} className="mt-0.5 block truncate text-xs text-slate-600 hover:text-teal-800">{user.email || 'No email address'}</a>
                            <p className="mt-1 text-[11px] text-slate-500">User ID <span className="font-mono">#{user.id}</span>{user.username ? ` · @${user.username}` : ''}</p>
                          </div>
                        </div>

                        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-100 pt-3 text-xs">
                          <div>
                            <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Role</dt>
                            <dd className="mt-1"><span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${roleColors[user.role] || 'border-slate-200 bg-slate-50 text-slate-700'}`}>{user.role}</span></dd>
                          </div>
                          <div>
                            <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Account status</dt>
                            <dd className={`mt-1 inline-flex items-center gap-1 font-semibold ${user.is_active ? 'text-emerald-700' : 'text-rose-700'}`}>
                              {user.is_active ? <CheckCircle aria-hidden="true" className="h-3.5 w-3.5" /> : <XCircle aria-hidden="true" className="h-3.5 w-3.5" />}
                              {user.is_active ? 'Active' : 'Suspended'}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Verification</dt>
                            <dd className="mt-1">{renderVerificationStatus(user)}</dd>
                          </div>
                          <div>
                            <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Phone</dt>
                            <dd className="mt-1 break-all text-slate-700">{user.phone || '—'}</dd>
                          </div>
                          <div className="col-span-2">
                            <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Registered</dt>
                            <dd className="mt-1 text-slate-700">{user.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}</dd>
                          </div>
                        </dl>

                        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                          <button type="button" onClick={() => handleOpenEditModal(user)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
                            <Edit2 aria-hidden="true" className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button type="button" onClick={() => handleToggleActive(user.id)} className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${user.is_active ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100' : 'border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800'}`}>
                            {user.is_active ? 'Suspend' : 'Reactivate'}
                          </button>
                          {currentUser?.id !== user.id && (
                            <button type="button" onClick={() => setDeletingUser(user)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600">
                              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" /> Delete
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                <div className="hidden overflow-x-auto xl:block">
                  <table className="w-full min-w-[980px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-600">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3">User ID</th>
                      <th className="whitespace-nowrap px-4 py-3">Name</th>
                      <th className="whitespace-nowrap px-4 py-3">Email</th>
                      <th className="whitespace-nowrap px-4 py-3">Phone</th>
                      <th className="whitespace-nowrap px-4 py-3">Role</th>
                      <th className="whitespace-nowrap px-4 py-3">Status</th>
                      <th className="whitespace-nowrap px-4 py-3">Verification</th>
                      <th className="whitespace-nowrap px-4 py-3">Registered</th>
                      <th className="whitespace-nowrap px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {users.map((user) => {
                      if (!user) return null;

                      return (
                        <tr key={user.id} className="transition-colors hover:bg-slate-50">
                          <td className="whitespace-nowrap px-4 py-3">
                            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] font-semibold text-slate-700">
                              {user.id}
                            </span>
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex min-w-[125px] items-center gap-2">
                              {user.profile_image ? (
                                <img
                                  src={user.profile_image}
                                  alt=""
                                  className="h-7 w-7 shrink-0 rounded-full border border-emerald-200 object-cover"
                                />
                              ) : (
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-teal-100 bg-teal-50 text-xs font-bold text-teal-800">
                                  {(user.first_name || user.username || 'U').charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="max-w-[140px] truncate text-xs font-semibold leading-tight text-slate-900">
                                  {user.first_name || user.last_name
                                    ? `${user.first_name || ''} ${user.last_name || ''}`.trim()
                                    : user.username || '—'}
                                </p>
                                {user.username && (
                                  <p className="mt-0.5 max-w-[140px] truncate text-[10px] text-slate-500">
                                    @{user.username}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="whitespace-nowrap px-4 py-3 text-slate-800">
                            {user.email ? (
                              <a
                                href={`mailto:${user.email}`}
                                className="block max-w-[190px] truncate text-xs font-medium transition-colors hover:text-teal-800"
                                title={user.email}
                              >
                                {user.email}
                              </a>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                            {user.phone ? (
                              <span className="font-mono">{user.phone}</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3">
                            <span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${roleColors[user.role] || 'bg-slate-50 text-slate-700 border-slate-200'}`}>
                              {user.role}
                            </span>
                          </td>

                          <td className="whitespace-nowrap px-4 py-3">
                            {user.is_active ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                                <CheckCircle className="h-2.5 w-2.5 text-emerald-600" />
                                <span>Active</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-semibold text-rose-700">
                                <XCircle className="h-2.5 w-2.5 text-rose-600" />
                                <span>Suspended</span>
                              </span>
                            )}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3">
                            {renderVerificationStatus(user)}
                          </td>

                          {/* REGISTERED */}
                          <td className="whitespace-nowrap px-4 py-3 text-[11px] font-normal text-slate-600">
                            {user.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}
                          </td>

                          {/* ACTIONS */}
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {/* Edit button */}
                              <button
                                onClick={() => handleOpenEditModal(user)}
                                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 cursor-pointer"
                                title="Edit User Account"
                              >
                                <Edit2 className="h-2.5 w-2.5 text-slate-500" />
                                <span>Edit</span>
                              </button>

                              {/* Quick Active/Suspend Toggle */}
                              <button
                                onClick={() => handleToggleActive(user.id)}
                                className={`inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 cursor-pointer ${
                                  user.is_active
                                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                                }`}
                                title={user.is_active ? 'Suspend Account' : 'Reactivate Account'}
                              >
                                {user.is_active && <XCircle className="h-2.5 w-2.5" />}
                                {user.is_active ? 'Suspend' : 'Reactivate'}
                              </button>

                              {/* Delete button */}
                              {currentUser?.id !== user.id && (
                                <button
                                  type="button"
                                  onClick={() => setDeletingUser(user)}
                                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 cursor-pointer"
                                  title="Delete User Permanently"
                                >
                                  <Trash2 className="h-2.5 w-2.5" />
                                  <span>Delete</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  </table>
                </div>
                <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 text-xs font-medium text-slate-600 sm:flex-row sm:items-center sm:justify-between">
                <span>Showing {rangeStart} to {rangeEnd} of {filteredTotalCount} entries</span>
                <div className="flex flex-wrap items-center justify-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage(Math.max(1, activePage - 1))}
                    disabled={activePage === 1}
                    aria-label="Previous page"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-teal-300 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5 rotate-180" />
                  </button>
                  {Array.from({ length: Math.min(5, pageCount) }, (_, index) => {
                    const startPage = pageCount > 5
                      ? Math.max(1, Math.min(activePage - 2, pageCount - 4))
                      : 1;
                    const page = startPage + index;
                    return (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setCurrentPage(page)}
                        aria-current={activePage === page ? 'page' : undefined}
                        className={`flex h-9 min-w-9 items-center justify-center rounded-lg px-2 font-semibold transition cursor-pointer ${
                          activePage === page
                            ? 'bg-teal-700 text-white shadow-sm'
                            : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:text-teal-800'
                        }`}
                      >
                        {page}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setCurrentPage(Math.min(pageCount, activePage + 1))}
                    disabled={activePage === pageCount}
                    aria-label="Next page"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-teal-300 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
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
                    className="min-h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
                    aria-label="Rows per page"
                  >
                    <option value={6}>6</option>
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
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
                ref={activeUserDialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="provision-user-title"
                tabIndex={-1}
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
                  {createUserError && (
                    <div role="alert" className="mx-6 mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 sm:mx-11">
                      {createUserError}
                    </div>
                  )}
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

                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <label htmlFor="provision-password" className="flex items-center gap-2.5 text-base font-semibold tracking-tight text-slate-800">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800"><Lock className="h-5 w-5" /></span>
                          <span>Password <span className="text-rose-700">*</span></span>
                        </label>
                        <button
                          type="button"
                          onClick={handleGeneratePassword}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
                        >
                          Generate
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          id="provision-password"
                          type={showNewPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={newUser.password}
                          onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                          autoComplete="new-password"
                          placeholder="Enter password (min 8 characters)"
                          className="h-[52px] w-full rounded-xl border border-slate-300 bg-white pl-4 pr-12 text-base text-slate-900 shadow-[0_2px_5px_rgba(15,23,42,0.10)] outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          {showNewPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">
                        This exact username and password will be emailed to the user upon creation.
                      </p>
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
                      disabled={createLoading}
                      className="relative z-10 inline-flex min-h-[60px] items-center justify-center gap-3 rounded-full bg-gradient-to-r from-emerald-600 to-emerald-800 px-8 text-base font-semibold text-white shadow-[0_8px_18px_rgba(5,150,105,0.25)] transition hover:from-emerald-700 hover:to-emerald-900 focus:outline-none focus:ring-4 focus:ring-emerald-600/25 disabled:opacity-60 cursor-pointer"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-emerald-700">
                        {createLoading ? (
                          <Loader2 className="h-5 w-5 animate-spin text-emerald-700" />
                        ) : (
                          <CheckCircle className="h-6 w-6 fill-emerald-700 text-white" />
                        )}
                      </span>
                      {createLoading ? 'Provisioning...' : 'Confirm and provision'}
                      {!createLoading && <ChevronRight className="h-5 w-5" />}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>

      {/* Global Edit User Account Modal with Emerald Palette */}
      {editingUser && editForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div ref={activeUserDialogRef} role="dialog" aria-modal="true" aria-labelledby="edit-user-title" tabIndex={-1} className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-emerald-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-emerald-100">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold mb-1.5 border border-emerald-200/80">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Modify Account Credentials</span>
                </div>
                <h3 id="edit-user-title" className="text-lg font-bold text-slate-900">
                  Edit User #{editForm.id}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update personal identity, system permissions, and verification status.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close edit user dialog"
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
                  <label htmlFor="edit-first-name" className="text-[11px] font-bold text-slate-700 uppercase">First Name</label>
                  <input
                    id="edit-first-name"
                    type="text"
                    required
                    value={editForm.first_name}
                    onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="edit-last-name" className="text-[11px] font-bold text-slate-700 uppercase">Last Name</label>
                  <input
                    id="edit-last-name"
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
                  <label htmlFor="edit-email" className="text-[11px] font-bold text-slate-700 uppercase">Email Address</label>
                  <input
                    id="edit-email"
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="edit-phone" className="text-[11px] font-bold text-slate-700 uppercase">Phone Number</label>
                  <input
                    id="edit-phone"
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
                  <label htmlFor="edit-username" className="text-[11px] font-bold text-slate-700 uppercase">Username</label>
                  <input
                    id="edit-username"
                    type="text"
                    required
                    value={editForm.username}
                    onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div>
                  <label htmlFor="edit-role" className="text-[11px] font-bold text-slate-700 uppercase">Assigned Role</label>
                  <select
                    id="edit-role"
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

              {/* Account Status & Verification */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-emerald-50/50 rounded-2xl border border-emerald-200/70">
                <div>
                  <label htmlFor="edit-account-status" className="text-[11px] font-bold text-slate-700 uppercase block mb-1">Account Status</label>
                  <select
                    id="edit-account-status"
                    value={editForm.is_active ? 'active' : 'suspended'}
                    onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === 'active' })}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-semibold text-slate-700"
                  >
                    <option value="active">Active (Access Allowed)</option>
                    <option value="suspended">Suspended (Access Revoked)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="edit-verification-status" className="text-[11px] font-bold text-slate-700 uppercase block mb-1">Verification Status</label>
                  <select
                    id="edit-verification-status"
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

      {/* Delete User Confirmation Modal */}
      {deletingUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div
            ref={activeUserDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-user-title"
            tabIndex={-1}
            className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-rose-100"
          >
            <div className="bg-gradient-to-r from-rose-700 to-rose-600 px-6 py-5 text-white flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 id="delete-user-title" className="text-base font-black">
                    Delete User Account
                  </h3>
                  <p className="text-[11px] text-rose-100 mt-0.5">
                    Permanent database removal
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setDeletingUser(null)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
                aria-label="Close delete confirmation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                <p className="font-bold text-slate-900">
                  {`${deletingUser.first_name || ''} ${deletingUser.last_name || ''}`.trim() || deletingUser.username}
                </p>
                <p className="text-slate-600">{deletingUser.email}</p>
                <p className="text-[11px] font-semibold text-slate-500 uppercase">
                  ID #{deletingUser.id} &bull; {deletingUser.role}
                </p>
              </div>

              <p className="text-xs leading-relaxed text-slate-600">
                Are you sure you want to permanently delete this user from the database? All associated profile, enrollment, and session records for this account will also be removed. This action cannot be undone.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={deleteLoading}
                  onClick={() => setDeletingUser(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleteLoading}
                  onClick={handleConfirmDeleteUser}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {deleteLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  <span>{deleteLoading ? 'Deleting...' : 'Delete Permanently'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
