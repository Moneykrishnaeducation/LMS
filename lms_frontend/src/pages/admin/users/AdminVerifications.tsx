import React, { useEffect, useState } from 'react';
import { 
  ShieldCheck, 
  ShieldAlert, 
  FileText, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertTriangle, 
  Eye, 
  Search, 
  Filter, 
  Calendar, 
  MapPin, 
  User as UserIcon, 
  Mail, 
  ExternalLink,
  RefreshCw,
  Check,
  X,
  FileCheck2,
  FileQuestion,
  Info,
  ChevronRight
} from 'lucide-react';
import { api, apiClient } from '../../../services/api';
import { StudentVerification, VerificationStatus } from '../../../types';
import { AdminSectionHeader, AdminToast, AdminToastMessage } from '../../../components/admin';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { useFocusTrap } from '../../../hooks/useFocusTrap';

const isHtmlFallbackResponse = (res: { data: unknown; headers?: any }): boolean => {
  const headerVal =
    typeof res.headers?.get === 'function'
      ? res.headers.get('content-type')
      : res.headers?.['content-type'] ?? res.headers?.['Content-Type'];
  const contentType = String(headerVal ?? '').toLowerCase();
  return contentType.includes('text/html') || typeof res.data === 'string';
};

export const AdminVerifications: React.FC = () => {
  const [requests, setRequests] = useState<StudentVerification[]>([]);
  const [loading, setLoading] = useState(true);
  const [endpointUnavailable, setEndpointUnavailable] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  // Modals state
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    type: string;
    url: string;
    filename: string;
    studentName: string;
  } | null>(null);

  const [approveModal, setApproveModal] = useState<{
    item: StudentVerification;
    adminNotes: string;
  } | null>(null);

  const [rejectModal, setRejectModal] = useState<{
    item: StudentVerification;
    reason: string;
    customReason: string;
    adminNotes: string;
  } | null>(null);

  const [toastMessage, setToastMessage] = useState<AdminToastMessage | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ message: text, type });
    window.setTimeout(() => setToastMessage(null), 4000);
  };

  const loadRequests = async () => {
    setLoading(true);
    setEndpointUnavailable(false);
    try {
      const res = await apiClient.get('/admin/kyc-submissions/');
      if (isHtmlFallbackResponse(res)) {
        setRequests([]);
        setEndpointUnavailable(true);
        return;
      }
      const raw = res.data;
      const data: StudentVerification[] = Array.isArray(raw)
        ? raw.filter((item): item is StudentVerification => item != null && typeof item === 'object')
        : raw && typeof raw === 'object' && Array.isArray(raw.results)
          ? raw.results.filter((item: any): item is StudentVerification => item != null && typeof item === 'object')
          : [];
      setRequests(data);
    } catch (err: any) {
      if (err?.response?.status === 404) {
        setRequests([]);
        setEndpointUnavailable(true);
      } else {
        showToast('Failed to load verification requests', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  useEscapeKey(Boolean(previewDoc || approveModal || rejectModal), () => {
    if (actionLoading !== null) return;
    setPreviewDoc(null);
    setApproveModal(null);
    setRejectModal(null);
  });

  const previewModalRef = useFocusTrap<HTMLDivElement>(Boolean(previewDoc));
  const approveModalRef = useFocusTrap<HTMLDivElement>(Boolean(approveModal));
  const rejectModalRef = useFocusTrap<HTMLDivElement>(Boolean(rejectModal));

  const handleApproveConfirm = async () => {
    if (!approveModal) return;
    const { item, adminNotes } = approveModal;
    setActionLoading(item.id);
    try {
      const updated = await api.approveVerificationRequest(item.id, adminNotes);
      if (updated) {
        setRequests(prev => prev.map(r => r.id === item.id ? { ...r, ...updated, status: 'approved' } : r));
        showToast(`Verification for ${item.user_name || item.user_email} approved successfully!`);
      }
    } catch {
      showToast('Error approving verification request', 'error');
    } finally {
      setActionLoading(null);
      setApproveModal(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectModal) return;
    const { item, reason, customReason, adminNotes } = rejectModal;
    const finalReason = reason === 'Other' ? (customReason || 'Uploaded documents do not meet verification criteria.') : (customReason ? `${reason}: ${customReason}` : reason);
    
    if (!finalReason.trim()) {
      showToast('Please provide a reason for rejection.', 'error');
      return;
    }

    setActionLoading(item.id);
    try {
      const updated = await api.rejectVerificationRequest(item.id, finalReason, adminNotes);
      if (updated) {
        setRequests(prev => prev.map(r => r.id === item.id ? { ...r, ...updated, status: 'rejected', rejection_reason: finalReason } : r));
        showToast(`Verification for ${item.user_name || item.user_email} marked as rejected.`, 'error');
      }
    } catch {
      showToast('Error rejecting verification request', 'error');
    } finally {
      setActionLoading(null);
      setRejectModal(null);
    }
  };

  // Filter and search
  const filteredRequests = requests.filter((r) => {
    const q = (search || '').toLowerCase();
    const matchesSearch = 
      (r.user_name || '').toLowerCase().includes(q) ||
      (r.user_email || '').toLowerCase().includes(q) ||
      (r.id_proof_number || '').toLowerCase().includes(q) ||
      (r.residential_address || '').toLowerCase().includes(q) ||
      (r.city || '').toLowerCase().includes(q);

    const matchesStatus = 
      statusFilter === 'all' || 
      r.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const pendingCount = requests.filter(r => r.status === 'pending').length;
  const approvedCount = requests.filter(r => r.status === 'approved').length;
  const rejectedCount = requests.filter(r => r.status === 'rejected').length;

  const quickRejectionReasons = [
    'Document image is blurry or illegible',
    'Document has expired or is invalid',
    'Name on ID does not match student account profile',
    'Address proof must be issued within the last 3 months',
    'Corner or edges cut off; please upload full document scan',
    'Other'
  ];

  return (
    <div className="w-full space-y-6 pb-16">
      {/* Toast Alert */}
      <AdminToast toast={toastMessage} onDismiss={() => setToastMessage(null)} />

      {/* Header */}
      <AdminSectionHeader
        eyebrow="KYC compliance"
        title="Identity & address verifications"
        description="Review student-uploaded ID and address proofs to approve or reject verification requests."
        actions={
          <button
            type="button"
            onClick={loadRequests}
            disabled={loading}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh queue</span>
          </button>
        }
      />

      {/* Metrics Banner */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Submissions</p>
            <p className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">{requests.length}</p>
          </div>
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center font-bold shrink-0">
            <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-amber-200 shadow-2xs bg-gradient-to-br from-white to-amber-50/40 flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
              <span>Pending Review</span>
              {pendingCount > 0 && <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0"></span>}
            </p>
            <p className="text-xl sm:text-2xl font-black text-amber-900 mt-0.5">{pendingCount}</p>
          </div>
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold shrink-0">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-emerald-200 shadow-2xs bg-gradient-to-br from-white to-emerald-50/40 flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Approved & Verified</p>
            <p className="text-xl sm:text-2xl font-black text-emerald-900 mt-0.5">{approvedCount}</p>
          </div>
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold shrink-0">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-rose-200 shadow-2xs bg-gradient-to-br from-white to-rose-50/40 flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-bold text-rose-700 uppercase tracking-wider">Rejected Requests</p>
            <p className="text-xl sm:text-2xl font-black text-rose-900 mt-0.5">{rejectedCount}</p>
          </div>
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-bold shrink-0">
            <XCircle className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full lg:w-96 relative">
          <input aria-label="Search name, email, ID, or address"
            type="text"
            placeholder="Search name, email, ID, or address..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-start lg:justify-end gap-2 w-full lg:w-auto">
          <span className="text-[11px] sm:text-xs text-slate-500 font-semibold sm:font-medium shrink-0">Filter Status:</span>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
            {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold capitalize transition-all cursor-pointer whitespace-nowrap text-center ${
                  statusFilter === st
                    ? st === 'pending'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : st === 'approved'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : st === 'rejected'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-teal-700 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {st === 'all' ? 'All Requests' : st === 'pending' ? `Pending (${pendingCount})` : st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Requests List */}
      {endpointUnavailable && (
        <div role="note" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="leading-relaxed">
            The KYC verification endpoint is not exposed by the current backend API. Use the{' '}
            <a href="/admin/users?tab=signup-requests" className="font-bold underline hover:text-amber-950">
              Signup Requests
            </a>{' '}
            tab to review live incoming access requests.
          </p>
        </div>
      )}
      {loading ? (
        <div className="p-10 sm:p-16 text-center bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs">
          <RefreshCw className="w-8 h-8 text-teal-600 animate-spin mx-auto mb-3" />
          <p className="text-xs font-bold text-slate-700">Loading student verification queue...</p>
        </div>
      ) : endpointUnavailable ? (
        <div className="p-10 sm:p-16 text-center bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs space-y-2">
          <Info className="w-7 h-7 mx-auto text-amber-500" aria-hidden="true" />
          <h3 className="text-sm font-bold text-slate-800">KYC verification endpoint not mounted</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            The current backend API does not expose the legacy KYC verification route.
          </p>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="p-10 sm:p-16 text-center bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs">
          <FileQuestion className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-800">No verification requests found</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            {statusFilter !== 'all' 
              ? `There are no requests matching the "${statusFilter}" filter criteria.` 
              : 'When students upload their ID proof and address proof from Student Settings, they will appear here for administrator review.'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Table View */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs md:hidden">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[11px] font-medium text-slate-500">
              <span>Swipe horizontally to view all columns</span>
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[960px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-600">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-2.5">Student</th>
                    <th className="whitespace-nowrap px-3 py-2.5">Status</th>
                    <th className="whitespace-nowrap px-3 py-2.5">ID Proof</th>
                    <th className="whitespace-nowrap px-3 py-2.5">Address Proof</th>
                    <th className="whitespace-nowrap px-3 py-2.5">Submitted</th>
                    <th className="whitespace-nowrap px-3 py-2.5">Notes</th>
                    <th className="whitespace-nowrap px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredRequests.map((req) => (
                    <tr key={req.id} className="align-middle hover:bg-slate-50/70">
                      <td className="px-3 py-3">
                        <div className="flex min-w-[175px] items-center gap-2.5">
                          {req.user_avatar ? (
                            <img
                              src={req.user_avatar}
                              alt={req.user_name || 'Student'}
                              className="h-8 w-8 shrink-0 rounded-xl border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-teal-100 text-xs font-black text-teal-800">
                              {(req.user_name || req.user_email || 'S').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="max-w-[160px] truncate font-bold text-slate-900">{req.user_name || req.user_email || '—'}</p>
                            <p className="max-w-[160px] truncate text-[11px] text-slate-500">{req.user_email}</p>
                            <p className="mt-0.5 font-mono text-[10px] font-semibold text-slate-500">UID #{req.user}</p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        {req.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-800">
                            <Clock className="h-3 w-3 text-amber-600" />
                            Pending
                          </span>
                        ) : req.status === 'approved' ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                            Approved
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-100 px-2.5 py-1 text-[10px] font-bold text-rose-800">
                            <XCircle className="h-3 w-3 text-rose-600" />
                            Rejected
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="min-w-[160px] space-y-1">
                          <span className="inline-flex rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase text-teal-800">
                            {req.id_proof_type_display || req.id_proof_type.replace('_', ' ')}
                          </span>
                          <p className="font-mono text-[11px] font-semibold text-slate-800">{req.id_proof_number || '—'}</p>
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({
                              title: 'ID Proof Document',
                              type: req.id_proof_type_display || req.id_proof_type,
                              url: req.id_proof_file_url || req.id_proof_url || '',
                              filename: req.id_proof_name || '',
                              studentName: req.user_name || req.user_email || '—'
                            })}
                            className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-bold text-teal-800 hover:bg-teal-50"
                          >
                            <Eye className="h-3 w-3" />
                            Inspect
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="min-w-[175px] space-y-1">
                          <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                            {req.address_proof_type_display || req.address_proof_type.replace('_', ' ')}
                          </span>
                          <p className="max-w-[190px] truncate text-[11px] text-slate-700" title={[req.residential_address, req.city, req.state, req.country, req.postal_code].filter(Boolean).join(', ')}>
                            {req.residential_address ? `${req.residential_address}${req.city ? `, ${req.city}` : ''}` : '—'}
                          </p>
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({
                              title: 'Address Proof Document',
                              type: req.address_proof_type_display || req.address_proof_type,
                              url: req.address_proof_file_url || req.address_proof_url || '',
                              filename: req.address_proof_name || '',
                              studentName: req.user_name || req.user_email || '—'
                            })}
                            className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-bold text-emerald-700 hover:bg-emerald-50"
                          >
                            <Eye className="h-3 w-3" />
                            Inspect
                          </button>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-[11px] text-slate-500">
                        <p>{new Date(req.submitted_at).toLocaleDateString()}</p>
                        <p className="text-[10px] text-slate-400">{new Date(req.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="max-w-[160px] truncate text-[11px] text-slate-600" title={req.rejection_reason || req.admin_notes || ''}>
                          {req.rejection_reason || req.admin_notes || '—'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {req.status === 'pending' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setRejectModal({
                                  item: req,
                                  reason: quickRejectionReasons[0],
                                  customReason: '',
                                  adminNotes: ''
                                })}
                                disabled={actionLoading === req.id}
                                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                              >
                                <X className="h-3 w-3" />
                                Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => setApproveModal({ item: req, adminNotes: '' })}
                                disabled={actionLoading === req.id}
                                className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                <Check className="h-3 w-3" />
                                Approve
                              </button>
                            </>
                          ) : req.status === 'rejected' ? (
                            <button
                              type="button"
                              onClick={() => setApproveModal({ item: req, adminNotes: '' })}
                              className="inline-flex min-h-8 items-center rounded-lg bg-slate-100 px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                            >
                              Re-evaluate
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setRejectModal({
                                item: req,
                                reason: 'Other',
                                customReason: 'Revocation of verification status by admin.',
                                adminNotes: ''
                              })}
                              className="inline-flex min-h-8 items-center rounded-lg bg-slate-100 px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Desktop Cards View */}
          <div className="hidden space-y-4 md:block">
          {filteredRequests.map((req) => (
            <div
              key={req.id}
              className={`bg-white rounded-2xl sm:rounded-3xl border transition-all shadow-2xs overflow-hidden ${
                req.status === 'pending'
                  ? 'border-amber-300 ring-1 ring-amber-100 hover:shadow-md'
                  : req.status === 'approved'
                  ? 'border-emerald-200 hover:shadow-sm'
                  : 'border-slate-200'
              }`}
            >
              {/* Request Header Bar */}
              <div className="p-4 sm:p-6 bg-slate-50/70 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  {req.user_avatar ? (
                    <img
                      src={req.user_avatar}
                      alt={req.user_name || 'Student'}
                      className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-teal-100 text-teal-800 font-black text-sm flex items-center justify-center shrink-0 border border-teal-200">
                      {(req.user_name || req.user_email || 'S').charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-extrabold text-slate-900 text-sm truncate">{req.user_name || req.user_email || '—'}</h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-200/70 text-slate-700 shrink-0">
                        UID #{req.user}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 font-normal mt-0.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-2 gap-y-0.5">
                      <span className="truncate max-w-full">{req.user_email}</span>
                      <span className="hidden sm:inline">•</span>
                      <span className="flex items-center gap-1 text-[11px]">
                        <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>Submitted: {new Date(req.submitted_at).toLocaleDateString()} at {new Date(req.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status and Action Buttons */}
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-start lg:justify-end gap-2.5 w-full lg:w-auto shrink-0">
                  {/* Status Badge */}
                  {req.status === 'pending' ? (
                    <span className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black bg-amber-100 text-amber-800 border border-amber-300">
                      <Clock className="w-3.5 h-3.5 animate-pulse text-amber-600 shrink-0" />
                      <span>Pending Admin Review</span>
                    </span>
                  ) : req.status === 'approved' ? (
                    <span className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Approved & Verified</span>
                    </span>
                  ) : (
                    <span className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black bg-rose-100 text-rose-800 border border-rose-300">
                      <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>Rejected</span>
                    </span>
                  )}

                  {/* Actions */}
                  {req.status === 'pending' ? (
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <button
                        onClick={() => setRejectModal({
                          item: req,
                          reason: quickRejectionReasons[0],
                          customReason: '',
                          adminNotes: ''
                        })}
                        disabled={actionLoading === req.id}
                        className="flex-1 sm:flex-none justify-center px-3.5 py-2 sm:py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>

                      <button
                        onClick={() => setApproveModal({ item: req, adminNotes: '' })}
                        disabled={actionLoading === req.id}
                        className="flex-1 sm:flex-none justify-center px-4 py-2 sm:py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-200 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve Verification</span>
                      </button>
                    </div>
                  ) : req.status === 'rejected' ? (
                    <button
                      onClick={() => setApproveModal({ item: req, adminNotes: '' })}
                      className="w-full sm:w-auto text-center px-3 py-2 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Re-evaluate & Approve
                    </button>
                  ) : (
                    <button
                      onClick={() => setRejectModal({
                        item: req,
                        reason: 'Other',
                        customReason: 'Revocation of verification status by admin.',
                        adminNotes: ''
                      })}
                      className="w-full sm:w-auto text-center px-3 py-2 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Revoke Verification
                    </button>
                  )}
                </div>
              </div>

              {/* Request Documents Grid */}
              <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                {/* ID Proof Card */}
                <div className="bg-slate-50 p-3.5 sm:p-4 rounded-2xl border border-slate-200 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex flex-col items-start sm:flex-row sm:items-center sm:justify-between md:flex-col md:items-start xl:flex-row xl:items-center xl:justify-between gap-2 pb-2.5 border-b border-slate-200">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-xs shrink-0">
                          1
                        </span>
                        <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wide">
                          ID Proof Document
                        </h4>
                      </div>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 uppercase leading-snug max-w-full break-words">
                        {req.id_proof_type_display || req.id_proof_type.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="mt-3 space-y-2 text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-0.5 sm:gap-4 text-slate-600">
                        <span className="text-[11px] sm:text-xs text-slate-400 shrink-0">ID / Document Number:</span>
                        <span className="font-mono font-bold text-slate-800 sm:text-right break-all">{req.id_proof_number || '—'}</span>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-4 text-slate-600">
                        <span className="text-[11px] sm:text-xs text-slate-400 shrink-0">Document Filename:</span>
                        <span className="font-medium text-slate-700 truncate sm:text-right flex-1 min-w-0" title={req.id_proof_name || ''}>{req.id_proof_name || '—'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Thumbnail / Action */}
                  <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center text-slate-400">
                        {req.id_proof_file_url || req.id_proof_url ? (
                          <img
                            src={req.id_proof_file_url || req.id_proof_url}
                            alt="ID Preview"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              // If image fails to load, fallback icon
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <FileText className="w-5 h-5 text-teal-600" />
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 font-medium truncate min-w-0" title={req.id_proof_name || ''}>
                        {req.id_proof_name || req.id_proof_type_display || req.id_proof_type?.replace(/_/g, ' ') || 'ID Document'}
                      </span>
                    </div>

                    <button
                      onClick={() => setPreviewDoc({
                        title: 'ID Proof Document',
                        type: req.id_proof_type_display || req.id_proof_type,
                        url: req.id_proof_file_url || req.id_proof_url || '',
                        filename: req.id_proof_name || '',
                        studentName: req.user_name || req.user_email || '—'
                      })}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-teal-50 text-teal-800 border border-slate-200 hover:border-teal-300 text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap ml-auto transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect Document</span>
                    </button>
                  </div>
                </div>

                {/* Address Proof Card */}
                <div className="bg-slate-50 p-3.5 sm:p-4 rounded-2xl border border-slate-200 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex flex-col items-start sm:flex-row sm:items-center sm:justify-between md:flex-col md:items-start xl:flex-row xl:items-center xl:justify-between gap-2 pb-2.5 border-b border-slate-200">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
                          2
                        </span>
                        <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wide">
                          Address Proof Document
                        </h4>
                      </div>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase leading-snug max-w-full break-words">
                        {req.address_proof_type_display || req.address_proof_type.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="mt-3 space-y-2 text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-0.5 sm:gap-4 text-slate-600">
                        <span className="text-[11px] sm:text-xs text-slate-400 shrink-0">Residential Address:</span>
                        <span className="font-medium text-slate-800 sm:text-right flex-1 min-w-0 break-words">
                          {req.residential_address ? (
                            <>
                              {req.residential_address}
                              {req.city && `, ${req.city}`}
                              {req.state && `, ${req.state}`}
                              {req.country && `, ${req.country}`}
                              {req.postal_code && ` (${req.postal_code})`}
                            </>
                          ) : (
                            '—'
                          )}
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-4 text-slate-600">
                        <span className="text-[11px] sm:text-xs text-slate-400 shrink-0">Document Filename:</span>
                        <span className="font-medium text-slate-700 truncate sm:text-right flex-1 min-w-0" title={req.address_proof_name || ''}>{req.address_proof_name || '—'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Thumbnail / Action */}
                  <div className="mt-4 pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center text-slate-400">
                        {req.address_proof_file_url || req.address_proof_url ? (
                          <img
                            src={req.address_proof_file_url || req.address_proof_url}
                            alt="Address Preview"
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <FileText className="w-5 h-5 text-emerald-500" />
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 font-medium truncate min-w-0" title={req.address_proof_name || ''}>
                        {req.address_proof_name || req.address_proof_type_display || req.address_proof_type?.replace(/_/g, ' ') || 'Address Document'}
                      </span>
                    </div>

                    <button
                      onClick={() => setPreviewDoc({
                        title: 'Address Proof Document',
                        type: req.address_proof_type_display || req.address_proof_type,
                        url: req.address_proof_file_url || req.address_proof_url || '',
                        filename: req.address_proof_name || '',
                        studentName: req.user_name || req.user_email || '—'
                      })}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-slate-200 hover:border-emerald-300 text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap ml-auto transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect Document</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Feedback / Review Notes Display */}
              {(req.rejection_reason || req.admin_notes) && (
                <div className="px-4 pb-4 sm:px-6 sm:pb-6">
                  {req.rejection_reason && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">Rejection Reason Provided to Student:</p>
                        <p className="mt-0.5 text-rose-700 break-words">{req.rejection_reason}</p>
                      </div>
                    </div>
                  )}

                  {req.admin_notes && !req.rejection_reason && (
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">Admin Verification Notes:</p>
                        <p className="mt-0.5 text-emerald-700 break-words">{req.admin_notes}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          </div>
        </>
      )}

      {/* Document Inspector / Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPreviewDoc(null);
            }
          }}
        >
          <div
            ref={previewModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={previewDoc.title}
            className="bg-white rounded-2xl sm:rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50">
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-slate-900 text-sm">{previewDoc.title}</h3>
                <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                  Student: {previewDoc.studentName} • File: {previewDoc.filename}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close document preview"
                onClick={() => setPreviewDoc(null)}
                className="w-8 h-8 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-600 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1 flex flex-col items-center justify-center bg-slate-100/60">
              {previewDoc.url && (previewDoc.url.startsWith('data:image') || previewDoc.url.startsWith('blob:') || previewDoc.url.startsWith('/media/') || previewDoc.url.includes('.jpg') || previewDoc.url.includes('.png') || previewDoc.url.includes('.webp') || previewDoc.url.includes('.jpeg')) ? (
                <div className="relative rounded-2xl overflow-hidden border border-slate-300 shadow-md max-h-[500px]">
                  <img
                    src={previewDoc.url}
                    alt={previewDoc.title}
                    className="max-h-[500px] w-auto object-contain rounded-2xl"
                  />
                </div>
              ) : (
                <div className="p-8 sm:p-12 text-center text-slate-400">
                  <FileText className="w-16 h-16 mx-auto mb-2 text-teal-600" />
                  <p className="text-xs font-bold text-slate-700 break-all">{previewDoc.filename || 'Document File'}</p>
                  <p className="text-[11px] text-slate-400 mt-1">Uploaded document record on file</p>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white text-xs">
              <span className="text-slate-400 font-medium truncate">{previewDoc.type || 'Document File'}</span>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 sm:px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in Fullscreen</span>
                </a>
                <button
                  onClick={() => setPreviewDoc(null)}
                  className="px-3.5 sm:px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold cursor-pointer"
                >
                  Done Reviewing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Approve Confirmation Modal */}
      {approveModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && actionLoading === null) {
              setApproveModal(null);
            }
          }}
        >
          <div
            ref={approveModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Approve student verification"
            className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-5"
          >
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900">Approve Student Verification?</h3>
              <p className="text-xs text-slate-500 mt-1">
                This will mark <span className="font-bold text-slate-800">{approveModal.item.user_name || approveModal.item.user_email}</span> as a fully verified student and award them the Verified Learner accreditation.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-700 uppercase">Admin Approval Notes (Optional)</label>
              <textarea
                value={approveModal.adminNotes}
                onChange={(e) => setApproveModal({ ...approveModal, adminNotes: e.target.value })}
                rows={2}
                placeholder="Enter optional administrative approval notes or internal remarks..."
                className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3 pt-2">
              <button
                type="button"
                onClick={() => setApproveModal(null)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApproveConfirm}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Confirm Approval</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && actionLoading === null) {
              setRejectModal(null);
            }
          }}
        >
          <div
            ref={rejectModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Reject verification request"
            className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-8 max-w-lg w-full shadow-2xl border border-slate-100 space-y-5"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900">Reject Verification Request</h3>
              <p className="text-xs text-slate-500 mt-1">
                Please provide actionable feedback explaining why the submitted documents were rejected. The student will be prompted to re-upload according to your instructions.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Select Primary Reason</label>
                <select
                  value={rejectModal.reason}
                  onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })}
                  className="w-full mt-1 px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-rose-500 font-medium"
                >
                  {quickRejectionReasons.map((r, i) => (
                    <option key={i} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Specific Feedback / Instructions for Student</label>
                <textarea
                  value={rejectModal.customReason}
                  onChange={(e) => setRejectModal({ ...rejectModal, customReason: e.target.value })}
                  rows={3}
                  placeholder="Enter actionable feedback for the student explaining why the document was rejected and what to re-upload..."
                  className="w-full mt-1 px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-rose-500"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRejectConfirm}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Send Rejection Feedback</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};