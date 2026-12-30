import React, { useState, useEffect, useMemo } from 'react';
import { 
  ShieldAlert, 
  Search, 
  Download, 
  Clock, 
  User, 
  Globe, 
  Filter, 
  Lock, 
  RefreshCw, 
  Eye, 
  X, 
  Copy, 
  Check, 
  ChevronLeft, 
  ChevronRight, 
  Activity,
  Users,
  Briefcase,
  ShieldCheck,
  Layers,
  Info
} from 'lucide-react';
import { api, apiClient } from '../../../services/api';
import { AuditLogEntry, AuditLogStats } from '../../../types';
import { AdminSectionHeader } from '../../../components/admin';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { useFocusTrap } from '../../../hooks/useFocusTrap';

// Dynamically formats module identifier into clean readable title without hardcoded dictionaries
const formatModuleName = (mod: string | undefined): string => {
  if (!mod) return 'General';
  return mod
    .split(/[_-]/)
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
};

// Formats UTC timestamp into readable local time and relative badge
const formatTimestamp = (raw: string | undefined): { full: string; relative: string } => {
  if (!raw) return { full: '—', relative: '—' };
  const date = new Date(raw);
  if (isNaN(date.getTime())) return { full: raw, relative: raw };

  const full = date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  let relative = 'Just now';
  if (diffMins < 1) relative = 'Just now';
  else if (diffMins < 60) relative = `${diffMins}m ago`;
  else if (diffHours < 24) relative = `${diffHours}h ago`;
  else if (diffDays === 1) relative = 'Yesterday';
  else relative = `${diffDays}d ago`;

  return { full, relative };
};

// Action badge styling based on event outcome (emerald for valid/active, rose for warnings/failures)
const getActionBadgeStyle = (action: string) => {
  const act = (action || '').toUpperCase();
  if (act.includes('ERROR') || act.includes('FAIL') || act.includes('DENIED') || act.includes('ALERT') || act.includes('BLOCKED') || act.includes('DELETE')) {
    return 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20';
  }
  if (act.includes('CREATE') || act.includes('PUBLISH') || act.includes('ASSIGN') || act.includes('SUCCESS') || act.includes('VERIFIED')) {
    return 'bg-emerald-50 text-emerald-800 border-emerald-300 ring-emerald-500/20';
  }
  if (act.includes('UPDATE') || act.includes('GRADED') || act.includes('CONFIG')) {
    return 'bg-teal-50 text-teal-800 border-teal-300 ring-teal-500/20';
  }
  if (act.includes('LOGIN') || act.includes('AUTH') || act.includes('MFA')) {
    return 'bg-emerald-100/70 text-emerald-900 border-emerald-300 ring-emerald-500/20';
  }
  return 'bg-slate-50 text-slate-700 border-slate-200 ring-slate-500/20';
};

export type RoleTab = 'all' | 'errors' | 'client' | 'staff' | 'admin';

const isErrorLog = (l: AuditLogEntry): boolean => {
  const act = (l.action || '').toUpperCase();
  const code = Number(l.object_id);
  return (
    (Number.isFinite(code) && code >= 400) ||
    act.includes('ERROR') ||
    act.includes('FAIL') ||
    act.includes('DENIED')
  );
};

const summarizeUserAgent = (ua: string): string => {
  if (!ua) return 'Unknown device';
  const browser = ua.includes('Edg/')
    ? 'Microsoft Edge'
    : ua.includes('Chrome/')
      ? 'Google Chrome'
      : ua.includes('Firefox/')
        ? 'Mozilla Firefox'
        : ua.includes('Safari/')
          ? 'Safari'
          : 'Browser';
  const os = ua.includes('Windows')
    ? 'Windows'
    : ua.includes('Mac OS')
      ? 'macOS'
      : ua.includes('Android')
        ? 'Android'
        : ua.includes('iPhone') || ua.includes('iPad')
          ? 'iOS'
          : ua.includes('Linux')
            ? 'Linux'
            : '';
  return os ? `${browser} on ${os}` : browser;
};

