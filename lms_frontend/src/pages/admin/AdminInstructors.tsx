import React, { useState, useEffect } from 'react';
import { 
  GraduationCap, 
  Search, 
  Plus, 
  CheckCircle, 
  Star, 
  DollarSign, 
  BookOpen, 
  Users, 
  ExternalLink,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import { api } from '../../services/api';

interface InstructorRecord {
  id: number;
  name: string;
  email: string;
  title: string;
  avatar: string;
  courses_count: number;
  students_count: number;
  rating: number;
  revenue_share: number; // e.g. 70 for 70%
  total_earned: number;
  pending_payout: number;
  status: 'verified' | 'pending' | 'suspended';
  joined_at: string;
}

export const AdminInstructors: React.FC = () => {
  const [instructors, setInstructors] = useState<InstructorRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [users, courses] = await Promise.all([
          api.getUsers(),
          api.getCourses()
        ]);
        const instructorUsers = users.filter(u => u.role === 'instructor' || u.role === 'staff' || u.role === 'admin');
        const mapped: InstructorRecord[] = instructorUsers.map(u => {
          const userFullName = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username;
          const userCourses = courses.filter(c => 
            c.instructor_id === u.id || 
            c.instructor_name === userFullName || 
            c.instructor_name === u.username
          );
          const studentsTotal = userCourses.reduce((sum, c) => sum + (c.students_count || 0), 0);
          const ratingSum = userCourses.reduce((sum, c) => sum + Number(c.rating || 0), 0);
          const avgRating = userCourses.length > 0 ? Number((ratingSum / userCourses.length).toFixed(1)) : 0;

          return {
            id: u.id,
            name: userFullName,
            email: u.email,
            title: u.role === 'admin' ? 'Administrator' : 'Instructor',
            avatar: u.profile_image || '',
            courses_count: userCourses.length,
            students_count: studentsTotal,
            rating: avgRating,
            revenue_share: 70,
            total_earned: 0,
            pending_payout: 0,
            status: u.is_active ? 'verified' : 'suspended',
            joined_at: (u.created_at || new Date().toISOString()).split('T')[0]
          };
        });
        setInstructors(mapped);
      } catch (err) {
        console.error('Failed to load instructors:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [newInstructor, setNewInstructor] = useState({
    name: '',
    email: '',
    title: '',
    revenue_share: 70
  });

  const handleToggleStatus = (id: number) => {
    setInstructors(prev => prev.map(inst => {
      if (inst.id === id) {
        const nextStatus = inst.status === 'verified' ? 'suspended' : 'verified';
        return { ...inst, status: nextStatus };
      }
      return inst;
    }));
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInstructor.name || !newInstructor.email) return;

    const created: InstructorRecord = {
      id: Date.now(),
      name: newInstructor.name,
      email: newInstructor.email,
      title: newInstructor.title || 'Platform Instructor',
      avatar: '',
      courses_count: 0,
      students_count: 0,
      rating: 5.0,
      revenue_share: newInstructor.revenue_share,
      total_earned: 0,
      pending_payout: 0,
      status: 'verified',
      joined_at: new Date().toISOString().split('T')[0]
    };

    setInstructors([created, ...instructors]);
    setShowInviteModal(false);
    setNewInstructor({ name: '', email: '', title: '', revenue_share: 70 });
  };

  const filtered = (instructors || []).filter(inst => {
    if (!inst) return false;
    const q = (search || '').toLowerCase();
    const matchesSearch = (inst.name || '').toLowerCase().includes(q) || 
                          (inst.email || '').toLowerCase().includes(q) ||
                          (inst.title || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || inst.status === statusFilter;
    return Boolean(matchesSearch && matchesStatus);
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Faculty & Creators</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Instructor Management
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Oversee course creators, verify teaching credentials, manage revenue splits, and track faculty payouts.
          </p>
        </div>

        <button
          onClick={() => setShowInviteModal(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Invite Instructor</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Faculty</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{instructors.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            {instructors.filter(i => i.status === 'verified').length} Verified Partners
          </span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Courses Authored</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            {instructors.reduce((acc, i) => acc + i.courses_count, 0)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Active on catalog</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Pending Faculty Payouts</span>
          <p className="text-2xl font-black text-amber-600 mt-1">
            ${instructors.reduce((acc, i) => acc + i.pending_payout, 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Scheduled for 15th</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Average Student Rating</span>
          <p className="text-2xl font-black text-purple-600 mt-1 flex items-center gap-1">
            <span>4.85</span>
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">High educator benchmark</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search instructor by name, expertise, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-slate-500 font-medium">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-semibold text-slate-700 outline-none"
          >
            <option value="all">All Instructors</option>
            <option value="verified">Verified Only</option>
            <option value="pending">Pending Vetting</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </div>

      {/* Instructors Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Instructor</th>
                <th className="px-6 py-3.5">Metrics</th>
                <th className="px-6 py-3.5">Rev Split</th>
                <th className="px-6 py-3.5">Total Paid / Pending</th>
                <th className="px-6 py-3.5">Vetting Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filtered.map((inst) => (
                <tr key={inst.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4 flex items-center gap-3">
                    {inst.avatar ? (
                      <img
                        src={inst.avatar}
                        alt={inst.name}
                        className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0 border border-indigo-200">
                        {(inst.name || 'I').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-slate-900 leading-tight">{inst.name}</p>
                      <p className="text-[11px] text-slate-500">{inst.title}</p>
                      <p className="text-[10px] text-slate-400 font-normal">{inst.email}</p>
                    </div>
                  </td>

                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3 text-slate-600">
                      <span className="flex items-center gap-1 font-bold">
                        <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                        {inst.courses_count}
                      </span>
                      <span className="flex items-center gap-1 font-bold">
                        <Users className="w-3.5 h-3.5 text-emerald-500" />
                        {inst.students_count}
                      </span>
                      <span className="flex items-center gap-1 font-bold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        {inst.rating}
                      </span>
                    </div>
                  </td>

                  <td className="px-6 py-4">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-black text-[11px]">
                      {inst.revenue_share}% / {100 - inst.revenue_share}%
                    </span>
                  </td>

                  <td className="px-6 py-4">
                    <p className="font-black text-slate-900">${inst.total_earned.toLocaleString()}</p>
                    <p className="text-[11px] text-amber-600 font-semibold mt-0.5">
                      ${inst.pending_payout.toLocaleString()} pending
                    </p>
                  </td>

                  <td className="px-6 py-4">
                    {inst.status === 'verified' && (
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                        <ShieldCheck className="w-4 h-4" />
                        Verified Faculty
                      </span>
                    )}
                    {inst.status === 'pending' && (
                      <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
                        <AlertTriangle className="w-4 h-4" />
                        Pending Vetting
                      </span>
                    )}
                    {inst.status === 'suspended' && (
                      <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
                        Suspended
                      </span>
                    )}
                  </td>

                  <td className="px-6 py-4 text-right space-x-2">
                    <button
                      onClick={() => handleToggleStatus(inst.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        inst.status === 'verified'
                          ? 'bg-rose-50 hover:bg-rose-100 text-rose-600'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-600'
                      }`}
                    >
                      {inst.status === 'verified' ? 'Suspend' : 'Verify'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Invite Faculty Member</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Send an invitation link with instructor curriculum authoring privileges.
            </p>

            <form onSubmit={handleInvite} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Instructor Name</label>
                <input
                  type="text"
                  required
                  value={newInstructor.name}
                  onChange={(e) => setNewInstructor({ ...newInstructor, name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Email Address</label>
                <input
                  type="email"
                  required
                  value={newInstructor.email}
                  onChange={(e) => setNewInstructor({ ...newInstructor, email: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Professional Title / Credentials</label>
                <input
                  type="text"
                  placeholder="e.g. Senior Machine Learning Engineer"
                  value={newInstructor.title}
                  onChange={(e) => setNewInstructor({ ...newInstructor, title: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Contracted Revenue Share (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={newInstructor.revenue_share}
                  onChange={(e) => setNewInstructor({ ...newInstructor, revenue_share: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-mono font-bold"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-200 cursor-pointer"
                >
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
