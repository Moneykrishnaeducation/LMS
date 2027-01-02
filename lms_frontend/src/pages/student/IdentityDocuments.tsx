import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock3, Download, FileCheck2, FileText, Loader2, RefreshCw, ShieldCheck, UploadCloud, XCircle } from 'lucide-react';
import { apiClient } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

type Proof = {
  id: number; student: number; student_name: string; student_email: string;
  document_type: string; original_filename: string; status: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string; reviewed_by_name?: string; reviewed_at?: string; created_at: string;
};
const documentTypes = [
  ['aadhaar', 'Aadhaar card'], ['pan', 'PAN card'], ['passport', 'Passport'],
  ['driving_licence', 'Driving licence'], ['voter_id', 'Voter ID'], ['other', 'Other'],
];
const endpoint = (role: string) => role === 'admin' ? '/api/admin/identity-verifications/' : role === 'staff' || role === 'instructor' ? '/api/staff/identity-verifications/' : '/api/student/identity-verifications/';
const errorText = (error: any) => error?.response?.data?.detail || Object.values(error?.response?.data || {}).flat().join(' ') || 'Something went wrong. Please try again.';
const formatDate = (value?: string) => value ? new Date(value).toLocaleString() : '—';



export const StudentIdentityDocuments: React.FC = () => {
  const { role } = useAuth();
  const [items, setItems] = useState<Proof[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [documentType, setDocumentType] = useState('aadhaar');
  const [file, setFile] = useState<File | null>(null);
  const [studentId, setStudentId] = useState('');
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const isAdmin = role === 'admin';
  const isStaff = role === 'staff' || role === 'instructor';
  const base = endpoint(role || 'student');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await apiClient.get(base);
      const records = Array.isArray(response.data) ? response.data : response.data?.results || [];
      setItems(records);
    } catch (err) { setError(errorText(err)); }
    finally { setLoading(false); }
  }, [base]);
  useEffect(() => { void load(); }, [load]);

  const upload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) { setError('Choose a document before submitting.'); return; }
    if (file.size > 10 * 1024 * 1024) { setError('The file must be 10 MB or smaller.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const body = new FormData();
      body.append('document_type', documentType);
      body.append('document', file);
      if ((isStaff || isAdmin) && studentId.trim()) body.append('student', studentId.trim());
      await apiClient.post(base, body, { headers: { 'Content-Type': 'multipart/form-data' } });
      setFile(null); setStudentId('');
      const input = document.getElementById('identity-proof-file') as HTMLInputElement | null;
      if (input) input.value = '';
      setMessage(isAdmin ? 'Identity document uploaded for the student. It is pending review.' : 'Identity document submitted successfully.');
      await load();
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  const review = async (item: Proof, action: 'approve' | 'reject') => {
    if (action === 'reject' && !reason.trim()) { setError('Enter a rejection reason.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      await apiClient.post(`${base}${item.id}/${action}/`, action === 'reject' ? { reason: reason.trim() } : {});
      setRejectId(null); setReason('');
      setMessage(action === 'approve' ? 'Document approved.' : 'Document rejected.');
      await load();
    } catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };

  const download = async (item: Proof) => {
    setError('');
    try {
      const response = await apiClient.get(`${base}${item.id}/document/`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = item.original_filename || `identity-document-${item.id}`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
    } catch (err) { setError(errorText(err)); }
  };

  const viewDocument = async (item: Proof) => {
    setError('');
    const previewWindow = window.open('', '_blank');
    try {
      const response = await apiClient.get(`${base}${item.id}/document/`, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      if (previewWindow) {
        previewWindow.location.href = url;
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } else {
        URL.revokeObjectURL(url);
        setError('Allow pop-ups to preview this document, or use Download file.');
      }
    } catch (err) {
      previewWindow?.close();
      setError(errorText(err));
    }
  };

  const approvedCount = items.filter(item => item.status === 'approved').length;
  const pendingCount = items.filter(item => item.status === 'pending').length;
  const rejectedCount = items.filter(item => item.status === 'rejected').length;
  const currentStatus = approvedCount ? 'Verified' : pendingCount ? 'Under review' : rejectedCount ? 'Action required' : 'Not submitted';
  const canSubmit = pendingCount === 0;

  return <div className="w-full max-w-none space-y-6 pb-10">
    {(error || message) && <div role={error ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-2xl border p-4 text-sm ${error ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{error ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}{error || message}</div>}

    {true && (
      <form onSubmit={upload} className="mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck className="h-5 w-5" /></span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-950">{isAdmin ? 'Review identity document' : 'Identity document verification'}</h2>
              <p className="mt-0.5 truncate text-xs text-slate-500">{isAdmin ? 'Upload a document for the selected student.' : 'Upload a valid government-issued identity document.'}</p>
            </div>
          </div>
          {items.length > 0 && <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-800"><Clock3 className="h-3 w-3" /> {pendingCount ? 'Pending review' : approvedCount ? 'Verified' : 'Submitted'}</span>}
        </div>
        <div className="space-y-4 p-4 sm:p-5">
          {(isStaff || isAdmin) && <label className="block text-xs font-bold text-slate-700">Student account ID<input value={studentId} onChange={e => setStudentId(e.target.value)} required inputMode="numeric" className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100" placeholder="Enter student account ID" /></label>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-sm font-bold text-slate-900">ID Proof</p><p className="mt-0.5 text-xs text-slate-500">Upload a valid government-issued ID.</p></div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-600"><FileCheck2 className="h-3 w-3" /> Required</span>
          </div>
          <label htmlFor="identity-proof-file" className="group flex min-h-[112px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-emerald-300 bg-emerald-50/30 px-4 py-5 text-center transition hover:border-emerald-500 hover:bg-emerald-50">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-100 bg-white text-emerald-700"><UploadCloud className="h-5 w-5" /></span>
            <span className="mt-2 text-sm font-bold text-slate-900">{file ? file.name : 'Select ID proof'}</span>
            <span className="mt-1 text-[11px] text-slate-500">{file ? `${(file.size / (1024 * 1024)).toFixed(2)} MB · Ready to upload` : 'JPG, PNG or PDF · up to 10 MB'}</span>
            <input id="identity-proof-file" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e => setFile(e.target.files?.[0] || null)} required className="sr-only" />
            <span className="mt-3 inline-flex items-center rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 group-hover:border-emerald-300">{file ? 'Change file' : 'Choose file'}</span>
          </label>
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="block text-xs font-semibold text-slate-600">Document type
              <select value={documentType} onChange={e => setDocumentType(e.target.value)} className="ml-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-emerald-500">
                {documentTypes.map(([value,label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <button disabled={busy || !file} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />} {busy ? 'Uploading…' : isAdmin ? 'Upload document' : 'Upload document'}</button>
          </div>
        </div>
      </form>
    )}

    {!canSubmit && (
      <div className="mx-auto w-full max-w-3xl rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
        <div className="flex items-start gap-2">
          {approvedCount > 0 ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <Clock3 className="mt-0.5 h-4 w-4 shrink-0" />}
          <div>
            <p className="font-bold">{approvedCount > 0 ? 'Your identity is verified' : 'Your document is awaiting review'}</p>
            <p className="mt-0.5 text-xs text-emerald-800">{approvedCount > 0 ? 'Your current document is approved. You can upload a replacement if your details or document have changed; the replacement will need review.' : 'Your submitted document is being reviewed. You can upload another document after the review is complete.'}</p>
          </div>
        </div>
      </div>
    )}

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div><p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-emerald-700">Track your request</p><h2 className="mt-1 text-lg font-bold text-slate-950">{isAdmin ? 'Student submissions' : 'Verification history'}</h2><p className="mt-0.5 text-xs text-slate-500">{items.length} document submission(s)</p></div>
        <button type="button" onClick={() => void load()} className="inline-flex min-h-9 items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 sm:self-auto"><RefreshCw className="h-3.5 w-3.5" /> Refresh status</button>
      </div>
      {loading ? <div className="flex justify-center p-12"><Loader2 className="h-6 w-6 animate-spin text-emerald-700" /></div> : items.length === 0 ? <div className="px-5 py-12 text-center sm:py-16"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400"><FileText className="h-7 w-7" /></span><h3 className="mt-4 text-sm font-bold text-slate-800">Your verification journey starts here</h3><p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">Once you submit an identity document, its review status and details will appear in this section.</p></div> : <div className="divide-y divide-slate-100">{items.map(item => <article key={item.id} className="flex flex-col gap-3 px-4 py-3 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm"><FileCheck2 className="h-5 w-5" /></span><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-900">{item.document_type.replaceAll('_',' ')}</p><p className="mt-1 truncate text-xs text-slate-500">{item.original_filename || 'Uploaded document'}</p></div></div><span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${item.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : item.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}`}>{item.status === 'approved' ? <CheckCircle2 className="h-3 w-3" /> : item.status === 'rejected' ? <XCircle className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}{item.status}</span></div>
        <div className="min-w-0 flex-1 sm:border-l sm:border-slate-200 sm:pl-4"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Submitted</p><p className="mt-1 text-xs font-medium text-slate-700">{formatDate(item.created_at)}</p>{isAdmin && <p className="mt-1 text-xs text-slate-600">{item.student_name} · {item.student_email}</p>}{item.reviewed_by_name && <p className="mt-1 text-xs text-slate-500">Reviewed by {item.reviewed_by_name}</p>}{item.status === 'rejected' && item.rejection_reason && <p className="mt-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-700">Reason: {item.rejection_reason}</p>}</div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end"><button type="button" onClick={() => void viewDocument(item)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><FileText className="h-3.5 w-3.5" /> View</button><button type="button" onClick={() => void download(item)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Download className="h-3.5 w-3.5" /> Download file</button>
          {isAdmin && item.status === 'pending' && <><button type="button" disabled={busy} onClick={() => void review(item,'approve')} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Approve</button><button type="button" disabled={busy} onClick={() => {setRejectId(item.id);setReason('');}} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Reject</button></>}
        </div>
        {rejectId === item.id && <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3"><label className="block text-xs font-bold text-rose-900">Rejection reason<textarea value={reason} onChange={e => setReason(e.target.value)} rows={2} className="mt-1 block w-full rounded-lg border border-rose-200 bg-white p-2 text-sm" /></label><div className="mt-2 flex gap-2"><button type="button" disabled={busy} onClick={() => void review(item,'reject')} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white">Confirm rejection</button><button type="button" onClick={() => setRejectId(null)} className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">Cancel</button></div></div>}
      </article>)}</div>}
    </section>
  </div>;
};