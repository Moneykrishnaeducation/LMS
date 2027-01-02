import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock3, Download, Eye, FileCheck2, FileText, Loader2, RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { apiClient } from '../../services/api';

type Proof = {
  id: number;
  student: number;
  student_name: string;
  student_email: string;
  document_type: string;
  original_filename: string;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string;
  reviewed_by_name?: string;
  reviewed_at?: string;
  created_at: string;
};

const endpoint = '/api/admin/identity-verifications/';
const errorText = (error: any) => error?.response?.data?.detail || Object.values(error?.response?.data || {}).flat().join(' ') || 'Something went wrong. Please try again.';
const formatDate = (value?: string) => value ? new Date(value).toLocaleString() : '—';

export const AdminIdentityDocuments: React.FC<{ targetStudentId?: number; compact?: boolean }> = ({ targetStudentId, compact = false }) => {
  const [items, setItems] = useState<Proof[]>([]);
  const [previews, setPreviews] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiClient.get(endpoint);
      const records: Proof[] = Array.isArray(response.data) ? response.data : response.data?.results || [];
      setItems(targetStudentId ? records.filter(item => item.student === targetStudentId) : records);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [targetStudentId]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    let active = true;
    const urls: string[] = [];
    const loadPreviews = async () => {
      const imageItems = items.filter(item => /\.(png|jpe?g|webp)$/i.test(item.original_filename || ''));
      const entries = await Promise.all(imageItems.map(async item => {
        try {
          const response = await apiClient.get(`${endpoint}${item.id}/document/`, { responseType: 'blob' });
          const url = URL.createObjectURL(response.data);
          urls.push(url);
          return [item.id, url] as const;
        } catch {
          return null;
        }
      }));
      if (active) setPreviews(Object.fromEntries(entries.filter((entry): entry is readonly [number, string] => entry !== null)));
    };
    void loadPreviews();
    return () => {
      active = false;
      urls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [items]);

  const openDocument = async (item: Proof) => {
    const preview = window.open('', '_blank');
    try {
      const response = await apiClient.get(`${endpoint}${item.id}/document/`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      if (preview) {
        preview.location.href = url;
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } else {
        URL.revokeObjectURL(url);
        setError('Please allow pop-ups to view the document.');
      }
    } catch (err) {
      preview?.close();
      setError(errorText(err));
    }
  };

  const download = async (item: Proof) => {
    try {
      const response = await apiClient.get(`${endpoint}${item.id}/document/`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = item.original_filename || `identity-document-${item.id}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(errorText(err));
    }
  };

  const review = async (item: Proof, action: 'approve' | 'reject') => {
    if (action === 'reject' && !reason.trim()) {
      setError('Enter a rejection reason.');
      return;
    }
    setBusyId(item.id);
    setError('');
    setMessage('');
    try {
      await apiClient.post(`${endpoint}${item.id}/${action}/`, action === 'reject' ? { reason: reason.trim() } : {});
      setRejectId(null);
      setReason('');
      setMessage(action === 'approve' ? 'Identity document approved.' : 'Identity document rejected.');
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = items.filter(item => item.status === 'pending').length;
  const approvedCount = items.filter(item => item.status === 'approved').length;
  const rejectedCount = items.filter(item => item.status === 'rejected').length;

  return (
    <div className="w-full space-y-4 pb-8">
      {(error || message) && (
        <div role={error ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${error ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>
          {error ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}{error || message}
        </div>
      )}

      {!compact && <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-emerald-700">Identity verification</p>
          <h1 className="mt-1 text-xl font-bold text-slate-950">Document review</h1>
          <p className="mt-1 text-sm text-slate-500">Review submitted student identity documents and update their verification status.</p>
        </div>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>}

      {!compact && <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3"><p className="text-xs text-slate-500">Pending</p><p className="mt-1 text-xl font-bold text-amber-600">{pendingCount}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3"><p className="text-xs text-slate-500">Approved</p><p className="mt-1 text-xl font-bold text-emerald-700">{approvedCount}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3"><p className="text-xs text-slate-500">Rejected</p><p className="mt-1 text-xl font-bold text-rose-600">{rejectedCount}</p></div>
      </div>}

      {loading ? (
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-white p-12"><Loader2 className="h-6 w-6 animate-spin text-emerald-700" /></div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center">
          <FileText className="mx-auto h-9 w-9 text-slate-300" />
          <h2 className="mt-3 text-sm font-bold text-slate-800">No identity documents submitted</h2>
          <p className="mt-1 text-xs text-slate-500">Student verification requests will appear here.</p>
        </div>
      ) : (
        <div className={compact ? "grid gap-3" : "grid gap-4 xl:grid-cols-2"}>
          {items.map(item => (
            <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <header className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-emerald-700"><ShieldCheck className="h-5 w-5" /></span>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-bold text-slate-900">Document verification</h2>
                    <p className="truncate text-xs text-slate-500">For {item.student_name} · ID: {item.student}</p>
                  </div>
                </div>
                <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${item.status === 'approved' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : item.status === 'rejected' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
                  {item.status === 'approved' ? <CheckCircle2 className="h-3 w-3" /> : item.status === 'rejected' ? <XCircle className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}{item.status}
                </span>
              </header>

              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div><p className="text-sm font-bold text-slate-900">ID Proof · {item.document_type.replaceAll('_', ' ')}</p><p className="mt-0.5 max-w-[270px] truncate text-xs text-slate-500">{item.original_filename}</p></div>
                  <span className="text-right text-[10px] text-slate-500">{formatDate(item.created_at)}</span>
                </div>

                <div className="relative flex h-40 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {previews[item.id] ? (
                    <img src={previews[item.id]} alt={`${item.document_type} uploaded by ${item.student_name}`} className="h-full w-full object-contain p-2" />
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-slate-400"><FileText className="h-10 w-10" /><span className="text-xs font-semibold">Document preview</span></div>
                  )}
                  <button type="button" onClick={() => void openDocument(item)} className="absolute bottom-2 right-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-[11px] font-bold text-slate-700 shadow-sm hover:bg-white"><Eye className="h-3.5 w-3.5" /> View full</button>
                </div>

                <div className="grid gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs sm:grid-cols-2">
                  <div><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Student email</p><p className="mt-0.5 break-all font-medium text-slate-700">{item.student_email}</p></div>
                  <div><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Submitted</p><p className="mt-0.5 font-medium text-slate-700">{formatDate(item.created_at)}</p></div>
                </div>

                {item.status === 'rejected' && item.rejection_reason && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">Reason: {item.rejection_reason}</p>}
                {item.reviewed_by_name && <p className="text-xs text-slate-500">Reviewed by {item.reviewed_by_name}</p>}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button type="button" onClick={() => void download(item)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Download className="h-3.5 w-3.5" /> Download</button>
                  {item.status === 'pending' && (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={busyId === item.id} onClick={() => void review(item, 'approve')} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50">{busyId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Approve</button>
                      <button type="button" disabled={busyId === item.id} onClick={() => { setRejectId(item.id); setReason(''); }} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><XCircle className="h-3.5 w-3.5" /> Reject</button>
                    </div>
                  )}
                </div>

                {rejectId === item.id && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                    <label className="block text-xs font-bold text-rose-900">Reason for rejection<textarea value={reason} onChange={event => setReason(event.target.value)} rows={2} className="mt-1.5 block w-full rounded-lg border border-rose-200 bg-white p-2 text-sm text-slate-800" placeholder="Explain what needs to be corrected" /></label>
                    <div className="mt-2 flex justify-end gap-2"><button type="button" onClick={() => setRejectId(null)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">Cancel</button><button type="button" disabled={busyId === item.id} onClick={() => void review(item, 'reject')} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Confirm rejection</button></div>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
