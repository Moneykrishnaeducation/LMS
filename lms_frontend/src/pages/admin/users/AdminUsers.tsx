import React, { useEffect, useId, useRef, useState } from 'react';
import { 
  Users, 
  Search, 
  CheckCircle, 
  XCircle, 
  UserPlus,
  UserSearch,
  UserCheck, 
  Mail, 
  Edit2, 
  ShieldCheck, 
  X, 
  Loader2, 
  Phone, 
  RotateCcw, 
  GraduationCap, 
  ChevronRight,
  ChevronDown,
  ArrowRight,
  Hash,
  Calendar,
  BadgeCheck,
  SlidersHorizontal,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { User, RoleType, UsersPageStats } from '../../../types';
import { AdminToast } from '../../../components/admin';
import { AdminIdentityDocuments } from '../IdentityDocuments';

export const AdminUsers: React.FC = () => {
  const uid = useId().replace(/:/g, '');
  const { user: currentUser, isSuperuser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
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
  const [expandedUserId, setExpandedUserId] = useState<number | null>(null);
  const [identityUserId, setIdentityUserId] = useState<number | null>(null);

  useEffect(() => {
    if (searchParams.get('action') !== 'create') return;
    setShowAddModal(true);
    const next = new URLSearchParams(searchParams);
    next.delete('action');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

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
    created_by: number | null;
  } | null>(null);
  const [creatorOptions, setCreatorOptions] = useState<User[]>([]);
  const [editLoading, setEditLoading] = useState(false);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [statusConfirmUser, setStatusConfirmUser] = useState<User | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);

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
  const userDialogOpen = showAddModal || Boolean(editingUser) || Boolean(deletingUser) || Boolean(statusConfirmUser);

  closeDialogRef.current = () => {
    if (showAddModal && !createLoading) {
      setShowAddModal(false);
    } else if (editingUser && !editLoading) {
      setEditingUser(null);
      setEditForm(null);
    } else if (deletingUser && !deleteLoading) {
      setDeletingUser(null);
    } else if (statusConfirmUser && !statusLoading) {
      setStatusConfirmUser(null);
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

  const handleOpenEditModal = (user: User) => {
    if (!isSuperuser && user.is_superuser) {
      showToast('error', 'Protected account', 'Only a superuser can edit superuser accounts.');
      return;
    }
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
      created_by: user.created_by ?? null
    });
    if (creatorOptions.length === 0) {
      api.getUsers().then((all) => {
        setCreatorOptions(
          (all || []).filter(
            (u) => u && (u.role === 'admin' || u.role === 'staff' || u.is_superuser || u.is_staff)
          )
        );
      }).catch(() => {});
    }
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm) return;
    if (editForm.id === currentUser?.id && (editForm.role !== editingUser?.role || !editForm.is_active)) {
      showToast('error', 'Protected account', 'You cannot change your own role or suspend your own account here.');
      return;
    }
    setEditLoading(true);
    try {
      const updated = await api.updateUser(editForm.id, {
        first_name: editForm.first_name,
        last_name: editForm.last_name,
        email: editForm.email,
        username: editForm.username,
        phone: editForm.phone,
        ...(editForm.role !== editingUser?.role ? { role: editForm.role } : {}),
        is_active: editForm.is_active,
        is_verified: editForm.is_verified,
        ...(editForm.role !== 'admin' && !editingUser?.is_superuser ? { created_by: editForm.created_by } : {})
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

  const handleOpenStatusConfirm = (user: User) => {
    if (user.id === currentUser?.id || (!isSuperuser && user.is_superuser)) {
      showToast('error', 'Protected account', 'This account cannot be suspended from the directory.');
      return;
    }
    setStatusConfirmUser(user);
  };

  const handleConfirmToggleActive = async () => {
    if (!statusConfirmUser || statusLoading) return;
    if (statusConfirmUser.id === currentUser?.id || (!isSuperuser && statusConfirmUser.is_superuser)) {
      showToast('error', 'Protected account', 'This account cannot be suspended from the directory.');
      setStatusConfirmUser(null);
      return;
    }
    const target = statusConfirmUser;
    const nextActive = !Boolean(target.is_active);
    setStatusLoading(true);
    try {
      const updated = await api.updateUser(target.id, { is_active: nextActive });
      if (updated && updated.id) {
        setUsers(prev => (prev || []).map(u => (u && u.id === target.id ? updated : u)).filter(Boolean));
        setStatusConfirmUser(null);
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
    } finally {
      setStatusLoading(false);
    }
  };

  const handleOpenDeleteConfirm = (user: User) => {
    if (user.id === currentUser?.id || (!isSuperuser && user.is_superuser)) {
      showToast('error', 'Protected account', 'This account cannot be deleted from the directory.');
      return;
    }
    setDeletingUser(user);
  };

  const handleConfirmDeleteUser = async () => {
    if (!deletingUser || deleteLoading) return;
    if (deletingUser.id === currentUser?.id || (!isSuperuser && deletingUser.is_superuser)) {
      showToast('error', 'Protected account', 'This account cannot be deleted from the directory.');
      setDeletingUser(null);
      return;
    }
    setDeleteLoading(true);
    try {
      const res = await api.deleteUser(deletingUser.id);
      if (res.ok) {
        const deletedEmail = deletingUser.email;
        const deletedId = deletingUser.id;
        setUsers((prev) => (prev || []).filter((u) => u && u.id !== deletedId));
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
            `Account created for ${fullName} (${created.email}). Share the login details securely with the user.`
          );
        } else {
          showToast(
            'success',
            'User Created Successfully',
            `Account created for ${fullName} (${created.email}).`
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

  const renderVerificationStatus = (user: User) => user.is_verified ? (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800">
      <BadgeCheck aria-hidden="true" className="h-3 w-3 text-emerald-600" /> Email verified
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold text-slate-500">
      Unverified
    </span>
  );

  return (
    <div className="space-y-6 pb-8 font-sans text-slate-800">
      <header className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#08683a]">
            <span aria-hidden="true" className="inline-block h-3.5 w-1 rounded-full bg-[#0a6d3e]" />
            <span>People and access</span>
          </p>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-[30px] sm:leading-tight">Users</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600 sm:text-sm">
            Manage account details, roles, access status, and email verification.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateUserError('');
            setShowAddModal(true);
          }}
          className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] px-5 text-sm font-semibold text-white shadow-[0_6px_16px_-4px_rgba(4,79,43,0.45)] transition hover:from-[#0e8a4e] hover:to-[#066035] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e] focus-visible:ring-offset-2 sm:w-auto sm:self-center"
        >
          <UserPlus aria-hidden="true" className="h-4 w-4" />
          <span>Add User</span>
        </button>
      </header>

      {/* Floating Toast Notification */}
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      {/* Directory summary */}
      <div aria-busy={loading} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Total Users */}
        <div
          className="relative flex min-h-[104px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-emerald-100/90 px-4 py-4 shadow-[0_4px_16px_-6px_rgba(4,79,43,0.14)]"
          style={{ background: 'linear-gradient(135deg, #f3fcf7 0%, #ffffff 55%, #dff6e8 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-40">
            <path d="M0 90 C65 78, 120 26, 220 12 L220 90 Z" fill="#9de5be" opacity="0.45" />
            <path d="M45 90 C105 70, 155 42, 220 38 L220 90 Z" fill="#5bd193" opacity="0.32" />
          </svg>
          <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100/90 text-[#0c9452] shadow-inner">
            <Users aria-hidden="true" className="h-6 w-6" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Total Users</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight tracking-tight text-slate-950">{formatDirectoryMetric(totalCount)}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">{statsAvailable ? 'All account roles' : loading ? 'Loading directory metrics' : 'Metrics unavailable'}</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>

        {/* Card 2: Active Accounts */}
        <div
          className="relative flex min-h-[104px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-emerald-100/90 px-4 py-4 shadow-[0_4px_16px_-6px_rgba(4,79,43,0.14)]"
          style={{ background: 'linear-gradient(135deg, #f3fcf7 0%, #ffffff 55%, #dff5e6 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-40">
            <path d="M0 90 C70 72, 130 34, 220 18 L220 90 Z" fill="#a8e8c3" opacity="0.45" />
            <path d="M55 90 C115 68, 165 44, 220 42 L220 90 Z" fill="#6ad597" opacity="0.3" />
          </svg>
          <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100/90 text-[#0fa156] shadow-inner">
            <UserCheck aria-hidden="true" className="h-6 w-6" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Active Accounts</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight tracking-tight text-slate-950">{formatDirectoryMetric(activeCount)}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">{statsAvailable ? 'Access currently enabled' : loading ? 'Updating account stats' : 'Metrics unavailable'}</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>

        {/* Card 3: Email Verified */}
        <div
          className="relative flex min-h-[104px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-emerald-200/80 px-4 py-4 shadow-[0_4px_16px_-6px_rgba(4,79,43,0.16)]"
          style={{ background: 'linear-gradient(135deg, #ecfbf1 0%, #f8fef9 48%, #c9efd2 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-44">
            <path d="M0 90 C60 66, 125 22, 220 10 L220 90 Z" fill="#84dd9b" opacity="0.48" />
            <path d="M50 90 C110 64, 160 40, 220 34 L220 90 Z" fill="#46c26e" opacity="0.28" />
          </svg>
          <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center">
            <svg aria-hidden="true" viewBox="0 0 48 52" className="h-11 w-11 drop-shadow-[0_4px_8px_rgba(12,148,82,0.28)]">
              <defs>
                <linearGradient id={`${uid}-kpi-shield`} x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#1cc466" />
                  <stop offset="60%" stopColor="#0a994b" />
                  <stop offset="100%" stopColor="#057036" />
                </linearGradient>
              </defs>
              <path
                d="M24 2L5 9v14.5C5 36.8 13 46.2 24 50c11-3.8 19-13.2 19-26.5V9L24 2z"
                fill={`url(#${uid}-kpi-shield)`}
              />
              <path
                d="M24 6.5L9 12.1v11.1c0 10.6 6.2 18.2 15 21.6 8.8-3.4 15-11 15-21.6V12.1L24 6.5z"
                fill="none"
                stroke="#bbf7d0"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              <path d="M16.5 26.2l5 5 10.2-10.5" fill="none" stroke="#ffffff" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Email Verified</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight tracking-tight text-slate-950">{formatDirectoryMetric(verifiedCount)}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">{statsAvailable ? 'Identity verified' : loading ? 'Updating account stats' : 'Metrics unavailable'}</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>

        {/* Card 4: Matching Accounts */}
        <div
          className="relative flex min-h-[104px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-sky-100/90 px-4 py-4 shadow-[0_4px_16px_-6px_rgba(12,123,212,0.14)]"
          style={{ background: 'linear-gradient(135deg, #f0f8ff 0%, #ffffff 52%, #d4efee 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-40">
            <path d="M0 90 C65 74, 128 28, 220 14 L220 90 Z" fill="#8ad4df" opacity="0.44" />
            <path d="M50 90 C115 68, 162 44, 220 40 L220 90 Z" fill="#52b8d8" opacity="0.28" />
          </svg>
          <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sky-100/95 text-[#0c78d1] shadow-inner">
            <UserSearch aria-hidden="true" className="h-6 w-6" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Matching Accounts</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight tracking-tight text-slate-950">{loading ? '…' : loadError ? '—' : filteredTotalCount.toLocaleString()}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">Current search and filters</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>

      {/* User directory */}
      <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-950">
                <span aria-hidden="true" className="inline-block h-4 w-1 rounded-full bg-[#0a6d3e]" />
                <span>User directory</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">Search accounts or narrow the list by role and status.</p>
            </div>
            <p className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-3 py-1 text-xs font-bold text-[#08683a]" aria-live="polite">
              <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${loading ? 'animate-pulse bg-amber-500' : 'bg-emerald-500'}`} />
              <span>{loading ? 'Updating results…' : `${filteredTotalCount.toLocaleString()} ${filteredTotalCount === 1 ? 'user' : 'users'}`}</span>
            </p>
          </div>

          {/* Filter and Search Bar */}
          <div className="flex flex-col gap-2.5 rounded-2xl border border-emerald-100/90 bg-white p-3 shadow-[0_4px_16px_-8px_rgba(4,79,43,0.12)] sm:flex-row sm:items-center sm:gap-3 sm:p-3.5">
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
                className="min-h-10 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] pl-9 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15 sm:min-h-11 sm:pl-10 sm:pr-4"
              />
              <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0c7a45]/70" />
            </div>

            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0 sm:items-center">
              <label className="flex min-h-10 w-full min-w-0 items-center justify-between gap-1.5 rounded-xl border border-emerald-100 bg-[#f4faf6] px-2.5 text-[11px] font-bold uppercase tracking-wide text-[#08683a] transition focus-within:border-[#0a6d3e] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0a6d3e]/15 sm:min-h-11 sm:w-auto sm:justify-start sm:gap-2 sm:px-3">
                <span className="shrink-0">Role</span>
                <select
                  aria-label="Filter by role"
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="min-w-0 flex-1 bg-transparent text-right text-xs font-semibold normal-case tracking-normal text-slate-800 outline-none cursor-pointer sm:max-w-36 sm:flex-none sm:text-left sm:text-sm"
                >
                  <option value="all">All Roles</option>
                  <option value="student">Students</option>
                  <option value="staff">Staff</option>
                  <option value="admin">Administrators</option>
                </select>
              </label>

              <label className="flex min-h-10 w-full min-w-0 items-center justify-between gap-1.5 rounded-xl border border-emerald-100 bg-[#f4faf6] px-2.5 text-[11px] font-bold uppercase tracking-wide text-[#08683a] transition focus-within:border-[#0a6d3e] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0a6d3e]/15 sm:min-h-11 sm:w-auto sm:justify-start sm:gap-2 sm:px-3">
                <span className="shrink-0">Status</span>
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="min-w-0 flex-1 bg-transparent text-right text-xs font-semibold normal-case tracking-normal text-slate-800 outline-none cursor-pointer sm:max-w-36 sm:flex-none sm:text-left sm:text-sm"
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
                  className="col-span-2 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 text-xs font-bold text-[#08683a] transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e] cursor-pointer sm:col-span-1 sm:min-h-11"
                  title="Reset Filters"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* 5. Users Table */}
          <div className="overflow-hidden rounded-2xl border border-emerald-100/90 bg-white shadow-[0_8px_28px_-12px_rgba(4,79,43,0.16)]">
            {loading ? (
              <div className="flex items-center justify-center gap-2 p-12 text-sm font-medium text-slate-500" role="status">
                <Loader2 className="h-4 w-4 animate-spin text-[#0a6d3e]" />
                <span>Loading user directory...</span>
              </div>
            ) : users.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                {loadError ? (
                  <>
                    <AlertTriangle aria-hidden="true" className="mx-auto mb-3 h-9 w-9 text-red-500" />
                    <p className="text-sm font-semibold text-slate-800">Couldn’t load users</p>
                    <p className="mt-1 text-xs">Check your connection and try again.</p>
                    <button
                      type="button"
                      onClick={() => setReloadKey((key) => key + 1)}
                      className="mt-4 inline-flex min-h-9 items-center rounded-full border border-emerald-200 bg-white px-4 text-xs font-bold text-[#08683a] transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e]"
                    >
                      Retry
                    </button>
                  </>
                ) : (
                  <>
                    <Users aria-hidden="true" className="mx-auto mb-3 h-9 w-9 text-emerald-200" />
                    <p className="text-sm font-semibold text-slate-700">No users found</p>
                    <p className="mt-1 text-xs">Try another search or clear the role and status filters.</p>
                  </>
                )}
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-semibold text-[#08683a] xl:hidden">
                  <span>Swipe horizontally to view all columns</span>
                  <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
                </div>

                <div className="overflow-x-auto overscroll-x-contain">
                  <table className="w-full min-w-[960px] text-left text-xs">
                  <thead className="border-b border-emerald-200/80 bg-gradient-to-r from-[#e7f6ee] via-[#f1fbf5] to-[#e1f3e9] text-[10.5px] font-extrabold uppercase tracking-[0.09em] text-[#075832]">
                    <tr>
                      <th className="whitespace-nowrap px-3 py-3.5 sm:px-4">
                        <span className="inline-flex items-center gap-1.5">
                          <Hash aria-hidden="true" className="h-3 w-3 text-[#0c7a45]/75" />
                          <span>User ID</span>
                        </span>
                      </th>
                      <th className="whitespace-nowrap px-3 py-3.5 sm:px-4">
                        <span className="inline-flex items-center gap-1.5">
                          <Users aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                          <span>Name</span>
                        </span>
                      </th>
                      <th className="whitespace-nowrap px-3 py-3.5 sm:px-4">
                        <span className="inline-flex items-center gap-1.5">
                          <Mail aria-hidden="true" className="h-3 w-3 text-[#0c7a45]/75" />
                          <span>Email</span>
                        </span>
                      </th>
                      <th className="whitespace-nowrap px-3 py-3.5 sm:px-4">
                        <span className="inline-flex items-center gap-1.5">
                          <Phone aria-hidden="true" className="h-3 w-3 text-[#0c7a45]/75" />
                          <span>Phone</span>
                        </span>
                      </th>
                      <th className="w-[120px] whitespace-nowrap px-3 py-3.5 text-center sm:px-4">
                        <span className="inline-flex items-center justify-center gap-1.5">
                          <GraduationCap aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                          <span>Role</span>
                        </span>
                      </th>
                      <th className="whitespace-nowrap px-3 py-3.5 sm:px-4">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                          <span>Status</span>
                        </span>
                      </th>
                      <th className="whitespace-nowrap px-3 py-3.5 sm:px-4">
                        <span className="inline-flex items-center gap-1.5">
                          <BadgeCheck aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                          <span>Verification</span>
                        </span>
                      </th>
                      <th className="whitespace-nowrap px-3 py-3.5 sm:px-4">
                        <span className="inline-flex items-center gap-1.5">
                          <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                          <span>Created by</span>
                        </span>
                      </th>
                      <th className="whitespace-nowrap px-3 py-3.5 sm:px-4">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar aria-hidden="true" className="h-3 w-3 text-[#0c7a45]/75" />
                          <span>Registered</span>
                        </span>
                      </th>
                      <th className="whitespace-nowrap px-3 py-3.5 text-right sm:px-4">
                        <span className="inline-flex items-center justify-end gap-1.5">
                          <SlidersHorizontal aria-hidden="true" className="h-3 w-3 text-[#0c7a45]/75" />
                          <span>Actions</span>
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-100/70 font-medium text-slate-700">
                    {users.map((user) => {
                      if (!user) return null;
                      const expanded = expandedUserId === user.id;
                      const displayName = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username || 'Unnamed user';
                      return (
                        <React.Fragment key={user.id}>
                          <tr
                            onClick={() => setExpandedUserId((current) => current === user.id ? null : user.id)}
                            aria-expanded={expanded}
                            className={`cursor-pointer border-l-[3px] transition-colors ${expanded ? 'border-l-amber-400 bg-[#eaf2ff]' : 'border-l-transparent odd:bg-white even:bg-[#fafdfb] hover:bg-[#f1f6ff]'}`}
                          >
                            <td className="px-3 py-3 sm:px-4">
                              <span className="inline-flex rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 font-mono text-[10px] font-bold text-blue-900">#{user.id}</span>
                            </td>
                            <td className="px-3 py-3 sm:px-4">
                              <div className="flex min-w-[150px] items-center gap-2.5">
                                {user.profile_image ? <img src={user.profile_image} alt="" className="h-9 w-9 rounded-full border border-blue-200 object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-xs font-black text-blue-900">{displayName.charAt(0).toUpperCase()}</span>}
                                <span className="min-w-0"><span className="block max-w-[180px] truncate text-xs font-bold text-slate-900">{displayName}</span><span className="block text-[10px] text-slate-500">@{user.username}</span></span>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-xs text-slate-700 sm:px-4">{user.email || '—'}</td>
                            <td className="px-3 py-3 font-mono text-[11px] text-slate-600 sm:px-4">{user.phone || '—'}</td>
                            <td className="px-3 py-3 text-center sm:px-4"><span className={`inline-flex min-w-[86px] justify-center rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${roleColors[user.role] || 'border-slate-200 bg-slate-50 text-slate-700'}`}>{user.role}</span></td>
                            <td className="px-3 py-3 sm:px-4">{user.is_active ? <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">Active</span> : <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[10px] font-bold text-red-700">Suspended</span>}</td>
                            <td className="px-3 py-3 sm:px-4">{renderVerificationStatus(user)}</td>
                            <td className="px-3 py-3 text-xs text-slate-600 sm:px-4">{user.created_by_name || (user.role === 'admin' ? '—' : 'Self / System')}</td>
                            <td className="px-3 py-3 text-[11px] text-slate-600 sm:px-4">{user.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}</td>
                            <td className="px-3 py-3 text-right sm:px-4">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setExpandedUserId(expanded ? null : user.id);
                                }}
                                aria-expanded={expanded}
                                aria-label={expanded ? "Close user actions" : "Open user actions"}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-[11px] font-bold text-blue-900 transition hover:bg-blue-100"
                              >
                                {expanded ? "Close" : "Open"}
                                {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                              </button>
                            </td>
                          </tr>
                          {expanded && (
                            <tr className="bg-[#f5f8ff]">
                              <td colSpan={10} className="border-b border-blue-100 px-4 py-4 sm:px-6">
                                <div className="grid gap-3 md:grid-cols-4">
                                  <div className="rounded-xl border border-blue-100 bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Account</p><p className="mt-1 text-xs font-bold text-slate-800">{user.is_active ? 'Active' : 'Suspended'} · {user.is_verified ? 'Email verified' : 'Email unverified'}</p></div>
                                  <div className="rounded-xl border border-blue-100 bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Contact</p><p className="mt-1 break-all text-xs font-semibold text-slate-800">{user.email || '—'}</p><p className="mt-1 text-xs text-slate-500">{user.phone || 'Phone not provided'}</p></div>
                                  <div className="rounded-xl border border-blue-100 bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Created by</p><p className="mt-1 text-xs font-semibold text-slate-800">{user.created_by_name || 'Self / System'}</p><p className="mt-1 break-all text-xs text-slate-500">{user.created_by_email || '—'}</p></div>
                                  <div className="rounded-xl border border-blue-100 bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Registered</p><p className="mt-1 text-xs font-semibold text-slate-800">{user.created_at ? new Date(user.created_at).toLocaleString() : '—'}</p></div>
                                </div>
                                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-blue-100 pt-3">
                                  <button type="button" onClick={() => handleOpenEditModal(user)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#08683a]">
                                    <Edit2 className="h-3.5 w-3.5" /> Edit User
                                  </button>
                                  <button type="button" onClick={() => handleOpenStatusConfirm(user)} className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-bold transition ${user.is_active ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100' : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'}`}>
                                    {user.is_active ? <XCircle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                                    {user.is_active ? "Suspend Account" : "Activate Account"}
                                  </button>
                                  <button type="button" onClick={() => setIdentityUserId(current => current === user.id ? null : user.id)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100">
                                    <ShieldCheck className="h-3.5 w-3.5" /> Identity Documents
                                  </button>
                                  {currentUser?.id !== user.id && <button type="button" onClick={() => handleOpenDeleteConfirm(user)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 text-xs font-bold text-red-700 transition hover:bg-red-50">
                                    <Trash2 className="h-3.5 w-3.5" /> Delete User
                                  </button>}
                                </div>
                                {identityUserId === user.id && (
                                  <div
                                    className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-sm sm:p-6"
                                    role="dialog"
                                    aria-modal="true"
                                    aria-label={`Identity verification for ${displayName}`}
                                    onClick={() => setIdentityUserId(null)}
                                  >
                                    <div
                                      className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-3 shadow-2xl sm:p-5"
                                      onClick={event => event.stopPropagation()}
                                    >
                                      <div className="mb-3 flex items-center justify-between gap-3">
                                        <div>
                                          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-emerald-700">User management</p>
                                          <h3 className="mt-0.5 text-base font-bold text-slate-900">Identity verification · {displayName}</h3>
                                        </div>
                                        <button type="button" onClick={() => setIdentityUserId(null)} aria-label="Close identity verification popup" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100">
                                          <X className="h-4 w-4" />
                                        </button>
                                      </div>
                                      <AdminIdentityDocuments targetStudentId={user.id} />
                                    </div>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2.5 border-t border-emerald-100 bg-gradient-to-r from-[#f8fcfa] via-white to-[#f4faf6] px-3 py-3 text-[11px] font-medium text-slate-600 sm:flex-nowrap sm:gap-x-4 sm:px-4 sm:text-xs">
                  <span className="order-1 whitespace-nowrap">Showing <strong className="font-bold text-slate-800">{rangeStart}–{rangeEnd}</strong> of <strong className="font-bold text-slate-800">{filteredTotalCount}</strong> entries</span>
                  <div className="order-3 flex w-full items-center justify-center gap-1 sm:order-2 sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setCurrentPage(Math.max(1, activePage - 1))}
                      disabled={activePage === 1}
                      aria-label="Previous page"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200/80 bg-white text-slate-600 transition hover:border-[#0a6d3e] hover:bg-emerald-50 hover:text-[#08683a] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer sm:h-9 sm:w-9"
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
                          className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 font-bold transition cursor-pointer sm:h-9 sm:min-w-9 ${
                            activePage === page
                              ? 'bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] text-white shadow-[0_3px_10px_-2px_rgba(4,79,43,0.4)]'
                              : 'border border-emerald-200/80 bg-white text-slate-700 hover:border-[#0a6d3e] hover:bg-emerald-50 hover:text-[#08683a]'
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
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200/80 bg-white text-slate-600 transition hover:border-[#0a6d3e] hover:bg-emerald-50 hover:text-[#08683a] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer sm:h-9 sm:w-9"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <label className="order-2 flex shrink-0 items-center gap-1.5 sm:order-3">
                    <span className="font-medium text-slate-500">Show:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="h-8 w-14 rounded-lg border border-emerald-200/80 bg-white px-2 text-xs font-bold text-slate-800 outline-none transition focus:border-[#0a6d3e] focus:ring-2 focus:ring-[#0a6d3e]/15 sm:h-9 sm:w-16"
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
            <div
              className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3 backdrop-blur-xs sm:p-5 lms-fade-in"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !createLoading) setShowAddModal(false);
              }}
            >
              <div
                ref={activeUserDialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="provision-user-title"
                tabIndex={-1}
                className="my-auto flex max-h-[min(92dvh,860px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none lms-scale-in"
              >
                <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-teal-700">
                      <UserCheck className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h3 id="provision-user-title" className="text-base font-bold text-slate-900 sm:text-lg">
                        Add platform user
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Create an account and assign its role.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={createLoading}
                    onClick={() => setShowAddModal(false)}
                    aria-label="Close account provisioning"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-50"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </header>

                <form onSubmit={handleCreateUser} className="flex min-h-0 flex-1 flex-col">
                  <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
                    {createUserError && (
                      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                        {createUserError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="provision-first-name" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <span>First name <span className="text-red-600">*</span></span>
                        </label>
                        <input
                          id="provision-first-name"
                          type="text"
                          required
                          value={newUser.first_name}
                          onChange={(e) => setNewUser({ ...newUser, first_name: e.target.value })}
                          autoComplete="given-name"
                          placeholder="Enter first name"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
                        />
                      </div>
                      <div>
                        <label htmlFor="provision-last-name" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <span>Last name <span className="text-red-600">*</span></span>
                        </label>
                        <input
                          id="provision-last-name"
                          type="text"
                          required
                          value={newUser.last_name}
                          onChange={(e) => setNewUser({ ...newUser, last_name: e.target.value })}
                          autoComplete="family-name"
                          placeholder="Enter last name"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="provision-email" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        <span>Email address <span className="text-red-600">*</span></span>
                      </label>
                      <input
                        id="provision-email"
                        type="email"
                        required
                        value={newUser.email}
                        onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                        autoComplete="email"
                        placeholder="name@example.com"
                        className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="provision-username" className="mb-1.5 block text-xs font-semibold text-slate-700">
                          Username <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="provision-username"
                          type="text"
                          required
                          value={newUser.username}
                          onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                          autoComplete="username"
                          placeholder="Enter username"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
                        />
                      </div>
                      <div>
                        <label htmlFor="provision-phone" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          <span>Phone <span className="font-normal text-slate-400">(optional)</span></span>
                        </label>
                        <input
                          id="provision-phone"
                          type="tel"
                          placeholder="+1 (555) 000-0000"
                          value={newUser.phone}
                          onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                          autoComplete="tel"
                          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="provision-role" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <GraduationCap className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          <span>System role</span>
                        </label>
                        <select
                          id="provision-role"
                          value={newUser.role}
                          onChange={(e) => setNewUser({ ...newUser, role: e.target.value as RoleType })}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-800 outline-none transition focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
                        >
                          <option value="student">Student</option>
                          <option value="staff">Staff member</option>
                          <option value="admin">Administrator</option>
                        </select>
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <label htmlFor="provision-password" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                            <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            <span>Password <span className="text-red-600">*</span></span>
                          </label>
                          <button
                            type="button"
                            onClick={handleGeneratePassword}
                            className="rounded-lg border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 transition hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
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
                            placeholder="Min 8 characters"
                            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-3.5 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword((prev) => !prev)}
                            aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700"
                          >
                            {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                      No email is sent automatically. Share the login details securely with the user after creating the account.
                    </p>
                  </div>

                  <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-6">
                    <button
                      type="button"
                      disabled={createLoading}
                      onClick={() => setShowAddModal(false)}
                      className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={createLoading}
                      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:opacity-60"
                    >
                      {createLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{createLoading ? 'Creating…' : 'Create user'}</span>
                    </button>
                  </footer>
                </form>
              </div>
            </div>
          )}
        </div>

      {/* Global Edit User Account Modal with Emerald Palette */}
      {editingUser && editForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3 backdrop-blur-xs sm:p-5 lms-fade-in"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !editLoading) {
              setEditingUser(null);
              setEditForm(null);
            }
          }}
        >
          <div
            ref={activeUserDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-user-title"
            tabIndex={-1}
            className="my-auto flex max-h-[min(92dvh,860px)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-2xl outline-none sm:rounded-3xl lms-scale-in"
          >
            {/* Emerald gradient modal header */}
            <header
              className="relative shrink-0 overflow-hidden border-b border-emerald-200/70 px-5 py-4 sm:px-6 sm:py-5"
              style={{
                background:
                  'linear-gradient(115deg, #e3f7eb 0%, #f1fbf5 48%, #b9e8cc 78%, #1c9159 100%)',
              }}
            >
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3.5">
                  {editingUser.profile_image ? (
                    <img
                      src={editingUser.profile_image}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-2xl border-2 border-white object-cover shadow-md"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-white/80 bg-gradient-to-br from-[#0c7a45] to-[#044f2b] text-base font-extrabold text-white shadow-md">
                      {(editForm.first_name || editForm.username || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="mb-1 inline-flex items-center gap-1 rounded-full border border-emerald-300/70 bg-white/85 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#08683a] shadow-2xs">
                      <ShieldCheck className="h-3 w-3 text-[#0c7a45]" aria-hidden="true" />
                      <span>Modify Account Credentials</span>
                    </div>
                    <h3 id="edit-user-title" className="truncate text-lg font-extrabold tracking-tight text-slate-950 sm:text-xl">
                      Edit User <span className="font-mono text-[#08683a]">#{editForm.id}</span>
                    </h3>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-700">
                      {editForm.email || 'Update personal identity, permissions, and verification status.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={editLoading}
                  aria-label="Close edit user dialog"
                  onClick={() => {
                    setEditingUser(null);
                    setEditForm(null);
                  }}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/85 text-slate-700 shadow-sm backdrop-blur-xs transition hover:bg-white hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e] disabled:opacity-50 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            <form onSubmit={handleSaveEditUser} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
                {/* Identity section */}
                <section className="space-y-3">
                  <p className="flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#08683a]">
                    <span aria-hidden="true" className="inline-block h-3 w-1 rounded-full bg-[#0a6d3e]" />
                    <span>Personal Identity</span>
                  </p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="edit-first-name" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                        First Name
                      </label>
                      <input
                        id="edit-first-name"
                        type="text"
                        required
                        value={editForm.first_name}
                        onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
                        className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-last-name" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                        Last Name
                      </label>
                      <input
                        id="edit-last-name"
                        type="text"
                        value={editForm.last_name}
                        onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
                        className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="edit-email" className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                        <Mail className="h-3.5 w-3.5 text-[#0c7a45]/75" aria-hidden="true" />
                        <span>Email Address</span>
                      </label>
                      <input
                        id="edit-email"
                        type="email"
                        required
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-phone" className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                        <Phone className="h-3.5 w-3.5 text-[#0c7a45]/75" aria-hidden="true" />
                        <span>Phone Number</span>
                      </label>
                      <input
                        id="edit-phone"
                        type="text"
                        placeholder="+1 (555) 000-0000"
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                        className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 font-mono text-sm font-medium text-slate-900 outline-none transition placeholder:font-sans placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                      />
                    </div>
                  </div>
                </section>

                {/* Access & Ownership section */}
                <section className="space-y-3 border-t border-emerald-100/80 pt-4">
                  <p className="flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#08683a]">
                    <span aria-hidden="true" className="inline-block h-3 w-1 rounded-full bg-[#0a6d3e]" />
                    <span>Access & Ownership</span>
                  </p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="edit-username" className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                        <Users className="h-3.5 w-3.5 text-[#0c7a45]/75" aria-hidden="true" />
                        <span>Username</span>
                      </label>
                      <input
                        id="edit-username"
                        type="text"
                        required
                        value={editForm.username}
                        onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                        className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-role" className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                        <GraduationCap className="h-3.5 w-3.5 text-[#0c7a45]/75" aria-hidden="true" />
                        <span>Assigned Role</span>
                      </label>
                      <div className="relative">
                        <select
                          id="edit-role"
                          value={editForm.role}
                          disabled={editForm.id === currentUser?.id}
                          onChange={(e) => setEditForm({ ...editForm, role: e.target.value as RoleType })}
                          className="h-11 w-full appearance-none rounded-xl border border-emerald-100 bg-[#f7fbf9] pl-3.5 pr-9 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <option value="student">Student</option>
                          <option value="staff">Staff Member</option>
                          <option value="admin">Administrator</option>
                        </select>
                        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#08683a]/70" />
                      </div>
                    </div>
                  </div>

                  {editForm.role !== 'admin' && !editingUser?.is_superuser && (
                    <div>
                      <label htmlFor="edit-created-by" className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#0c7a45]/75" aria-hidden="true" />
                        <span>Created By</span>
                      </label>
                      <div className="relative">
                        <select
                          id="edit-created-by"
                          value={editForm.created_by ?? ''}
                          onChange={(e) => setEditForm({ ...editForm, created_by: e.target.value ? Number(e.target.value) : null })}
                          className="h-11 w-full appearance-none rounded-xl border border-emerald-100 bg-[#f7fbf9] pl-3.5 pr-9 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15 cursor-pointer"
                        >
                          <option value="">Self / System (Unassigned)</option>
                          {editForm.created_by && editForm.created_by !== editingUser?.id && creatorOptions.length === 0 && (
                            <option value={editForm.created_by}>
                              {editingUser.created_by_name || `User #${editForm.created_by}`}
                              {editingUser.created_by_email ? ` (${editingUser.created_by_email})` : ''}
                            </option>
                          )}
                          {creatorOptions
                            .filter((c) => c.id !== editingUser?.id)
                            .map((c) => {
                            const name = `${c.first_name || ''} ${c.last_name || ''}`.trim() || c.username || c.email;
                            return (
                              <option key={c.id} value={c.id}>
                                {name} ({c.role}) — {c.email}
                              </option>
                            );
                          })}
                        </select>
                        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#08683a]/70" />
                      </div>
                    </div>
                  )}
                </section>

                {/* Account Status & Verification panel */}
                <section className="grid grid-cols-1 gap-3 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-[#f2fbf6] via-[#f7fdf9] to-[#e4f5ec] p-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="edit-account-status" className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#075832]">
                      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${editForm.is_active ? 'bg-emerald-500' : 'bg-red-500'}`} />
                      <span>Account Status</span>
                    </label>
                    <div className="relative">
                      <select
                        id="edit-account-status"
                        value={editForm.is_active ? 'active' : 'suspended'}
                        onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === 'active' })}
                        className="h-11 w-full appearance-none rounded-xl border border-emerald-200/90 bg-white pl-3.5 pr-9 text-sm font-semibold text-slate-900 shadow-2xs outline-none transition focus:border-[#0a6d3e] focus:ring-2 focus:ring-[#0a6d3e]/15 cursor-pointer"
                      >
                        <option value="active">Active (Access Allowed)</option>
                        <option value="suspended">Suspended (Access Revoked)</option>
                      </select>
                      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#08683a]/70" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="edit-verification-status" className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#075832]">
                      <BadgeCheck className="h-3.5 w-3.5 text-[#0c7a45]" aria-hidden="true" />
                      <span>Email Verification</span>
                    </label>
                    <div className="relative">
                      <select
                        id="edit-verification-status"
                        value={editForm.is_verified ? 'verified' : 'unverified'}
                        onChange={(e) => setEditForm({ ...editForm, is_verified: e.target.value === 'verified' })}
                        className="h-11 w-full appearance-none rounded-xl border border-emerald-200/90 bg-white pl-3.5 pr-9 text-sm font-semibold text-slate-900 shadow-2xs outline-none transition focus:border-[#0a6d3e] focus:ring-2 focus:ring-[#0a6d3e]/15 cursor-pointer"
                      >
                        <option value="verified">Verified Scholar</option>
                        <option value="unverified">Unverified</option>
                      </select>
                      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#08683a]/70" />
                    </div>
                  </div>
                </section>
              </div>

              {/* Sticky Footer */}
              <footer className="flex shrink-0 flex-col-reverse gap-2.5 border-t border-emerald-100 bg-gradient-to-r from-[#f8fcfa] via-white to-[#f4faf6] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-6">
                <button
                  type="button"
                  disabled={editLoading}
                  onClick={() => {
                    setEditingUser(null);
                    setEditForm(null);
                  }}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e] disabled:opacity-50 cursor-pointer sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editLoading}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] px-6 text-xs font-bold text-white shadow-[0_6px_16px_-4px_rgba(4,79,43,0.45)] transition hover:from-[#0e8a4e] hover:to-[#066035] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e] focus-visible:ring-offset-2 disabled:opacity-50 cursor-pointer sm:w-auto"
                >
                  {editLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{editLoading ? 'Saving…' : 'Save Changes'}</span>
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}

      {/* Suspend / Reactivate User Confirmation Modal */}
      {statusConfirmUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-4 lms-fade-in"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !statusLoading) {
              setStatusConfirmUser(null);
            }
          }}
        >
          <div
            ref={activeUserDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="status-user-title"
            tabIndex={-1}
            className={`w-full max-w-md overflow-hidden rounded-2xl border bg-white shadow-2xl outline-none sm:rounded-3xl lms-scale-in ${
              statusConfirmUser.is_active ? 'border-amber-200' : 'border-emerald-200'
            }`}
          >
            <div
              className={`flex items-start justify-between gap-3 px-5 py-4 text-white sm:px-6 sm:py-5 ${
                statusConfirmUser.is_active
                  ? 'bg-gradient-to-r from-amber-600 via-orange-600 to-red-600'
                  : 'bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15">
                  {statusConfirmUser.is_active ? (
                    <XCircle className="h-5 w-5 text-white" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 text-white" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 id="status-user-title" className="text-base font-extrabold tracking-tight">
                    {statusConfirmUser.is_active ? 'Suspend User Account' : 'Reactivate User Account'}
                  </h3>
                  <p className="mt-0.5 text-[11px] font-medium text-white/85">
                    {statusConfirmUser.is_active ? 'Temporarily disable login access' : 'Restore login and platform access'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={statusLoading}
                onClick={() => setStatusConfirmUser(null)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 disabled:opacity-50 cursor-pointer"
                aria-label="Close status confirmation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-[#f7fbf9] p-3.5 text-xs">
                {statusConfirmUser.profile_image ? (
                  <img
                    src={statusConfirmUser.profile_image}
                    alt=""
                    className="h-10 w-10 shrink-0 rounded-full border border-emerald-200 object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#d9f5e6] to-[#b2e8cb] text-sm font-extrabold text-[#065730]">
                    {(statusConfirmUser.first_name || statusConfirmUser.username || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate font-bold text-slate-900">
                    {`${statusConfirmUser.first_name || ''} ${statusConfirmUser.last_name || ''}`.trim() || statusConfirmUser.username}
                  </p>
                  <p className="truncate text-slate-600">{statusConfirmUser.email}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    ID #{statusConfirmUser.id} &bull; {statusConfirmUser.role}
                  </p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-600">
                {statusConfirmUser.is_active
                  ? 'Are you sure you want to suspend this account? The user will be unable to sign in until an administrator reactivates them. Their courses, enrollments, and history will be preserved.'
                  : 'Are you sure you want to reactivate this account? The user will immediately regain access to sign in and use their assigned portal.'}
              </p>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  disabled={statusLoading}
                  onClick={() => setStatusConfirmUser(null)}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 cursor-pointer sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={statusLoading}
                  onClick={handleConfirmToggleActive}
                  className={`inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full px-5 text-xs font-bold text-white shadow-md transition disabled:opacity-50 cursor-pointer sm:w-auto ${
                    statusConfirmUser.is_active
                      ? 'bg-gradient-to-r from-amber-600 to-red-600 shadow-red-200 hover:from-amber-700 hover:to-red-700'
                      : 'bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] shadow-emerald-900/20 hover:from-[#0e8a4e] hover:to-[#066035]'
                  }`}
                >
                  {statusLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : statusConfirmUser.is_active ? (
                    <XCircle className="h-3.5 w-3.5" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {statusLoading
                      ? statusConfirmUser.is_active
                        ? 'Suspending…'
                        : 'Reactivating…'
                      : statusConfirmUser.is_active
                        ? 'Confirm Suspend'
                        : 'Confirm Reactivate'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      {deletingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-4 lms-fade-in"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleteLoading) {
              setDeletingUser(null);
            }
          }}
        >
          <div
            ref={activeUserDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-user-title"
            tabIndex={-1}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-red-100 bg-white shadow-2xl outline-none sm:rounded-3xl lms-scale-in"
          >
            <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-red-700 to-red-600 px-5 py-4 text-white sm:px-6 sm:py-5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15">
                  <AlertTriangle className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0">
                  <h3 id="delete-user-title" className="text-base font-extrabold tracking-tight">
                    Delete User Account
                  </h3>
                  <p className="mt-0.5 text-[11px] font-medium text-red-100">
                    Permanent database removal
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setDeletingUser(null)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 disabled:opacity-50 cursor-pointer"
                aria-label="Close delete confirmation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              <div className="flex items-center gap-3 rounded-2xl border border-red-100 bg-red-50/40 p-3.5 text-xs">
                {deletingUser.profile_image ? (
                  <img
                    src={deletingUser.profile_image}
                    alt=""
                    className="h-10 w-10 shrink-0 rounded-full border border-red-200 object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-sm font-extrabold text-red-700">
                    {(deletingUser.first_name || deletingUser.username || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate font-bold text-slate-900">
                    {`${deletingUser.first_name || ''} ${deletingUser.last_name || ''}`.trim() || deletingUser.username}
                  </p>
                  <p className="truncate text-slate-600">{deletingUser.email}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    ID #{deletingUser.id} &bull; {deletingUser.role}
                  </p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-600">
                Are you sure you want to permanently delete this user from the database? All associated profile, enrollment, and session records for this account will also be removed. This action cannot be undone.
              </p>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  disabled={deleteLoading}
                  onClick={() => setDeletingUser(null)}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 cursor-pointer sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleteLoading}
                  onClick={handleConfirmDeleteUser}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-red-600 to-red-700 px-5 text-xs font-bold text-white shadow-md shadow-red-200 transition hover:from-red-700 hover:to-red-800 disabled:opacity-50 cursor-pointer sm:w-auto"
                >
                  {deleteLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  <span>{deleteLoading ? 'Deleting…' : 'Delete Permanently'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
