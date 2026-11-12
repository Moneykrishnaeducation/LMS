import React, { useState } from 'react';
import { 
  Award, 
  Search, 
  ExternalLink, 
  CheckCircle, 
  RotateCcw, 
  Trash2, 
  Download,
  ShieldCheck,
  Calendar
} from 'lucide-react';
import { mockCertificates } from '../../services/mockData';
import { Certificate } from '../../types';

export const AdminCertificates: React.FC = () => {
  const [certificates, setCertificates] = useState<Certificate[]>(mockCertificates);
  const [search, setSearch] = useState('');

  const filtered = certificates.filter(c => 
    c.student_name.toLowerCase().includes(search.toLowerCase()) || 
    c.course_title.toLowerCase().includes(search.toLowerCase()) ||
    c.certificate_number.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <Award className="w-3.5 h-3.5" />
            <span>Digital Credentials & Accreditation</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Issued Certificates Ledger
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Audit cryptographic credentials, verify public QR verification URLs, and validate graduate diplomas.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Credentials Issued</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{certificates.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">100% Cryptographically signed</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Graduation Honors Rate</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">94.8%</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Average cohort pass grade</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Public Verification Checks</span>
          <p className="text-2xl font-black text-purple-600 mt-1">2,840</p>
          <span className="text-[11px] text-slate-400 mt-1 block">LinkedIn & employer scans</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Revocation Rate</span>
          <p className="text-2xl font-black text-slate-900 mt-1">0.0%</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Zero fraudulent claims</span>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search certificate #, student, course..."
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
                <th className="px-6 py-3.5">Certificate Serial</th>
                <th className="px-6 py-3.5">Graduate Recipient</th>
                <th className="px-6 py-3.5">Curriculum Completed</th>
                <th className="px-6 py-3.5">Signatory Faculty</th>
                <th className="px-6 py-3.5">Grade</th>
                <th className="px-6 py-3.5">Issued Date</th>
                <th className="px-6 py-3.5 text-right">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filtered.map((cert) => (
                <tr key={cert.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4 font-mono font-bold text-indigo-700">
                    {cert.certificate_number}
                  </td>

                  <td className="px-6 py-4 font-bold text-slate-900">
                    {cert.student_name}
                  </td>

                  <td className="px-6 py-4 font-bold text-slate-800">
                    {cert.course_title}
                  </td>

                  <td className="px-6 py-4 text-slate-600">
                    {cert.instructor_name}
                  </td>

                  <td className="px-6 py-4 font-bold text-emerald-600">
                    {cert.grade_percentage}% Score
                  </td>

                  <td className="px-6 py-4 text-slate-500">
                    {new Date(cert.issue_date).toLocaleDateString()}
                  </td>

                  <td className="px-6 py-4 text-right">
                    <a
                      href={cert.verification_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold inline-flex items-center gap-1 transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Verify Public</span>
                    </a>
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
