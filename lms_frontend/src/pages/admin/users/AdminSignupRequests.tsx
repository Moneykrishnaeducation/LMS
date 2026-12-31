import React, { useEffect, useState, useMemo } from 'react';
import {
  UserPlus,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Mail,
  Phone,
  Loader2,
  AlertCircle,
  Send,
  ChevronRight,
} from 'lucide-react';
import { api } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import {
  AdminModal,
  AdminSectionHeader,
  AdminToast,
  AdminToastMessage,
} from '../../../components/admin';

export interface SignupRequestRecord {
  id: number;
  full_name: string;
  email: string;
  phone_number?: string;
  requested_role: 'student' | 'staff' | string;
  message?: string;
  status: 'pending' | 'reviewing' | 'approved' | 'rejected' | string;
  review_note?: string;
  reviewed_at?: string | null;
  created_at: string;
}

export const AdminSignupRequests: React.FC = () => {
  const { role, isSuperuser } = useAuth();
  const isStaffWorkspace = role === 'staff' || role === 'instructor';
  const canManageRequests = role === 'admin' || isSuperuser;
  const [requests, setRequests] = useState<SignupRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'reviewing' | 'approved' | 'rejected'>('all');
  const [reviewTarget, setReviewTarget] = useState<{
    item: SignupRequestRecord;
    decision: 'reviewing' | 'approved' | 'rejected';
    note: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const [toast, setToast] = useState<AdminToastMessage | null>(null);

  const showToast = (next: AdminToastMessage) => {
    setToast(next);
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadRequests = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const data = await api.getSignupRequests(isStaffWorkspace);
      setRequests(data);
    } catch {
      setRequests([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, [isStaffWorkspace]);

  const handleConfirmReview = async () => {
    if (!reviewTarget || submitting) return;
    setSubmitting(true);
    try {
      const updated = await api.updateSignupRequest(reviewTarget.item.id, {
        status: reviewTarget.decision,
        review_note: reviewTarget.note.trim(),
      }, isStaffWorkspace);
      if (!updated) {
        showToast({ type: 'error', title: 'Update failed', message: 'Could not update this signup request.' });
        return;
      }
      setRequests((prev) => prev.map((r) => (r.id === reviewTarget.item.id ? { ...r, ...updated } : r)));
      showToast({
        type: 'success',
        message: `Marked ${reviewTarget.item.full_name} as ${reviewTarget.decision}.`,
      });
      setReviewTarget(null);
    } catch {
      showToast({ type: 'error', title: 'Update failed', message: 'Unable to save review decision.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendInvitation = async (request: SignupRequestRecord) => {
    if (!canManageRequests || resendingId !== null) return;
    setResendingId(request.id);
    try {
      const result = await api.resendSignupInvitation(request.id);
      showToast({ type: 'success', title: 'Invitation sent', message: result.message });
    } catch (error) {
      const data = (error as { response?: { data?: { detail?: string } } })?.response?.data;
      showToast({
        type: 'error',
        title: 'Invitation failed',
        message: data?.detail || 'Could not send the invitation. Check SMTP configuration and try again.',
      });
    } finally {
      setResendingId(null);
    }
  };

  const counts = useMemo(
    () => ({
      all: requests.length,
      pending: requests.filter((r) => r.status === 'pending').length,
      reviewing: requests.filter((r) => r.status === 'reviewing').length,
      approved: requests.filter((r) => r.status === 'approved').length,
      rejected: requests.filter((r) => r.status === 'rejected').length,
    }),
    [requests]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return `${r.full_name} ${r.email} ${r.phone_number || ''} ${r.requested_role}`.toLowerCase().includes(q);
    });
  }, [requests, search, statusFilter]);

  const statusBadge = (status: string) => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          Approved
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700">
          <XCircle className="h-3 w-3" aria-hidden="true" />
          Rejected
        </span>
      );
    }
    if (status === 'reviewing') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[10px] font-bold text-teal-800">
          <Clock className="h-3 w-3" aria-hidden="true" />
          In review
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800">
        <Clock className="h-3 w-3" aria-hidden="true" />
        Pending
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      <AdminSectionHeader
        eyebrow="Access intake"
        title="Signup requests"
        description={isStaffWorkspace ? 'Review incoming student access requests.' : 'Review incoming student and staff access requests.'}
        actions={
          <button
            type="button"
            onClick={loadRequests}
            disabled={loading}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-teal-700' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:p-4">
          <p className="text-xs text-slate-500">Total requests</p>
          <p className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">{counts.all}</p>
        </div>
        <div className="min-w-0 rounded-2xl border border-amber-200 bg-white p-3.5 shadow-2xs sm:p-4">
          <p className="text-xs font-medium text-amber-700">Pending</p>
          <p className="mt-1 text-xl font-bold text-amber-600 sm:text-2xl">{counts.pending}</p>
        </div>
        <div className="min-w-0 rounded-2xl border border-emerald-200 bg-white p-3.5 shadow-2xs sm:p-4">
          <p className="text-xs font-medium text-emerald-700">Approved</p>
          <p className="mt-1 text-xl font-bold text-emerald-700 sm:text-2xl">{counts.approved}</p>
        </div>
        <div className="min-w-0 rounded-2xl border border-rose-200 bg-white p-3.5 shadow-2xs sm:p-4">
          <p className="text-xs font-medium text-rose-700">Rejected</p>
          <p className="mt-1 text-xl font-bold text-rose-600 sm:text-2xl">{counts.rejected}</p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between sm:p-3.5">
        <div className="relative w-full min-w-0 sm:w-80">
          <label htmlFor="signup-req-search" className="sr-only">Search signup requests</label>
          <input
            id="signup-req-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, phone, or role..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-4 text-xs outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
          />
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'pending', 'reviewing', 'approved', 'rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-9 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-teal-700 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {st} ({counts[st]})
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div role="status" className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-teal-700" aria-hidden="true" />
          Loading signup requests...
        </div>
      ) : loadError ? (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-white p-10 text-center space-y-2">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-500" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-800">Could not load signup requests</p>
          <button
            type="button"
            onClick={loadRequests}
            className="inline-flex min-h-9 items-center rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-2">
          <UserPlus className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">No signup requests</p>
          <p className="text-xs text-slate-500">Incoming registration requests will appear here for review.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[11px] font-medium text-slate-500 lg:hidden">
            <span>Swipe horizontally to view all columns</span>
            <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 text-slate-400" />
          </div>

          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-3.5 py-3 sm:px-5 sm:py-3.5">Applicant</th>
                  <th className="whitespace-nowrap px-3.5 py-3 sm:px-5 sm:py-3.5">Role</th>
                  <th className="whitespace-nowrap px-3.5 py-3 sm:px-5 sm:py-3.5">Status</th>
                  <th className="whitespace-nowrap px-3.5 py-3 sm:px-5 sm:py-3.5">Submitted</th>
                  <th className="whitespace-nowrap px-3.5 py-3 text-right sm:px-5 sm:py-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filtered.map((req) => (
                  <tr key={req.id} className="align-middle hover:bg-slate-50/70">
                    <td className="px-3.5 py-3 sm:px-5 sm:py-4">
                      <p className="font-bold text-slate-900">{req.full_name}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        <Mail className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                        <span>{req.email}</span>
                        {req.phone_number && (
                          <>
                            <span aria-hidden="true">&bull;</span>
                            <Phone className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                            <span>{req.phone_number}</span>
                          </>
                        )}
                      </p>
                      {req.message && <p className="mt-1 line-clamp-1 text-[11px] text-slate-400">{req.message}</p>}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 sm:px-5 sm:py-4">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-700">
                        {req.requested_role}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 sm:px-5 sm:py-4">{statusBadge(req.status)}</td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-[11px] text-slate-500 sm:px-5 sm:py-4">
                      {new Date(req.created_at).toLocaleDateString()}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-right sm:px-5 sm:py-4">
                      <div className="inline-flex items-center gap-1.5">
                        {canManageRequests && req.status !== 'approved' && req.status !== 'rejected' && (
                          <>
                            <button
                              type="button"
                              onClick={() => setReviewTarget({ item: req, decision: 'approved', note: req.review_note || '' })}
                              className="inline-flex min-h-8 items-center rounded-lg bg-teal-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => setReviewTarget({ item: req, decision: 'rejected', note: req.review_note || '' })}
                              className="inline-flex min-h-8 items-center rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {canManageRequests && req.status === 'approved' && (
                          <button
                            type="button"
                            disabled={resendingId !== null}
                            onClick={() => handleResendInvitation(req)}
                            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                          >
                            <Send className={`h-3.5 w-3.5 ${resendingId === req.id ? 'animate-pulse' : ''}`} aria-hidden="true" />
                            {resendingId === req.id ? 'Sending...' : 'Resend invitation'}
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
      )}

      <AdminModal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        closeDisabled={submitting}
        title={
          reviewTarget?.decision === 'approved'
            ? 'Approve signup request'
            : reviewTarget?.decision === 'rejected'
              ? 'Reject signup request'
              : 'Update signup request'
        }
        description={reviewTarget ? `${reviewTarget.item.full_name} (${reviewTarget.item.email})` : undefined}
        titleId="signup-review-modal-title"
        footer={
          <>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setReviewTarget(null)}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmReview}
              className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-5 text-xs font-semibold text-white shadow-sm disabled:opacity-60 ${
                reviewTarget?.decision === 'rejected' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-teal-700 hover:bg-teal-800'
              }`}
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>{submitting ? 'Saving…' : 'Confirm decision'}</span>
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <label htmlFor="signup-review-note" className="block text-xs font-semibold text-slate-700">
            Review note (optional)
          </label>
          <textarea
            id="signup-review-note"
            rows={3}
            value={reviewTarget?.note || ''}
            onChange={(e) =>
              setReviewTarget((prev) => (prev ? { ...prev, note: e.target.value } : null))
            }
            placeholder="Add context for this decision..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
          />
        </div>
      </AdminModal>
    </div>
  );
};
