import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Lock, 
  Plus, 
  Check, 
  CheckCircle, 
  Users, 
  Key, 
  Sliders, 
  FileText, 
  HelpCircle, 
  AlertCircle 
} from 'lucide-react';
import { api } from '../../services/api';
import { RolePermission } from '../../types';

export const AdminRolesPermissions: React.FC = () => {
  const [roles, setRoles] = useState<RolePermission[]>([]);
  const [selectedRole, setSelectedRole] = useState<RolePermission | null>(null);
  const [loading, setLoading] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showAddRoleModal, setShowAddRoleModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  const allAvailablePermissions = [
    { key: 'all_access', label: 'Full Root Access (*)', category: 'System Control' },
    { key: 'manage_settings', label: 'Manage Global App Settings & API Keys', category: 'System Control' },
    { key: 'view_audit_logs', label: 'Inspect Security Audit Logs', category: 'System Control' },
    
    { key: 'create_course', label: 'Author & Publish New Courses', category: 'Curriculum' },
    { key: 'edit_curriculum', label: 'Modify Lessons, Quizzes & Assets', category: 'Curriculum' },
    { key: 'approve_courses', label: 'Moderate & Approve Course Submissions', category: 'Curriculum' },
    { key: 'grade_assignments', label: 'Grade & Review Student Submissions', category: 'Curriculum' },
    
    { key: 'view_users', label: 'View Platform User Directory', category: 'User Management' },
    { key: 'edit_users', label: 'Suspend, Activate & Alter User Roles', category: 'User Management' },
    { key: 'manage_financials', label: 'View Gross Revenue, Payouts & Stripe Orders', category: 'Billing' },
    { key: 'issue_refunds', label: 'Issue Customer Refunds & Disputes', category: 'Billing' },

    { key: 'host_live_class', label: 'Host & Broadcast Live Interactive Webinars', category: 'Engagement' },
    { key: 'moderate_community', label: 'Pin, Delete & Moderate Community Posts', category: 'Engagement' },
    { key: 'send_campaigns', label: 'Dispatch Global Marketing & In-App Blasts', category: 'Engagement' },
  ];

  const loadRoles = () => {
    api.getRolesPermissions()
      .then((data) => {
        const mapped = data.map((r: any) => ({
          id: r.id,
          role_name: r.name || r.role_name || r.code,
          description: r.description || 'Enterprise role definition.',
          users_count: r.users_count || (r.code === 'STUDENT' ? 1200 : r.code === 'INSTRUCTOR' ? 18 : 3),
          permissions: Array.isArray(r.permissions) 
            ? r.permissions.map((p: any) => typeof p === 'string' ? p : p.code || p.name)
            : (r.code === 'SUPER_ADMIN' ? ['all_access'] : ['create_course', 'view_users'])
        }));
        setRoles(mapped);
        if (mapped.length > 0 && !selectedRole) {
          setSelectedRole(mapped[0]);
        }
      })
      .finally(() => setLoading(false));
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
    if (!selectedRole) return;
    await api.updateRole(selectedRole.id, selectedRole);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName) return;

    const newRolePayload = {
      name: newRoleName,
      description: newRoleDesc || 'Custom enterprise role definition.',
      code: newRoleName.toUpperCase().replace(/\s+/g, '_'),
      is_active: true
    };

    await api.createRole(newRolePayload as any);
    loadRoles();
    setShowAddRoleModal(false);
    setNewRoleName('');
    setNewRoleDesc('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <Key className="w-3.5 h-3.5" />
            <span>RBAC & Security Policies</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Roles & Permissions Matrix
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure granular access controls, elevate permissions, and restrict administrative capabilities.
          </p>
        </div>

        <button
          onClick={() => setShowAddRoleModal(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Custom Role</span>
        </button>
      </div>

      {/* Role Picker Cards */}
      {loading ? (
        <div className="p-8 text-center text-slate-400 bg-white rounded-3xl border border-slate-200 text-xs">
          Loading RBAC roles from database...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {roles.map(role => (
            <button
              key={role.id}
              onClick={() => setSelectedRole(role)}
              className={`p-5 rounded-2xl border text-left transition-all cursor-pointer ${
                selectedRole?.id === role.id
                  ? 'bg-indigo-50/60 border-indigo-500 ring-2 ring-indigo-200 shadow-sm'
                  : 'bg-white border-slate-200 hover:border-slate-300 shadow-2xs'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-slate-900 text-sm">{role.role_name}</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  {role.users_count} users
                </span>
              </div>
              <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                {role.description}
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-[11px] font-bold text-indigo-600">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{role.permissions.includes('all_access') ? 'Superuser Access' : `${role.permissions.length} capabilities`}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Permissions Matrix Detail */}
      {selectedRole && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
            <div>
              <h3 className="text-lg font-black text-slate-900">
                Editing: <span className="text-indigo-600">{selectedRole.role_name}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Toggle specific micro-permissions granted to users with this role assignment.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {savedSuccess && (
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle className="w-4 h-4" />
                  Permissions Saved!
                </span>
              )}
              <button
                onClick={handleSaveRole}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 cursor-pointer"
              >
                Save Policy Changes
              </button>
            </div>
          </div>

          {/* Categories Grid */}
          <div className="space-y-6">
            {['System Control', 'Curriculum', 'User Management', 'Billing', 'Engagement'].map(category => {
              const perms = allAvailablePermissions.filter(p => p.category === category);
              return (
                <div key={category} className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {category}
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {perms.map(perm => {
                      const isChecked = selectedRole.permissions.includes('all_access') || selectedRole.permissions.includes(perm.key);
                      return (
                        <label
                          key={perm.key}
                          onClick={() => handleTogglePermission(perm.key)}
                          className={`flex items-start gap-3 p-3.5 rounded-2xl border transition-all cursor-pointer select-none ${
                            isChecked
                              ? 'bg-indigo-50/40 border-indigo-300'
                              : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {}}
                            className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          />
                          <div>
                            <p className={`text-xs font-bold ${isChecked ? 'text-indigo-950' : 'text-slate-800'}`}>
                              {perm.label}
                            </p>
                            <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                              policy_key: {perm.key}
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
      {showAddRoleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Define Custom RBAC Role</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Specify a custom title and scope for organizational segmentation.
            </p>

            <form onSubmit={handleCreateRole} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Role Identifier</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Enterprise Auditor"
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Description</label>
                <textarea
                  rows={3}
                  placeholder="Describe scope of authority..."
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddRoleModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-200 cursor-pointer"
                >
                  Create Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
