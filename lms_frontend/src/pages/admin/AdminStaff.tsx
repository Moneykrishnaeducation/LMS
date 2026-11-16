import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, 
  Users, 
  Search, 
  Plus, 
  Mail, 
  CheckCircle2, 
  Clock, 
  Headphones, 
  ShieldCheck, 
  MoreVertical,
  Activity,
  Layers
} from 'lucide-react';
import { api } from '../../services/api';

interface StaffMember {
  id: number;
  name: string;
  email: string;
  department: 'Student Support' | 'Curriculum QA' | 'Billing & Accounts' | 'Community Moderation' | 'Platform Ops';
  role_title: string;
  avatar: string;
  status: 'active' | 'on_break' | 'offline';
  assigned_tickets: number;
  shift_hours: string;
  joined_date: string;
}

export const AdminStaff: React.FC = () => {
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const users = await api.getUsers();
        const staffUsers = users.filter(u => u.role === 'staff' || u.role === 'admin');
        const mapped: StaffMember[] = staffUsers.map(u => ({
          id: u.id,
          name: `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username,
          email: u.email,
          department: u.role === 'admin' ? 'Platform Ops' : 'Student Support',
          role_title: u.role === 'admin' ? 'Platform Administrator' : 'Staff Specialist',
          avatar: u.profile_image || '',
          status: u.is_active ? 'active' : 'offline',
          assigned_tickets: 0,
          shift_hours: '09:00 - 17:00 UTC',
          joined_date: (u.created_at || new Date().toISOString()).split('T')[0]
        }));
        setStaffList(mapped);
      } catch (err) {
        console.error('Failed to load staff list:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newStaff, setNewStaff] = useState({
    name: '',
    email: '',
    department: 'Student Support' as StaffMember['department'],
    role_title: '',
    shift_hours: '09:00 - 17:00 UTC'
  });

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaff.name || !newStaff.email) return;

    const created: StaffMember = {
      id: Date.now(),
      name: newStaff.name,
      email: newStaff.email,
      department: newStaff.department,
      role_title: newStaff.role_title || `${newStaff.department} Agent`,
      avatar: '',
      status: 'active',
      assigned_tickets: 0,
      shift_hours: newStaff.shift_hours,
      joined_date: new Date().toISOString().split('T')[0]
    };

    setStaffList([created, ...staffList]);
    setShowAddModal(false);
    setNewStaff({
      name: '',
      email: '',
      department: 'Student Support',
      role_title: '',
      shift_hours: '09:00 - 17:00 UTC'
    });
  };

  const filteredStaff = staffList.filter(s => {
    const q = (search || '').toLowerCase();
    const matchesSearch = (s.name || '').toLowerCase().includes(q) || 
                          (s.email || '').toLowerCase().includes(q) ||
                          (s.role_title || '').toLowerCase().includes(q);
    const matchesDept = deptFilter === 'all' || s.department === deptFilter;
    return matchesSearch && matchesDept;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold mb-2">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Support & Operations Staff</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Staff Directory & Assignments
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Supervise internal academic assistants, student success managers, and community moderators.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-md shadow-amber-200 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Staff Member</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Active Staff Roster</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{staffList.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">3 Departments Covered</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">On Duty Right Now</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {staffList.filter(s => s.status === 'active').length}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Active online presence</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Open Tickets Assigned</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            {staffList.reduce((acc, s) => acc + s.assigned_tickets, 0)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Avg resolution: 4.2h</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Support Satisfaction</span>
          <p className="text-2xl font-black text-amber-600 mt-1">98.4%</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">+1.2% this quarter</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search staff by name, title, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-amber-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-slate-500 font-medium">Department:</span>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-semibold text-slate-700 outline-none"
          >
            <option value="all">All Departments</option>
            <option value="Student Support">Student Support</option>
            <option value="Curriculum QA">Curriculum QA</option>
            <option value="Billing & Accounts">Billing & Accounts</option>
            <option value="Community Moderation">Community Moderation</option>
          </select>
        </div>
      </div>

      {/* Staff Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Staff Official</th>
                <th className="px-6 py-3.5">Department & Role</th>
                <th className="px-6 py-3.5">Live Status</th>
                <th className="px-6 py-3.5">Shift Window</th>
                <th className="px-6 py-3.5">Open Tickets</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredStaff.map((staff) => (
                <tr key={staff.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4 flex items-center gap-3">
                    {staff.avatar ? (
                      <img
                        src={staff.avatar}
                        alt={staff.name}
                        className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0 border border-indigo-200">
                        {(staff.name || 'S').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-slate-900 leading-tight">{staff.name}</p>
                      <p className="text-[11px] text-slate-400 font-normal mt-0.5">{staff.email}</p>
                    </div>
                  </td>

                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-800">{staff.role_title}</p>
                    <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md font-semibold mt-0.5 inline-block">
                      {staff.department}
                    </span>
                  </td>

                  <td className="px-6 py-4">
                    {staff.status === 'active' && (
                      <span className="inline-flex items-center gap-1.5 text-emerald-600 font-bold">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        On Duty
                      </span>
                    )}
                    {staff.status === 'on_break' && (
                      <span className="inline-flex items-center gap-1.5 text-amber-600 font-bold">
                        <Clock className="w-3.5 h-3.5" />
                        On Break
                      </span>
                    )}
                    {staff.status === 'offline' && (
                      <span className="inline-flex items-center gap-1.5 text-slate-400 font-bold">
                        <span className="w-2 h-2 rounded-full bg-slate-300"></span>
                        Offline
                      </span>
                    )}
                  </td>

                  <td className="px-6 py-4 text-slate-600 text-[11px] font-mono">
                    {staff.shift_hours}
                  </td>

                  <td className="px-6 py-4 font-bold text-slate-900">
                    {staff.assigned_tickets} cases
                  </td>

                  <td className="px-6 py-4 text-right space-x-2">
                    <button className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer">
                      Reassign Shift
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Staff Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Add Staff Member</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Provision internal academic support and operational accounts.
            </p>

            <form onSubmit={handleAddStaff} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Full Name</label>
                <input
                  type="text"
                  required
                  value={newStaff.name}
                  onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-amber-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Staff Email</label>
                <input
                  type="email"
                  required
                  value={newStaff.email}
                  onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-amber-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Department</label>
                <select
                  value={newStaff.department}
                  onChange={(e) => setNewStaff({ ...newStaff, department: e.target.value as StaffMember['department'] })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-amber-500 font-semibold text-slate-700"
                >
                  <option value="Student Support">Student Support</option>
                  <option value="Curriculum QA">Curriculum QA</option>
                  <option value="Billing & Accounts">Billing & Accounts</option>
                  <option value="Community Moderation">Community Moderation</option>
                  <option value="Platform Ops">Platform Ops</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Job Title</label>
                <input
                  type="text"
                  placeholder="e.g. Senior Success Lead"
                  value={newStaff.role_title}
                  onChange={(e) => setNewStaff({ ...newStaff, role_title: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-md shadow-amber-200 cursor-pointer"
                >
                  Confirm & Provision
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
