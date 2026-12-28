import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Plus,
  CheckCircle,
  Key,
  AlertCircle,
  Info,
  Loader2,
} from 'lucide-react';
import { api, apiClient } from '../../../services/api';
import { RolePermission } from '../../../types';
import { AdminModal, AdminSectionHeader, AdminToast, AdminToastMessage } from '../../../components/admin';

const isHtmlFallbackResponse = (res: { data: unknown; headers?: any }): boolean => {
  const headerVal =
    typeof res.headers?.get === 'function'
      ? res.headers.get('content-type')
      : res.headers?.['content-type'] ?? res.headers?.['Content-Type'];
  const contentType = String(headerVal ?? '').toLowerCase();
  return contentType.includes('text/html') || typeof res.data === 'string';
};

export const AdminRolesPermissions: React.FC = () => {
  const [roles, setRoles] = useState<RolePermission[]>([]);
  const [selectedRole, setSelectedRole] = useState<RolePermission | null>(null);
  const [loading, setLoading] = useState(true);
  const [endpointUnavailable, setEndpointUnavailable] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [toast, setToast] = useState<AdminToastMessage | null>(null);
  const [showAddRoleModal, setShowAddRoleModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  const showToast = (next: AdminToastMessage) => {
    setToast(next);
    window.setTimeout(() => setToast(null), 4000);
  };

  // Permission codes mirror seed_admin_operations_permissions.py. Privileged
  // root access is deliberately not a toggle in this screen.
  const allAvailablePermissions = [
    { key: 'admin_operations.dashboard.read', label: 'View Admin Operations dashboard', category: 'System Control' },
    { key: 'staff.dashboard.read', label: 'View Staff workspace dashboard', category: 'Operations' },
    { key: 'registration_requests.read', label: 'View registration requests', category: 'User Management' },
    { key: 'registration_requests.update', label: 'Update registration requests', category: 'User Management' },
    { key: 'registration_requests.delete', label: 'Delete registration requests', category: 'User Management' },
    { key: 'registration_requests.approve', label: 'Approve or reject registration requests', category: 'User Management' },
    { key: 'kyc.read', label: 'View KYC submissions and history', category: 'User Management' },
    { key: 'kyc.review', label: 'Review KYC submissions', category: 'User Management' },
    { key: 'email_provisioning.read', label: 'View official mailbox requests', category: 'Operations' },
    { key: 'email_provisioning.create', label: 'Create mailbox requests', category: 'Operations' },
    { key: 'email_provisioning.update', label: 'Update mailbox requests', category: 'Operations' },
    { key: 'email_provisioning.delete', label: 'Delete mailbox requests', category: 'Operations' },
    { key: 'email_provisioning.approve', label: 'Approve mailbox requests', category: 'Operations' },
    { key: 'email_provisioning.provision', label: 'Mark mailbox as provisioned', category: 'Operations' },
    { key: 'referrals.read', label: 'View referrals', category: 'Engagement' },
    { key: 'referrals.create', label: 'Create referrals', category: 'Engagement' },
    { key: 'referrals.update', label: 'Update referral attribution and status', category: 'Engagement' },
    { key: 'referrals.delete', label: 'Delete referrals', category: 'Engagement' },
    { key: 'batches.read', label: 'View course batches and schedules', category: 'Curriculum' },
    { key: 'batches.create', label: 'Create course batches', category: 'Curriculum' },
    { key: 'batches.update', label: 'Update batches, schedules and enrolments', category: 'Curriculum' },
    { key: 'batches.delete', label: 'Delete course batches', category: 'Curriculum' },
    { key: 'videos.read', label: 'View video assets and categories', category: 'Curriculum' },
    { key: 'videos.create', label: 'Create video assets and categories', category: 'Curriculum' },
    { key: 'videos.update', label: 'Update video assets and categories', category: 'Curriculum' },
    { key: 'videos.delete', label: 'Delete video assets and categories', category: 'Curriculum' },
    { key: 'course_requests.read', label: 'View student course requests', category: 'Curriculum' },
    { key: 'course_requests.review', label: 'Review student course requests', category: 'Curriculum' },
    { key: 'quizzes.read', label: 'View and monitor quizzes', category: 'Curriculum' },
    { key: 'quizzes.manage', label: 'Create and manage quizzes', category: 'Curriculum' },
    { key: 'rewards.award', label: 'Award verified stars', category: 'Engagement' },
    { key: 'rewards.tiers.read', label: 'View reward tiers', category: 'Engagement' },
    { key: 'rewards.tiers.manage', label: 'Manage reward tiers', category: 'Engagement' },
    { key: 'quizzes.rewards.manage', label: 'Configure quiz star rewards', category: 'Engagement' },
  ];

  const loadRoles = async () => {
    setLoading(true);
    setEndpointUnavailable(false);
    try {
      const res = await apiClient.get('/roles-permissions/roles/');
      if (isHtmlFallbackResponse(res)) {
        setRoles([]);
        setSelectedRole(null);
        setEndpointUnavailable(true);
        return;
      }
      const raw = res.data;
      const data = Array.isArray(raw)
        ? raw.filter((item: any) => item != null && typeof item === 'object')
        : raw && typeof raw === 'object' && Array.isArray(raw.results)
          ? raw.results.filter((item: any) => item != null && typeof item === 'object')
          : [];
      const mapped = data.map((r: any) => ({
        id: r.id,
        role_name: r.name || r.role_name || r.code,
        description: r.description || 'System access role definition.',
        users_count: r.users_count || 0,
        permissions: Array.isArray(r.permissions)
          ? r.permissions.map((p: any) => typeof p === 'string' ? p : p.code || p.name)
          : (r.code === 'SUPER_ADMIN' ? ['all_access'] : [])
      }));
      setRoles(mapped);
      if (mapped.length > 0 && !selectedRole) {
        setSelectedRole(mapped[0]);
      }
    } catch (err: any) {
      setRoles([]);
      if (err?.response?.status === 404) {
        setEndpointUnavailable(true);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoles();
  }, []);

  const handleTogglePermission = (permKey: string) => {
    if (!selectedRole) return;
    const exists = selectedRole.permissions.includes(permKey);
    const updatedPerms = exists 
      ? selectedRole.permissions.filter(p => p !== permKey)
      : [...selectedRole.permissions, permKey];
    const updated = { ...selectedRole, permissions: updatedPerms };
    setSelectedRole(updated);
    setRoles(prev => prev.map(r => r.id === updated.id ? updated : r));
  };

  const handleSaveRole = async () => {
    if (!selectedRole || saving) return;
    setSaving(true);
    try {
      const result = await api.updateRole(selectedRole.id, selectedRole);
      if (!result) {
        setSavedSuccess(false);
        showToast({ type: 'error', title: 'Save failed', message: 'Could not update role permissions. Please try again.' });
        return;
      }
      setSavedSuccess(true);
      showToast({ type: 'success', message: `Saved permissions for ${selectedRole.role_name}.` });
      window.setTimeout(() => setSavedSuccess(false), 3000);
    } catch {
      setSavedSuccess(false);
      showToast({ type: 'error', title: 'Save failed', message: 'Unable to save role permissions.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim() || creating) return;

    setCreating(true);
    try {
      const newRolePayload = {
        name: newRoleName.trim(),
        description: newRoleDesc.trim() || 'Custom enterprise role definition.',
        code: newRoleName.trim().toUpperCase().replace(/\s+/g, '_'),
        is_active: true,
      };
      const created = await api.createRole(newRolePayload as any);
      if (!created) {
        showToast({ type: 'error', title: 'Create failed', message: 'Could not create this role. Check that its name is unique.' });
        return;
      }
      loadRoles();
      setShowAddRoleModal(false);
      setNewRoleName('');
      setNewRoleDesc('');
      showToast({ type: 'success', message: `Role "${newRolePayload.name}" created.` });
    } catch {
      showToast({ type: 'error', title: 'Create failed', message: 'Unable to create custom role.' });
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      {/* Header */}
      <AdminSectionHeader
        eyebrow="RBAC & security policies"
        title="Roles & permissions matrix"
        description="Configure granular access controls and restrict administrative capabilities."
        actions={
          <button
            type="button"
            onClick={() => setShowAddRoleModal(true)}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create custom role</span>
          </button>
        }
      />

      {endpointUnavailable && (
        <div role="note" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="leading-relaxed">
            The roles &amp; permissions endpoint (<span className="font-mono font-semibold">/roles-permissions/roles/</span>) is not exposed in the current backend API. Custom RBAC roles and permission grants cannot be loaded or updated until this route is mounted.
          </p>
        </div>
      )}

      {/* Role Picker Cards */}
      {loading ? (
        <div role="status" className="p-8 text-center text-slate-500 bg-white rounded-2xl border border-slate-200 text-xs">
          Loading RBAC roles from database...
        </div>
      ) : endpointUnavailable ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 space-y-2">
          <Info className="w-7 h-7 mx-auto text-amber-500" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">Roles &amp; permissions endpoint not mounted</p>
          <p className="text-xs text-slate-500">The current backend API does not expose the legacy RBAC roles route.</p>
        </div>
      ) : roles.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 space-y-2">
          <AlertCircle className="w-8 h-8 mx-auto text-slate-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">No roles found</p>
          <p className="text-xs text-slate-500">Create a custom role or check your permissions seed data.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {roles.map(role => (
            <button
              type="button"
              key={role.id}
              onClick={() => setSelectedRole(role)}
              aria-pressed={selectedRole?.id === role.id}
              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                selectedRole?.id === role.id
                  ? 'bg-teal-50/70 border-teal-500 ring-2 ring-teal-100 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-slate-300 shadow-2xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-bold text-slate-900 text-sm">{role.role_name}</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                  {role.users_count} users
                </span>
              </div>
              <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                {role.description}
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-teal-800">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{role.permissions.includes('all_access') ? 'Superuser Access' : `${role.permissions.length} capabilities`}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Permissions Matrix Detail */}
      {selectedRole && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Key className="w-4 h-4 text-teal-700" aria-hidden="true" />
                <span>Editing: <span className="text-teal-800">{selectedRole.role_name}</span></span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Toggle specific micro-permissions granted to users with this role assignment.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {savedSuccess && (
                <span role="status" className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                  <CheckCircle className="w-4 h-4" aria-hidden="true" />
                  Saved
                </span>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveRole}
                className="inline-flex min-h-10 items-center gap-2 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>{saving ? 'Saving…' : 'Save policy changes'}</span>
              </button>
            </div>
          </div>

          {/* Categories Grid */}
          <div className="space-y-6">
            {['System Control', 'Curriculum', 'User Management', 'Operations', 'Engagement'].map(category => {
              const perms = allAvailablePermissions.filter(p => p.category === category);
              return (
                <div key={category} className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {category}
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {perms.map(perm => {
                      const hasAllAccess = selectedRole.permissions.includes('all_access');
                      const isChecked = hasAllAccess || selectedRole.permissions.includes(perm.key);
                      const checkboxId = `perm-${perm.key}`;
                      return (
                        <label
                          key={perm.key}
                          htmlFor={checkboxId}
                          className={`flex items-start gap-3 p-3.5 rounded-2xl border transition-all select-none ${
                            hasAllAccess ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'
                          } ${
                            isChecked
                              ? 'bg-teal-50/50 border-teal-300'
                              : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            id={checkboxId}
                            type="checkbox"
                            checked={isChecked}
                            disabled={hasAllAccess}
                            onChange={() => handleTogglePermission(perm.key)}
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 accent-teal-700 focus:ring-teal-600 disabled:cursor-not-allowed"
                          />
                          <div className="min-w-0">
                            <p className={`text-xs font-bold ${isChecked ? 'text-teal-950' : 'text-slate-800'}`}>
                              {perm.label}
                            </p>
                            <p className="text-[10px] text-slate-500 mt-0.5 font-mono break-all">
                              {perm.key}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Role Modal */}
      <AdminModal
        open={showAddRoleModal}
        onClose={() => setShowAddRoleModal(false)}
        closeDisabled={creating}
        title="Define custom RBAC role"
        description="Specify a custom title and scope for organizational segmentation."
        titleId="add-role-modal-title"
        footer={
          <>
            <button
              type="button"
              disabled={creating}
              onClick={() => setShowAddRoleModal(false)}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="create-role-form"
              disabled={creating || !newRoleName.trim()}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
            >
              {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>{creating ? 'Creating…' : 'Create role'}</span>
            </button>
          </>
        }
      >
        <form id="create-role-form" onSubmit={handleCreateRole} className="space-y-4">
          <div>
            <label htmlFor="new-role-name" className="text-xs font-semibold text-slate-700">Role name</label>
            <input
              id="new-role-name"
              type="text"
              required
              placeholder="e.g. Enterprise Auditor"
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div>
            <label htmlFor="new-role-desc" className="text-xs font-semibold text-slate-700">Description</label>
            <textarea
              id="new-role-desc"
              rows={3}
              placeholder="Describe scope of authority..."
              value={newRoleDesc}
              onChange={(e) => setNewRoleDesc(e.target.value)}
              className="w-full mt-1.5 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
        </form>
      </AdminModal>
    </div>
  );
};