const formatHumanLabel = (key: string): string => {
  const map: Record<string, string> = {
    method: 'HTTP Method',
    path: 'Endpoint Path',
    status_code: 'Response Status',
    duration_ms: 'Response Time',
    description: 'Summary',
    payload: 'Request Data',
    query: 'Query Filters',
    error: 'Error Details',
    user_agent: 'Client Browser',
  };
  if (map[key]) return map[key];
  return key
    .split(/[_-]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

const formatHumanValue = (key: string, val: unknown): string => {
  if (val === null || val === undefined || val === '') return '—';
  if (key === 'duration_ms') return `${val} ms`;
  if (key === 'user_agent') return summarizeUserAgent(String(val));
  if (Array.isArray(val)) return val.map((v) => formatHumanValue('', v)).join(', ');
  if (typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>);
    if (entries.length === 0) return 'None';
    return entries
      .map(([k, v]) => `${formatHumanLabel(k)}: ${formatHumanValue(k, v)}`)
      .join(' · ');
  }
  return String(val);
};

const describeAuditRecord = (log: AuditLogEntry): string => {
  const actor = log.user_name || log.user_email || 'System';
  const role = log.user_role ? ` (${log.user_role})` : '';
  const mod = formatModuleName(log.module);
  const act = (log.action || 'VIEW').toUpperCase();
  const nv = (log.new_values || {}) as Record<string, unknown>;
  const method = nv.method ? String(nv.method) : '';
  const path = nv.path ? String(nv.path) : log.object_type || '';
  const status = nv.status_code ?? log.object_id;
  const duration = nv.duration_ms !== undefined ? ` in ${nv.duration_ms} ms` : '';

  const verb =
    act === 'CREATE' ? 'created a record in'
    : act === 'UPDATE' ? 'updated a record in'
    : act === 'DELETE' ? 'deleted a record in'
    : act === 'LOGIN' ? 'signed in via'
    : act === 'LOGOUT' ? 'signed out via'
    : act === 'REGISTER' ? 'registered an account in'
    : act === 'UPLOAD' ? 'uploaded a file in'
    : act === 'APPROVE' ? 'approved an item in'
    : act === 'REJECT' ? 'rejected an item in'
    : act === 'ERROR' || act === 'FAILED' ? 'encountered an error in'
    : 'viewed';

  const endpoint = method && path ? ` using ${method} ${path}` : path ? ` (${path})` : '';
  const statusText = status ? ` with status ${status}` : '';
  return `${actor}${role} ${verb} ${mod}${endpoint}, completing${statusText}${duration}.`;
};

// Accurately classifies an audit log entry into Client, Staff, or Admin role category
export const getLogRoleCategory = (log: AuditLogEntry): 'client' | 'staff' | 'admin' => {
  const role = (log.user_role || '').toUpperCase().trim();

  // 1. Staff / Instructors / Teachers / Support Staff
  if (
    role.includes('STAFF') ||
    role.includes('INSTRUCTOR') ||
    role.includes('TEACHER')
  ) {
    return 'staff';
  }

  // 2. Admin / Super Admin / Superuser / System (or unassigned/null user)
  if (
    role.includes('ADMIN') ||
    role.includes('SUPER') ||
    role === 'SYSTEM' ||
    !log.user
  ) {
    return 'admin';
  }

  // 3. Client / Student / User / Learner
  if (
    role.includes('STUDENT') ||
    role.includes('CLIENT') ||
    role.includes('USER') ||
    role.includes('LEARNER')
  ) {
    return 'client';
  }

  // Fallback: If user ID exists -> client, otherwise system -> admin
  return log.user ? 'client' : 'admin';
};

// Actor role styling
const getRoleBadgeStyle = (role: string | undefined, category?: 'client' | 'staff' | 'admin') => {
  const r = (role || 'SYSTEM').toUpperCase();
  if (category === 'admin' || r.includes('SUPER') || r.includes('ADMIN') || r === 'SYSTEM') {
    return 'bg-emerald-700 text-white shadow-2xs';
  }
  if (category === 'staff' || r.includes('STAFF') || r.includes('INSTRUCTOR') || r.includes('TEACHER')) {
    return 'bg-teal-50 text-teal-800 border border-teal-300';
  }
  if (category === 'client' || r.includes('STUDENT') || r.includes('USER') || r.includes('CLIENT')) {
    return 'bg-sky-50 text-sky-800 border border-sky-300';
  }
  return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
};

export const AdminAuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [stats, setStats] = useState<AuditLogStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [endpointUnavailable, setEndpointUnavailable] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [activeRoleTab, setActiveRoleTab] = useState<RoleTab>('all');
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(15);
  const detailModalRef = useFocusTrap<HTMLDivElement>(Boolean(selectedLog));

  const fetchData = async () => {
    setLoading(true);
    setEndpointUnavailable(false);
    try {
      const [logsResult, statsResult] = await Promise.allSettled([
        apiClient.get('/api/admin/audit-logs/?all=true'),
        apiClient.get('/api/admin/audit-logs/stats/'),
      ]);

      if (logsResult.status === 'rejected') {
        if ((logsResult.reason as any)?.response?.status === 404) {
          setEndpointUnavailable(true);
        }
        setLogs([]);
        setStats(null);
        return;
      }

      const raw = logsResult.value.data;
      if (typeof raw === 'string' && raw.trim().startsWith('<')) {
        setEndpointUnavailable(true);
        setLogs([]);
        setStats(null);
        return;
      }
      const logsData = Array.isArray(raw)
        ? raw.filter((item: any) => item != null && typeof item === 'object')
        : raw && typeof raw === 'object' && Array.isArray(raw.results)
          ? raw.results.filter((item: any) => item != null && typeof item === 'object')
          : [];

      const mapped: AuditLogEntry[] = logsData.map((l: any) => {
        const hasNew = l.new_values && typeof l.new_values === 'object' && Object.keys(l.new_values).length > 0;
        const hasOld = l.old_values && typeof l.old_values === 'object' && Object.keys(l.old_values).length > 0;
        const apiDetails = {
          ...(l.method ? { method: l.method } : {}),
          ...(l.path ? { path: l.path } : {}),
          ...(l.status_code !== undefined ? { status_code: l.status_code } : {}),
          ...(l.duration_ms !== undefined ? { duration_ms: l.duration_ms } : {}),
          ...(l.description ? { description: l.description } : {}),
          ...(l.payload && typeof l.payload === 'object' && Object.keys(l.payload).length > 0 ? { payload: l.payload } : {}),
        };
        return {
          id: l.id,
          user: l.user ?? null,
          user_email: l.user_email || (l.user && typeof l.user === 'object' ? l.user.email : '') || '',
          user_name: l.user_name || (l.user && typeof l.user === 'object' ? `${l.user.first_name || ''} ${l.user.last_name || ''}`.trim() : '') || '',
          user_role: l.user_role || (l.user && typeof l.user === 'object' ? l.user.role : '') || (l.user ? 'USER' : 'SYSTEM'),
          action: l.action || '',
          module: l.module || '',
          object_type: l.object_type || (l.method && l.path ? `${l.method} ${l.path}` : ''),
          object_id: l.object_id || (l.status_code ? String(l.status_code) : ''),
          old_values: hasOld ? l.old_values : (l.user_agent ? { user_agent: l.user_agent } : {}),
          new_values: hasNew ? l.new_values : apiDetails,
          ip_address: l.ip_address || '',
          created_at: l.created_at,
          timestamp: l.created_at ? new Date(l.created_at).toISOString() : ''
        };
      });

      setLogs(mapped);
      const statsData =
        statsResult.status === 'fulfilled' &&
        !(typeof statsResult.value.data === 'string' && statsResult.value.data.trim().startsWith('<'))
          ? statsResult.value.data
          : null;
      setStats(statsData);
    } catch {
      setLogs([]);
      setStats(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEscapeKey(Boolean(selectedLog), () => {
    setSelectedLog(null);
  });

  // Compute dynamic module list strictly from database data
  const availableModules = useMemo(() => {
    if (stats?.modules && stats.modules.length > 0) {
      return stats.modules;
    }
    const set = new Set<string>();
    logs.forEach(l => {
      if (l.module) set.add(l.module);
    });
    return Array.from(set).sort();
  }, [stats, logs]);

  // Compute dynamic action list strictly from database data
  const availableActions = useMemo(() => {
    if (stats?.actions && stats.actions.length > 0) {
      return stats.actions;
    }
    const set = new Set<string>();
    logs.forEach(l => {
      if (l.action) set.add(l.action);
    });
    return Array.from(set).sort();
  }, [stats, logs]);

  // 100% Database-driven KPI metric calculations
  const totalEventsCount = stats?.total_events ?? logs.length;

  const uniqueActorsCount = useMemo(() => {
    if (stats?.unique_actors !== undefined) return stats.unique_actors;
    const actorEmails = new Set(logs.map(l => l.user_email || 'System').filter(Boolean));
    return actorEmails.size;
  }, [stats, logs]);

  const recent24hEventsCount = useMemo(() => {
    if (stats?.events_today !== undefined) return stats.events_today;
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    return logs.filter(l => {
      const t = l.created_at ? new Date(l.created_at).getTime() : 0;
      return t >= oneDayAgo;
    }).length;
  }, [stats, logs]);

  const anomalousEventsCount = useMemo(() => {
    const s = stats as (AuditLogStats & { errors?: number }) | null;
    if (s?.errors !== undefined) return s.errors;
    if (stats?.anomalous_events !== undefined) return stats.anomalous_events;
    return logs.filter(isErrorLog).length;
  }, [stats, logs]);

  // Tab counts dynamically calculated from the audit ledger
  const tabCounts = useMemo(() => {
    let clientCount = 0;
    let staffCount = 0;
    let adminCount = 0;
    let errorCount = 0;

    logs.forEach(l => {
      if (isErrorLog(l)) errorCount++;
      const cat = getLogRoleCategory(l);
      if (cat === 'client') clientCount++;
      else if (cat === 'staff') staffCount++;
      else if (cat === 'admin') adminCount++;
    });

    return {
      all: logs.length,
      errors: errorCount,
      client: stats?.client_count ?? clientCount,
      staff: stats?.staff_count ?? staffCount,
      admin: stats?.admin_count ?? adminCount,
    };
  }, [logs, stats]);

  const roleTabs = useMemo(() => [
    {
      id: 'all' as const,
      label: 'All Logs',
      count: tabCounts.all,
      icon: Layers,
      description: 'Unified database audit log across all system actors'
    },
    {
      id: 'errors' as const,
      label: 'Error Logs',
      count: tabCounts.errors,
      icon: ShieldAlert,
      description: 'Failed API calls (4xx/5xx) and unhandled server exceptions'
    },
    {
      id: 'client' as const,
      label: 'Client',
      count: tabCounts.client,
      icon: Users,
      description: 'Client & learner enrollments, assignments, sessions & activities'
    },
    {
      id: 'staff' as const,
      label: 'Staff',
      count: tabCounts.staff,
      icon: Briefcase,
      description: 'Staff & instructor grading, class hosting, courses & syllabus mutations'
    },
    {
      id: 'admin' as const,
      label: 'Admin',
      count: tabCounts.admin,
      icon: ShieldCheck,
      description: 'Administrator operations, permissions, security policies & system jobs'
    },
  ], [tabCounts]);

  // Dynamic filtering based on active role tab, search, module, and action
  const filtered = useMemo(() => {
    return logs.filter(l => {
      // 1. Filter by Active Role Tab
      if (activeRoleTab === 'errors') {
        if (!isErrorLog(l)) return false;
      } else if (activeRoleTab !== 'all') {
        const cat = getLogRoleCategory(l);
        if (cat !== activeRoleTab) return false;
      }

      // 2. Search query filter
      const q = search.toLowerCase().trim();
      const matchesSearch = !q || 
        (l.user_email || '').toLowerCase().includes(q) ||
        (l.user_name || '').toLowerCase().includes(q) ||
        (l.action || '').toLowerCase().includes(q) ||
        (l.module || '').toLowerCase().includes(q) ||
        (l.object_type || '').toLowerCase().includes(q) ||
        (l.object_id || '').toLowerCase().includes(q) ||
        (l.ip_address || '').includes(q);

      // 3. Module dropdown filter
      const matchesModule = moduleFilter === 'all' || l.module.toLowerCase() === moduleFilter.toLowerCase();

      // 4. Action dropdown filter
      const matchesAction = actionFilter === 'all' || l.action.toLowerCase() === actionFilter.toLowerCase();

      return matchesSearch && matchesModule && matchesAction;
    });
  }, [logs, activeRoleTab, search, moduleFilter, actionFilter]);

  // Dynamic pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filtered.slice(start, start + itemsPerPage);
  }, [filtered, currentPage, itemsPerPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeRoleTab, search, moduleFilter, actionFilter, itemsPerPage]);

  // Real CSV Export handler honoring active role tab and filters
  const handleExportCsv = async () => {
    setExporting(true);
    const roleSuffix = activeRoleTab !== 'all' ? `_${activeRoleTab}` : '';
    try {
      const blob = await api.exportAuditLogsCsv({
        role: activeRoleTab !== 'all' ? activeRoleTab : undefined,
        module: moduleFilter !== 'all' ? moduleFilter : undefined,
        search: search.trim() || undefined,
      });

      if (blob && blob.size > 0) {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `audit_logs${roleSuffix}_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      } else {
        generateClientCsv(filtered);
      }
    } catch {
      generateClientCsv(filtered);
    } finally {
      setExporting(false);
    }
  };

  const generateClientCsv = (dataList: AuditLogEntry[]) => {
    const headers = ['Log ID', 'Timestamp (ISO)', 'Actor Email', 'Actor Name', 'Actor Role', 'Action', 'Module', 'Target Object Type', 'Target Object ID', 'Origin IP', 'New Values Payload', 'Old Values Payload'];
    const rows = dataList.map(l => [
      l.id,
      l.created_at || l.timestamp,
      `"${(l.user_email || 'System').replace(/"/g, '""')}"`,
      `"${(l.user_name || '').replace(/"/g, '""')}"`,
      l.user_role || 'SYSTEM',
      l.action,
      l.module,
      l.object_type || '',
      l.object_id || '',
      l.ip_address,
      `"${JSON.stringify(l.new_values || {}).replace(/"/g, '""')}"`,
      `"${JSON.stringify(l.old_values || {}).replace(/"/g, '""')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `audit_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  const handleCopyPayload = (log: AuditLogEntry) => {
    const payload = JSON.stringify({
      id: log.id,
      timestamp: log.created_at || log.timestamp,
      actor: {
        email: log.user_email,
        name: log.user_name,
        role: log.user_role,
        id: log.user
      },
      action: log.action,
      module: log.module,
      target: {
        object_type: log.object_type,
        object_id: log.object_id
      },
      ip_address: log.ip_address,
      new_values: log.new_values,
      old_values: log.old_values
    }, null, 2);

    navigator.clipboard.writeText(payload);
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <AdminSectionHeader
        eyebrow="Security history"
        title="Security & activity audit logs"
        description="Immutable records of administrative operations, identity events, and system mutations."
        actions={
          <>
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              title="Refresh logs from database"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-teal-700 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exporting || logs.length === 0}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-50"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{exporting ? 'Exporting…' : 'Export CSV'}</span>
            </button>
          </>
        }
      />

      {endpointUnavailable && (
        <div role="note" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="leading-relaxed">
            The audit logs endpoint (<span className="font-mono font-semibold">/admin/audit-logs/audit-logs/</span>) is not exposed in the current backend API. Activity records cannot be loaded until this route is mounted.
          </p>
        </div>
      )}

      {/* KPI Cards (100% Database-Driven) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Events */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 shadow-2xs transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Total Events Recorded</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {loading || endpointUnavailable ? '—' : totalEventsCount.toLocaleString()}
          </p>
          <span className={`text-[11px] font-semibold mt-1 flex items-center gap-1 ${endpointUnavailable ? 'text-slate-400' : 'text-emerald-600'}`}>
            {endpointUnavailable ? 'Endpoint unavailable' : <><Check className="w-3 h-3 inline text-emerald-600" /> Database ledger active</>}
          </span>
        </div>

        {/* Distinct Actors */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 shadow-2xs transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Distinct Actors</span>
            <User className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-700 mt-1">
            {loading || endpointUnavailable ? '—' : uniqueActorsCount.toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-500 font-medium mt-1 block">
            {endpointUnavailable ? 'Endpoint unavailable' : uniqueActorsCount > 0 ? `${uniqueActorsCount} distinct accounts tracked` : 'No accounts recorded'}
          </span>
        </div>

        {/* Recent 24h Activity */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 shadow-2xs transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Activity (Past 24h)</span>
            <Clock className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-2xl font-black text-teal-700 mt-1">
            {loading || endpointUnavailable ? '—' : recent24hEventsCount.toLocaleString()}
          </p>
          <span className="text-[11px] text-teal-700 font-medium mt-1 block">
            {endpointUnavailable ? 'Endpoint unavailable' : recent24hEventsCount > 0 ? `${recent24hEventsCount} events in last 24 hours` : 'No events in last 24 hours'}
          </span>
        </div>

        {/* Anomalous / Security Events */}
        <div className="p-4 bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 shadow-2xs transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">Security Alerts</span>
            <Lock className={`w-4 h-4 ${anomalousEventsCount > 0 ? 'text-amber-500' : 'text-emerald-600'}`} />
          </div>
          <p className={`text-2xl font-black mt-1 ${anomalousEventsCount > 0 ? 'text-amber-600' : 'text-emerald-700'}`}>
            {loading || endpointUnavailable ? '—' : anomalousEventsCount.toLocaleString()}
          </p>
          <span className={`text-[11px] font-semibold mt-1 block ${endpointUnavailable ? 'text-slate-400' : anomalousEventsCount > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
            {endpointUnavailable ? 'Endpoint unavailable' : anomalousEventsCount > 0 ? `${anomalousEventsCount} alerts requiring inspection` : 'Zero intrusion alerts'}
          </span>
        </div>
      </div>

      {/* Role Navigation Tabs */}
      <div className="bg-white p-2 sm:p-2.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {roleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeRoleTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveRoleTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600/20'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 border border-transparent'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black transition-colors ${
                    isActive
                      ? 'bg-emerald-700/90 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="hidden lg:flex items-center gap-2 pr-3 text-xs text-slate-500 font-medium">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>
            {roleTabs.find(t => t.id === activeRoleTab)?.description}
          </span>
        </div>
      </div>

      {/* Dynamic Search & Filters */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 flex-wrap">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <input aria-label="Search by actor email, name, action, IP, target ID"
              type="text"
              placeholder="Search by actor email, name, action, IP, target ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none transition-colors"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            {search && (
              <button 
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Module Filter (100% Dynamic from Database) */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400 hidden sm:inline" />
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-700 outline-none hover:bg-white focus:border-emerald-500 transition-colors"
            >
              <option value="all">All Modules ({logs.length})</option>
              {availableModules.map((mod) => {
                const count = logs.filter(l => l.module.toLowerCase() === mod.toLowerCase()).length;
                return (
                  <option key={mod} value={mod}>
                    {formatModuleName(mod)} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          {/* Action Filter (100% Dynamic from Database Actions) */}
          <div className="flex items-center gap-1.5">
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-700 outline-none hover:bg-white focus:border-emerald-500 transition-colors"
            >
              <option value="all">All Actions ({logs.length})</option>
              {availableActions.map((action) => {
                const count = logs.filter(l => l.action.toLowerCase() === action.toLowerCase()).length;
                return (
                  <option key={action} value={action}>
                    {action} ({count})
                  </option>
                );
              })}
            </select>
          </div>

          {/* Active Role Filter Chip */}
          {activeRoleTab !== 'all' && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              <span>Role: <strong className="capitalize">{activeRoleTab}</strong></span>
              <button 
                onClick={() => setActiveRoleTab('all')}
                className="text-emerald-600 hover:text-emerald-900 cursor-pointer ml-0.5"
                title="Clear role filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Clear Filters & Counter */}
        <div className="flex items-center justify-between lg:justify-end gap-3 text-xs text-slate-500">
          {(search || moduleFilter !== 'all' || actionFilter !== 'all' || activeRoleTab !== 'all') && (
            <button
              onClick={() => {
                setActiveRoleTab('all');
                setSearch('');
                setModuleFilter('all');
                setActionFilter('all');
              }}
              className="text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1 hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset filters</span>
            </button>
          )}

          <div className="text-slate-600 font-medium">
            Showing <strong className="text-slate-900">{filtered.length}</strong> of {logs.length} events
            {activeRoleTab !== 'all' && (
              <span className="text-emerald-700 font-semibold ml-1">
                ({activeRoleTab.toUpperCase()})
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Logs Table & Mobile Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Mobile Cards */}
        <div className="space-y-3 p-3 lg:hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-slate-400">
              <RefreshCw className="w-6 h-6 animate-spin text-emerald-600" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-600">Loading audit records from database...</p>
            </div>
          ) : endpointUnavailable ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-slate-500">
              <Info className="w-7 h-7 text-amber-500" aria-hidden="true" />
              <p className="text-sm font-bold text-slate-700">Audit log endpoint not mounted</p>
              <p className="text-xs text-slate-500 max-w-sm">
                The current backend API is not serving JSON data for the legacy audit logs route, so no events can be displayed here.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-slate-400">
              <ShieldAlert className="w-8 h-8 text-slate-300" aria-hidden="true" />
              <p className="text-sm font-bold text-slate-700">
                {activeRoleTab === 'client'
                  ? 'No client / student audit events found'
                  : activeRoleTab === 'staff'
                  ? 'No staff / instructor audit events found'
                  : activeRoleTab === 'admin'
                  ? 'No admin or system audit events found'
                  : 'No audit events found'}
              </p>
              <p className="text-xs text-slate-500 max-w-sm">
                {search || moduleFilter !== 'all' || actionFilter !== 'all' || activeRoleTab !== 'all'
                  ? 'No events match the active search or role criteria. Try adjusting your search query or reset your filters.'
                  : 'Real platform activity logs will be recorded here automatically as users interact with the system.'}
              </p>
              {(search || moduleFilter !== 'all' || actionFilter !== 'all' || activeRoleTab !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveRoleTab('all');
                    setSearch('');
                    setModuleFilter('all');
                    setActionFilter('all');
                  }}
                  className="mt-2 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold transition-colors cursor-pointer"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            paginatedLogs.map((log) => {
              const time = formatTimestamp(log.created_at || log.timestamp);
              const actorEmail = log.user_email || 'System';
              const actorName = log.user_name || actorEmail;
              const actorInitials = actorName ? actorName.charAt(0).toUpperCase() : 'S';
              const roleCategory = getLogRoleCategory(log);

              return (
                <article
                  key={log.id}
                  className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-8 h-8 rounded-full border text-xs font-black flex items-center justify-center shrink-0 shadow-2xs ${
                        roleCategory === 'admin'
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : roleCategory === 'staff'
                          ? 'bg-teal-50 border-teal-300 text-teal-800'
                          : 'bg-sky-50 border-sky-300 text-sky-800'
                      }`}>
                        {actorInitials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="truncate text-xs font-bold text-slate-900">{actorName}</h3>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${getRoleBadgeStyle(log.user_role, roleCategory)}`}>
                            {log.user_role || (log.user ? 'USER' : 'SYSTEM')}
                          </span>
                        </div>
                        {log.user_email && (
                          <p className="truncate text-[11px] font-mono text-slate-400">{log.user_email}</p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-bold text-slate-700">{time.relative}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${getActionBadgeStyle(log.action)}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                      <span>{log.action}</span>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50/60 text-emerald-900 font-semibold text-[11px] border border-emerald-200/80">
                      {formatModuleName(log.module)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-600">
                      <Globe className="w-3 h-3 text-slate-400" aria-hidden="true" />
                      <span>{log.ip_address || '—'}</span>
                    </span>
                    {log.object_type && (
                      <span className="truncate">
                        <span className="text-slate-400">Target: </span>
                        <span className="font-semibold text-slate-700">{log.object_type}</span>
                        {log.object_id && <span className="text-emerald-700 font-bold"> #{log.object_id}</span>}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <span className="text-[11px] font-mono text-slate-400">{time.full}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedLog(log)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 shadow-2xs transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      <span>Inspect</span>
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200 text-[11px]">
              <tr>
                <th className="px-5 py-3.5">Timestamp</th>
                <th className="px-5 py-3.5">Actor Identity</th>
                <th className="px-5 py-3.5">Action & Target</th>
                <th className="px-5 py-3.5">Module</th>
                <th className="px-5 py-3.5">Origin IP</th>
                <th className="px-5 py-3.5 text-right">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center">
                    <div className="flex flex-col items-center justify-center gap-3 text-slate-400">
                      <RefreshCw className="w-6 h-6 animate-spin text-emerald-600" />
                      <p className="text-sm font-semibold text-slate-600">Loading audit records from database...</p>
                    </div>
                  </td>
                </tr>
              ) : endpointUnavailable ? (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
                      <Info className="w-7 h-7 text-amber-500" aria-hidden="true" />
                      <p className="text-sm font-bold text-slate-700">Audit log endpoint not mounted</p>
                      <p className="text-xs text-slate-500 max-w-sm">
                        The current backend API is not serving JSON data for the legacy audit logs route, so no events can be displayed here.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 text-slate-400">
                      <ShieldAlert className="w-8 h-8 text-slate-300" />
                      <p className="text-sm font-bold text-slate-700">
                        {activeRoleTab === 'client'
                          ? 'No client / student audit events found'
                          : activeRoleTab === 'staff'
                          ? 'No staff / instructor audit events found'
                          : activeRoleTab === 'admin'
                          ? 'No admin or system audit events found'
                          : 'No audit events found'}
                      </p>
                      <p className="text-xs text-slate-500 max-w-sm">
                        {search || moduleFilter !== 'all' || actionFilter !== 'all' || activeRoleTab !== 'all'
                          ? 'No events match the active search or role criteria. Try adjusting your search query or reset your filters.'
                          : 'Real platform activity logs will be recorded here automatically as users interact with the system.'}
                      </p>
                      {(search || moduleFilter !== 'all' || actionFilter !== 'all' || activeRoleTab !== 'all') && (
                        <button
                          onClick={() => {
                            setActiveRoleTab('all');
                            setSearch('');
                            setModuleFilter('all');
                            setActionFilter('all');
                          }}
                          className="mt-2 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold transition-colors cursor-pointer"
                        >
                          Clear all filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log) => {
                  const time = formatTimestamp(log.created_at || log.timestamp);
                  const actorEmail = log.user_email || 'System';
                  const actorName = log.user_name || actorEmail;
                  const actorInitials = actorName ? actorName.charAt(0).toUpperCase() : 'S';
                  const roleCategory = getLogRoleCategory(log);

                  return (
                    <tr 
                      key={log.id} 
                      className="hover:bg-emerald-50/40 transition-colors group cursor-pointer"
                      onClick={() => setSelectedLog(log)}
                    >
                      {/* Timestamp */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900 text-xs">{time.relative}</span>
                          <span className="text-[11px] text-slate-400 font-mono" title={time.full}>
                            {time.full}
                          </span>
                        </div>
                      </td>

                      {/* Actor Identity */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-full border text-xs font-black flex items-center justify-center shrink-0 shadow-2xs ${
                            roleCategory === 'admin'
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : roleCategory === 'staff'
                              ? 'bg-teal-50 border-teal-300 text-teal-800'
                              : 'bg-sky-50 border-sky-300 text-sky-800'
                          }`}>
                            {actorInitials}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 text-xs truncate max-w-[150px]">
                                {actorName}
                              </span>
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${getRoleBadgeStyle(log.user_role, roleCategory)}`}>
                                {log.user_role || (log.user ? 'USER' : 'SYSTEM')}
                              </span>
                            </div>
                            {log.user_email && (
                              <span className="text-[11px] text-slate-400 font-mono truncate max-w-[200px]">
                                {log.user_email}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Action & Target */}
                      <td className="px-5 py-4">
                        <div className="flex flex-col gap-1">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold w-fit ${getActionBadgeStyle(log.action)}`}>
                            <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                            <span>{log.action}</span>
                          </span>
                          {log.object_type && (
                            <span className="text-[11px] text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                              <span className="text-slate-400">Target:</span>
                              <span className="font-semibold text-slate-700">{log.object_type}</span>
                              {log.object_id && <span className="text-emerald-700 font-bold">#{log.object_id}</span>}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Module */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50/60 text-emerald-900 font-semibold text-[11px] border border-emerald-200/80 inline-block">
                          {formatModuleName(log.module)}
                        </span>
                      </td>

                      {/* Origin IP */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-50 border border-slate-200 text-slate-600 font-mono text-[11px]">
                          <Globe className="w-3 h-3 text-slate-400" />
                          <span>{log.ip_address || '—'}</span>
                        </span>
                      </td>

                      {/* Forensic Payload CTA */}
                      <td className="px-5 py-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 text-slate-700 hover:text-emerald-800 font-bold text-xs inline-flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Dynamic Pagination Controls */}
        {!loading && filtered.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t border-slate-200 bg-slate-50/50">
            <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
              <span>Show</span>
              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="bg-white border border-slate-200 rounded-lg px-2 py-1 font-bold text-slate-700 outline-none text-xs"
              >
                <option value={10}>10</option>
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
              <span>per page</span>
              <span className="text-slate-300">|</span>
              <span>
                Page <strong className="text-slate-900">{currentPage}</strong> of <strong className="text-slate-900">{totalPages}</strong>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 disabled:opacity-40 disabled:hover:bg-white text-xs font-bold text-slate-700 flex items-center gap-1 shadow-2xs cursor-pointer transition-all"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              <div className="flex items-center gap-1 px-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum = i + 1;
                  if (totalPages > 5 && currentPage > 3) {
                    pageNum = Math.min(currentPage - 2 + i, totalPages - (4 - i));
                  }
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        currentPage === pageNum 
                          ? 'bg-emerald-600 text-white shadow-2xs' 
                          : 'bg-white hover:bg-emerald-50 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 disabled:opacity-40 disabled:hover:bg-white text-xs font-bold text-slate-700 flex items-center gap-1 shadow-2xs cursor-pointer transition-all"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Forensic Inspection Modal */}
      {selectedLog && (
        <div 
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          onClick={() => setSelectedLog(null)}
        >
          <div
            ref={detailModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={`Audit Record ${selectedLog.id}`}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden lms-scale-in focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-slate-50/70">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shadow-2xs">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-slate-900">
                      Audit Record #{selectedLog.id}
                    </h3>
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${getActionBadgeStyle(selectedLog.action)}`}>
                      {selectedLog.action}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Recorded at {formatTimestamp(selectedLog.created_at || selectedLog.timestamp).full}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Close audit record details"
                onClick={() => setSelectedLog(null)}
                className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-slate-400 hover:text-slate-600 flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* Meta grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider">Module</span>
                  <span className="font-bold text-slate-900 mt-0.5 block">{formatModuleName(selectedLog.module)}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider">Origin IP</span>
                  <span className="font-mono font-bold text-emerald-700 mt-0.5 block">{selectedLog.ip_address || '—'}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider">Actor Role</span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="font-bold text-slate-900 block">{selectedLog.user_role || (selectedLog.user ? 'USER' : 'SYSTEM')}</span>
                    <span className="text-[10px] text-emerald-700 font-semibold uppercase">({getLogRoleCategory(selectedLog)})</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider">Target Object</span>
                  <span className="font-bold text-slate-900 mt-0.5 block break-all text-xs">
                    {selectedLog.object_type || '—'} {selectedLog.object_id ? `(${selectedLog.object_id})` : ''}
                  </span>
                </div>
              </div>

              {/* Actor details card */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-2xs flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-black text-xs flex items-center justify-center shadow-2xs">
                    {selectedLog.user_name ? selectedLog.user_name.charAt(0).toUpperCase() : (selectedLog.user_email ? selectedLog.user_email.charAt(0).toUpperCase() : 'S')}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">{selectedLog.user_name || selectedLog.user_email || 'System / Automated'}</span>
                    {selectedLog.user_email && <span className="text-[11px] text-slate-500 font-mono block">{selectedLog.user_email}</span>}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  User ID: {selectedLog.user ?? 'System'}
                </span>
              </div>

              {/* Activity Description & Structured Details */}
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-emerald-200/80 bg-emerald-50/60">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block mb-1">
                    Activity Description
                  </span>
                  <p className="text-xs font-medium text-slate-800 leading-relaxed">
                    {describeAuditRecord(selectedLog)}
                  </p>
                </div>

                {/* Request & Event Details */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Recorded Details
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {Object.keys(selectedLog.new_values || {}).length} items
                    </span>
                  </div>
                  {Object.keys(selectedLog.new_values || {}).length > 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 divide-y divide-slate-200/70">
                      {Object.entries(selectedLog.new_values || {})
                        .filter(([k]) => k !== 'description')
                        .map(([key, val]) => {
                          const isErr = key === 'error';
                          return (
                            <div
                              key={key}
                              className={`px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 ${
                                isErr ? 'bg-rose-50/70' : ''
                              }`}
                            >
                              <span className={`text-[11px] font-semibold sm:w-36 shrink-0 ${isErr ? 'text-rose-700' : 'text-slate-500'}`}>
                                {formatHumanLabel(key)}
                              </span>
                              <span className={`text-xs font-medium break-words ${isErr ? 'text-rose-800' : 'text-slate-900'}`}>
                                {formatHumanValue(key, val)}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  ) : (
                    <p className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
                      No additional details recorded for this event.
                    </p>
                  )}
                </div>

                {/* Client / Baseline Details */}
                {Object.keys(selectedLog.old_values || {}).length > 0 && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-slate-400" />
                        Client &amp; Baseline Info
                      </span>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 divide-y divide-slate-200/70">
                      {Object.entries(selectedLog.old_values || {}).map(([key, val]) => (
                        <div key={key} className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4">
                          <span className="text-[11px] font-semibold text-slate-500 sm:w-36 shrink-0">
                            {formatHumanLabel(key)}
                          </span>
                          <span className="text-xs font-medium text-slate-800 break-words">
                            {formatHumanValue(key, val)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between p-4 px-6 border-t border-slate-100 bg-slate-50/70">
              <button
                onClick={() => handleCopyPayload(selectedLog)}
                className="px-3 py-2 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-800 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              >
                {copiedPayload ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied Payload!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copy Record</span>
                  </>
                )}
              </button>

              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs transition-colors cursor-pointer shadow-2xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
