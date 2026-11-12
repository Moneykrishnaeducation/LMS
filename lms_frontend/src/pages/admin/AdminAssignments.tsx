import React, { useState } from 'react';
import { 
  CheckSquare, 
  Search, 
  Calendar, 
  Clock, 
  FileText, 
  Users, 
  CheckCircle2, 
  AlertCircle,
  ExternalLink
} from 'lucide-react';
import { mockAssignments } from '../../services/mockData';
import { Assignment } from '../../types';

export const AdminAssignments: React.FC = () => {
  const [assignments, setAssignments] = useState<Assignment[]>(mockAssignments);
  const [search, setSearch] = useState('');

  const filtered = assignments.filter(a => 
    a.title.toLowerCase().includes(search.toLowerCase()) || 
    a.course_title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Academic Performance & Submissions</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Assignments Management & Grading
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Global oversight of homework deliverables, capstone projects, instructor grading latency, and rubric adherence.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Active Assignments</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{assignments.length}</p>
          <span className="text-[11px] text-indigo-600 font-semibold mt-1 block">Across core bootcamps</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Submitted Deliverables</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {assignments.reduce((acc, a) => acc + (a.submissions_count || 120), 0)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Uploaded solutions</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Grading Turnaround</span>
          <p className="text-2xl font-black text-amber-600 mt-1">18 Hours</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Under 24h SLA target</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Average Student Score</span>
          <p className="text-2xl font-black text-purple-600 mt-1">91.4%</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Capstone benchmark</span>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search assignments by title or course..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Assignment & Capstone</th>
                <th className="px-6 py-3.5">Course Program</th>
                <th className="px-6 py-3.5">Due Deadline</th>
                <th className="px-6 py-3.5">Max Score</th>
                <th className="px-6 py-3.5">Submissions</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-900">{item.title}</p>
                    <p className="text-[11px] text-slate-400 font-normal line-clamp-1 mt-0.5">
                      {item.description}
                    </p>
                  </td>

                  <td className="px-6 py-4 font-bold text-slate-800">
                    {item.course_title}
                  </td>

                  <td className="px-6 py-4 text-slate-600">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {new Date(item.due_date).toLocaleDateString()}
                    </span>
                  </td>

                  <td className="px-6 py-4 font-mono font-bold text-slate-900">
                    {item.total_points} pts
                  </td>

                  <td className="px-6 py-4">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px] border border-emerald-200">
                      {item.submissions_count || 124} turned in
                    </span>
                  </td>

                  <td className="px-6 py-4 text-right space-x-2">
                    <button className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer">
                      Inspect Submissions
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
