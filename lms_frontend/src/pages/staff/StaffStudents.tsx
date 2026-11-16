import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Search, Mail, MessageSquare, CheckCircle2, BookOpen } from 'lucide-react';
import { api } from '../../services/api';
import { StaffStudent } from '../../types';

export const StaffStudents: React.FC = () => {
  const [students, setStudents] = useState<StaffStudent[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await api.getStaffStudents();
      setStudents(data);
      setLoading(false);
    };
    load();
  }, []);

  const filtered = students.filter(s => {
    const name = (s.name || '').toLowerCase();
    const email = (s.email || '').toLowerCase();
    const query = (search || '').toLowerCase();
    return name.includes(query) || email.includes(query);
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-2">
            <Users className="w-3.5 h-3.5" />
            <span>Learner Directory</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Enrolled Student Roster
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track student progress, study milestones, and engage directly with your learners.
          </p>
        </div>

        <div className="w-full sm:w-72 relative">
          <input
            type="text"
            placeholder="Search students..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-indigo-500 outline-none shadow-2xs"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Roster Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">Loading student roster...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3.5">Student</th>
                  <th className="px-6 py-3.5">Enrolled Courses</th>
                  <th className="px-6 py-3.5">Avg. Progress</th>
                  <th className="px-6 py-3.5">Last Active</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Direct Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-400">No students found matching criteria.</td>
                  </tr>
                ) : (
                  filtered.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4 flex items-center gap-3">
                      {student.avatar ? (
                        <img
                          src={student.avatar}
                          alt={student.name || 'Student'}
                          className="w-9 h-9 rounded-full object-cover ring-1 ring-slate-200"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-700 font-bold flex items-center justify-center">
                          {student.name?.[0] || 'S'}
                        </div>
                      )}
                      <div>
                        <p className="font-bold text-slate-900">{student.name || 'Student'}</p>
                        <p className="text-[11px] text-slate-400">{student.email || '—'}</p>
                      </div>
                    </td>
                    <td className="px-6 py-4 max-w-xs">
                      <div className="space-y-0.5">
                        {(student.enrolled_courses || []).length > 0 ? (
                          (student.enrolled_courses || []).map((c, i) => (
                            <p key={i} className="text-[11px] text-slate-700 truncate">• {c}</p>
                          ))
                        ) : (
                          <p className="text-[11px] text-slate-400 italic">No courses enrolled</p>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1 w-28">
                        <span className="font-bold text-indigo-600 text-[11px]">{student.progress_average ?? 0}%</span>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 to-indigo-600 rounded-full"
                            style={{ width: `${student.progress_average ?? 0}%` }}
                          ></div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-500 text-[11px]">
                      {student.last_active || 'Active'}
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                        {student.status || 'active'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        to="/staff/messages"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-bold hover:bg-indigo-100 transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Message</span>
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
