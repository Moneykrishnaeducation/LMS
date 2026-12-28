import React, { useState, useEffect } from 'react';
import {
  Award,
  Search,
  ExternalLink,
  CheckCircle,
  XCircle,
  Clock,
  Check,
  X
} from 'lucide-react';
import { api } from '../../../services/api';
import { Certificate } from '../../../types';
import { AdminConfirmDialog, AdminSectionHeader, AdminToast, AdminToastMessage } from '../../../components/admin';

export const AdminCertificates: React.FC = () => {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Certificate | null>(null);
  const [toast, setToast] = useState<AdminToastMessage | null>(null);

  const showToast = (next: AdminToastMessage) => {
    setToast(next);
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadCertificates = async () => {
    try {
      const data = await api.getCertificates({ throwOnError: true });
      const mapped = data.map((c: any) => ({
        id: c.id,
        certificate_number: c.certificate_number || `CERT-${c.id}`,
        student_name: c.student_name || (c.student?.first_name ? `${c.student.first_name} ${c.student.last_name || ''}`.trim() : (c.student?.email || 'N/A')),
        course_title: c.course?.title || c.course_title || 'Untitled Course',
        instructor_name: c.instructor_name || c.course?.instructor_name || 'N/A',
        issue_date: c.issued_at || c.issue_date || new Date().toISOString(),
        verification_url: c.certificate_url || c.verification_url || '',
        grade_percentage: Number(c.grade_percentage) || 0,
        status: (c.status || 'pending') as 'pending' | 'approved' | 'rejected' | 'issued'
      }));
      setCertificates(mapped);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCertificates();
  }, []);

  const handleApprove = async (id: number) => {
    setProcessingId(id);
    try {
      await api.approveCertificate(id);
      setCertificates(prev => prev.map(c => c.id === id ? { ...c, status: 'approved' } : c));
      showToast({ type: 'success', message: 'Certificate approved and issued.' });
    } catch {
      showToast({ type: 'error', title: 'Action failed', message: 'Could not approve certificate.' });
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setProcessingId(rejectTarget.id);
    try {
      await api.rejectCertificate(rejectTarget.id);
      setCertificates(prev => prev.map(c => c.id === rejectTarget.id ? { ...c, status: 'rejected' } : c));
      showToast({ type: 'success', message: `Certificate ${rejectTarget.certificate_number} rejected.` });
      setRejectTarget(null);
    } catch {
      showToast({ type: 'error', title: 'Action failed', message: 'Could not reject certificate.' });
    } finally {
      setProcessingId(null);
    }
  };

  const pendingCount = certificates.filter(c => c.status === 'pending').length;
  const approvedCount = certificates.filter(c => c.status === 'approved' || c.status === 'issued').length;
  const rejectedCount = certificates.filter(c => c.status === 'rejected').length;

  const filtered = certificates.filter(c => {
    const q = (search || '').toLowerCase();
    const matchesSearch = 
      (c.student_name || '').toLowerCase().includes(q) || 
      (c.course_title || '').toLowerCase().includes(q) ||
      (c.certificate_number || '').toLowerCase().includes(q);

    let matchesStatus = true;
    if (statusFilter === 'pending') {
      matchesStatus = c.status === 'pending';
    } else if (statusFilter === 'approved') {
      matchesStatus = c.status === 'approved' || c.status === 'issued';
    } else if (statusFilter === 'rejected') {
      matchesStatus = c.status === 'rejected';
    }

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      {/* Header */}
      <AdminSectionHeader
        eyebrow="Digital credentials"
        title="Certificate approval ledger"
        description="Review completed coursework, approve or reject certificates, and verify issued credentials."
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setStatusFilter('all')}
          className={`p-4 bg-white rounded-2xl border transition-all cursor-pointer shadow-2xs ${
            statusFilter === 'all' ? 'border-teal-600 ring-2 ring-teal-100' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <span className="text-xs text-slate-500">Total Submissions</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{certificates.length}</p>
          <span className="text-[11px] text-slate-500 font-medium mt-1 block">All completed course records</span>
        </div>

        <div
          onClick={() => setStatusFilter('pending')}
          className={`p-4 bg-white rounded-2xl border transition-all cursor-pointer shadow-2xs ${
            statusFilter === 'pending' ? 'border-amber-500 ring-2 ring-amber-100 bg-amber-50/20' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs text-amber-700 font-bold">Pending Review</span>
            {pendingCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500" aria-hidden="true"></span>
            )}
          </div>
          <p className="text-2xl font-bold text-amber-600 mt-1">{pendingCount}</p>
          <span className="text-[11px] text-amber-700/80 font-medium mt-1 block">Requires admin action</span>
        </div>

        <div 
          onClick={() => setStatusFilter('approved')}
          className={`p-4 bg-white rounded-2xl border transition-all cursor-pointer shadow-2xs ${
            statusFilter === 'approved' ? 'border-emerald-500 ring-2 ring-emerald-100 bg-emerald-50/20' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <span className="text-xs text-emerald-700 font-bold">Approved & Issued</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{approvedCount}</p>
          <span className="text-[11px] text-emerald-700/80 font-semibold mt-1 block">Visible on student portal</span>
        </div>

        <div 
          onClick={() => setStatusFilter('rejected')}
          className={`p-4 bg-white rounded-2xl border transition-all cursor-pointer shadow-2xs ${
            statusFilter === 'rejected' ? 'border-rose-500 ring-2 ring-rose-100 bg-rose-50/20' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <span className="text-xs text-rose-700 font-bold">Rejected</span>
          <p className="text-2xl font-black text-rose-600 mt-1">{rejectedCount}</p>
          <span className="text-[11px] text-rose-700/80 font-semibold mt-1 block">Hidden from student portal</span>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            All ({certificates.length})
          </button>
          <button
            onClick={() => setStatusFilter('pending')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'pending'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Pending ({pendingCount})</span>
          </button>
          <button
            onClick={() => setStatusFilter('approved')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'approved'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200'
            }`}
          >
            <CheckCircle className="w-3.5 h-3.5" />
            <span>Approved ({approvedCount})</span>
          </button>
          <button
            onClick={() => setStatusFilter('rejected')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              statusFilter === 'rejected'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200'
            }`}
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>Rejected ({rejectedCount})</span>
          </button>
        </div>

        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search certificate #, student, course..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Mobile Cards */}
        <div className="space-y-3 p-3 lg:hidden">
          {loading ? (
            <p className="py-8 text-center text-xs text-slate-400">Loading certificate records...</p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No certificates found matching criteria.</p>
          ) : (
            filtered.map((cert) => {
              const isPending = cert.status === 'pending';
              const isApproved = cert.status === 'approved' || cert.status === 'issued';
              const isRejected = cert.status === 'rejected';
              const isProcessing = processingId === cert.id;
              return (
                <article key={cert.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-teal-800">{cert.certificate_number}</p>
                      <h3 className="truncate text-sm font-bold text-slate-900">{cert.student_name}</h3>
                    </div>
                    {isPending && <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">Pending</span>}
                    {isApproved && <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">Approved</span>}
                    {isRejected && <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">Rejected</span>}
                  </div>
                  <p className="truncate text-xs font-medium text-slate-700">{cert.course_title}</p>
                  <p className="text-[11px] text-slate-500">
                    {cert.grade_percentage || 100}% &bull; {cert.issue_date ? new Date(cert.issue_date).toLocaleDateString() : '—'}
                  </p>
                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2.5">
                    {!isApproved && (
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleApprove(cert.id)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" /> {isRejected ? 'Re-Approve' : 'Approve'}
                      </button>
                    )}
                    {!isRejected && (
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => setRejectTarget(cert)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" /> {isApproved ? 'Revoke' : 'Reject'}
                      </button>
                    )}
                    {isApproved && (
                      <a
                        href={cert.verification_url || `/certificates/verify/${cert.certificate_number}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-teal-50 px-3 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Verify
                      </a>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Certificate Serial</th>
                <th className="px-6 py-3.5">Graduate Recipient</th>
                <th className="px-6 py-3.5">Curriculum Completed</th>
                <th className="px-6 py-3.5">Score</th>
                <th className="px-6 py-3.5">Approval Status</th>
                <th className="px-6 py-3.5">Submission Date</th>
                <th className="px-6 py-3.5 text-right">Admin Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">Loading certificate records from database...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">No certificates found matching criteria.</td>
                </tr>
              ) : (
                filtered.map((cert) => {
                  const isPending = cert.status === 'pending';
                  const isApproved = cert.status === 'approved' || cert.status === 'issued';
                  const isRejected = cert.status === 'rejected';
                  const isProcessing = processingId === cert.id;

                  return (
                    <tr key={cert.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-6 py-4 font-mono font-bold text-teal-800">
                        {cert.certificate_number}
                      </td>

                      <td className="px-6 py-4">
                        <p className="font-bold text-slate-900">{cert.student_name}</p>
                        <p className="text-[11px] text-slate-400">{cert.instructor_name}</p>
                      </td>

                      <td className="px-6 py-4 font-bold text-slate-800 max-w-xs truncate">
                        {cert.course_title}
                      </td>

                      <td className="px-6 py-4 font-bold text-emerald-600">
                        {cert.grade_percentage || 100}%
                      </td>

                      <td className="px-6 py-4">
                        {isPending && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <Clock className="w-3 h-3 text-amber-600" />
                            <span>Pending Review</span>
                          </span>
                        )}
                        {isApproved && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <CheckCircle className="w-3 h-3 text-emerald-600" />
                            <span>Approved & Issued</span>
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                            <XCircle className="w-3 h-3 text-rose-600" />
                            <span>Rejected</span>
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-slate-500 text-[11px]">
                        {cert.issue_date ? new Date(cert.issue_date).toLocaleDateString() : '—'}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {isPending && (
                            <>
                              <button
                                onClick={() => handleApprove(cert.id)}
                                disabled={isProcessing}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
                                title="Approve & Publish to Student"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectTarget(cert)}
                                disabled={isProcessing}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                                title="Reject Certificate"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </>
                          )}

                          {isApproved && (
                            <>
                              <button
                                type="button"
                                onClick={() => setRejectTarget(cert)}
                                disabled={isProcessing}
                                className="px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                title="Revoke / Reject Certificate"
                              >
                                Revoke
                              </button>
                              <a
                                href={cert.verification_url || `/certificates/verify/${cert.certificate_number}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-[11px] inline-flex items-center gap-1 transition-colors"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Verify</span>
                              </a>
                            </>
                          )}

                          {isRejected && (
                            <button
                              onClick={() => handleApprove(cert.id)}
                              disabled={isProcessing}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
                              title="Re-approve Certificate"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Re-Approve</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      <AdminConfirmDialog
        open={Boolean(rejectTarget)}
        title="Reject certificate?"
        description={`Certificate ${rejectTarget?.certificate_number || ''} for ${rejectTarget?.student_name || 'this student'} will be hidden from the student portal.`}
        confirmLabel="Reject certificate"
        loading={Boolean(rejectTarget && processingId === rejectTarget.id)}
        onCancel={() => setRejectTarget(null)}
        onConfirm={handleConfirmReject}
        titleId="reject-cert-confirm-title"
      />
    </div>
  );
};
