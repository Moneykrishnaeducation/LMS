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

export const IdentityDocuments: React.FC = () => {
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
      setItems(Array.isArray(response.data) ? response.data : response.data?.results || []);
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

  const approvedCount = items.filter(item => item.status === 'approved').length;
  const pendingCount = items.filter(item => item.status === 'pending').length;
  const rejectedCount = items.filter(item => item.status === 'rejected').length;
  const currentStatus = approvedCount ? 'Verified' : pendingCount ? 'Under review' : rejectedCount ? 'Action required' : 'Not submitted';

  return <div className="w-full max-w-none space-y-6 pb-10">
    <header className="relative overflow-hidden rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm sm:p-8">
      <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-emerald-50" />
      <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        <div className="flex items-start gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><ShieldCheck className="h-7 w-7" /></span>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-emerald-700">Account security</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{isAdmin ? 'Identity verification centre' : isStaff ? 'Student identity verification' : 'Verify your identity'}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{isAdmin ? 'Review student submissions, manage verification decisions, and upload documents on their behalf.' : isStaff ? 'Submit and monitor identity documents for students assigned to you.' : 'Complete this one-time check to unlock your certificates and secure your learning achievements.'}</p>
          </div>
        </div>
        <div className="flex min-w-[210px] items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${currentStatus === 'Verified' ? 'bg-emerald-100 text-emerald-700' : currentStatus === 'Action required' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>
            {currentStatus === 'Verified' ? <CheckCircle2 className="h-5 w-5" /> : currentStatus === 'Action required' ? <AlertCircle className="h-5 w-5" /> : <Clock3 className="h-5 w-5" />}
          </span>
          <div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Current status</p><p className="mt-0.5 text-sm font-bold text-slate-900">{currentStatus}</p></div>
        </div>
      </div>
      <div className="relative mt-7 grid grid-cols-3 gap-2 border-t border-slate-100 pt-5 sm:max-w-xl">
        <div><p className="text-xl font-bold text-slate-950">{items.length}</p><p className="mt-0.5 text-[11px] font-medium text-slate-500">Submitted</p></div>
        <div><p className="text-xl font-bold text-emerald-700">{approvedCount}</p><p className="mt-0.5 text-[11px] font-medium text-slate-500">Approved</p></div>
        <div><p className="text-xl font-bold text-amber-600">{pendingCount}</p><p className="mt-0.5 text-[11px] font-medium text-slate-500">In review</p></div>
      </div>
    </header>

    {(error || message) && <div role={error ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-2xl border p-4 text-sm ${error ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{error ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}{error || message}</div>}

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)]">
      <form onSubmit={upload} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5 sm:px-7">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><UploadCloud className="h-5 w-5" /></span>
            <div><h2 className="text-base font-bold text-slate-950">{isAdmin ? 'Upload for a student' : 'Submit your document'}</h2><p className="mt-0.5 text-xs text-slate-500">Choose a document type and upload a clear file.</p></div>
          </div>
        </div>
        <div className="space-y-5 p-5 sm:p-7">
          {(isStaff || isAdmin) && <label className="block text-sm font-semibold text-slate-700">Student account ID<input value={studentId} onChange={e => setStudentId(e.target.value)} required inputMode="numeric" className="mt-2 block w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 font-normal outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100" placeholder="Enter student account ID" /></label>}
          <label className="block text-sm font-semibold text-slate-700">Document type<select value={documentType} onChange={e => setDocumentType(e.target.value)} className="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100">{documentTypes.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label htmlFor="identity-proof-file" className="group block cursor-pointer rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 p-6 text-center transition hover:border-emerald-400 hover:bg-emerald-50 sm:p-8">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-sm"><UploadCloud className="h-6 w-6" /></span>
            <span className="mt-3 block text-sm font-bold text-slate-900">{file ? file.name : 'Choose a file to upload'}</span>
            <span className="mt-1 block text-xs text-slate-500">{file ? `${(file.size / (1024 * 1024)).toFixed(2)} MB · Ready to submit` : 'Click here to browse PDF, JPG or PNG files'}</span>
            <input id="identity-proof-file" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e => setFile(e.target.files?.[0] || null)} required className="sr-only" />
            <span className="mt-4 inline-flex items-center rounded-lg border border-emerald-200 bg-white px-4 py-2 text-xs font-bold text-emerald-800 group-hover:border-emerald-300">{file ? 'Change file' : 'Browse files'}</span>
          </label>
          <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">Maximum file size: <strong className="text-slate-700">10 MB</strong></p>
            <button disabled={busy} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />} {busy ? 'Submitting…' : isAdmin ? 'Upload document' : 'Submit for verification'}</button>
          </div>
        </div>
      </form>

      <aside className="space-y-4">
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-emerald-700">How it works</p>
          <h2 className="mt-1 text-lg font-bold text-slate-950">Three simple steps</h2>
          <div className="mt-5 space-y-5">
            <div className="flex gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-extrabold text-emerald-800">1</span><div><p className="text-sm font-bold text-slate-800">Upload your document</p><p className="mt-0.5 text-xs leading-5 text-slate-500">Choose a valid identity document and submit a clear copy.</p></div></div>
            <div className="flex gap-3"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${items.length ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>2</span><div><p className="text-sm font-bold text-slate-800">Wait for review</p><p className="mt-0.5 text-xs leading-5 text-slate-500">The verification team checks your submission.</p></div></div>
            <div className="flex gap-3"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${approvedCount ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>3</span><div><p className="text-sm font-bold text-slate-800">Unlock certificates</p><p className="mt-0.5 text-xs leading-5 text-slate-500">Approved identity verification unlocks certificate access.</p></div></div>
          </div>
        </section>
        <section className="rounded-3xl border border-emerald-100 bg-emerald-50/70 p-5 sm:p-6">
          <div className="flex items-center gap-2 text-emerald-800"><ShieldCheck className="h-4 w-4" /><h2 className="text-sm font-bold">Document guidelines</h2></div>
          <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-600">
            <li>• Make sure your name and document details are readable.</li>
            <li>• Upload the full document without cropped edges.</li>
            <li>• Accepted formats: PDF, JPG and PNG.</li>
            <li>• Keep the file size within 10 MB.</li>
          </ul>
        </section>
      </aside>
    </div>

    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div><p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-emerald-700">Track your request</p><h2 className="mt-1 text-lg font-bold text-slate-950">{isAdmin ? 'Student submissions' : 'Verification history'}</h2><p className="mt-0.5 text-xs text-slate-500">{items.length} document submission(s)</p></div>
        <button type="button" onClick={() => void load()} className="inline-flex min-h-9 items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 sm:self-auto"><RefreshCw className="h-3.5 w-3.5" /> Refresh status</button>
      </div>
      {loading ? <div className="flex justify-center p-12"><Loader2 className="h-6 w-6 animate-spin text-emerald-700" /></div> : items.length === 0 ? <div className="px-5 py-12 text-center sm:py-16"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400"><FileText className="h-7 w-7" /></span><h3 className="mt-4 text-sm font-bold text-slate-800">Your verification journey starts here</h3><p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">Once you submit an identity document, its review status and details will appear in this section.</p></div> : <div className="grid gap-3 p-4 sm:p-5 lg:grid-cols-2">{items.map(item => <article key={item.id} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-emerald-200 hover:bg-white">
        <div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm"><FileCheck2 className="h-5 w-5" /></span><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-900">{item.document_type.replaceAll('_',' ')}</p><p className="mt-1 truncate text-xs text-slate-500">{item.original_filename || 'Uploaded document'}</p></div></div><span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold capitalize ${item.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : item.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'}`}>{item.status === 'approved' ? <CheckCircle2 className="h-3 w-3" /> : item.status === 'rejected' ? <XCircle className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}{item.status}</span></div>
        <div className="mt-4 border-t border-slate-200 pt-3"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Submitted</p><p className="mt-1 text-xs font-medium text-slate-700">{formatDate(item.created_at)}</p>{isAdmin && <p className="mt-1 text-xs text-slate-600">{item.student_name} · {item.student_email}</p>}{item.reviewed_by_name && <p className="mt-1 text-xs text-slate-500">Reviewed by {item.reviewed_by_name}</p>}{item.status === 'rejected' && item.rejection_reason && <p className="mt-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-700">Reason: {item.rejection_reason}</p>}</div>
        <div className="mt-4 flex flex-wrap items-center gap-2"><button type="button" onClick={() => void download(item)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Download className="h-3.5 w-3.5" /> Download file</button>
          {isAdmin && item.status === 'pending' && <><button type="button" disabled={busy} onClick={() => void review(item,'approve')} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Approve</button><button type="button" disabled={busy} onClick={() => {setRejectId(item.id);setReason('');}} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Reject</button></>}
        </div>
        {rejectId === item.id && <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3"><label className="block text-xs font-bold text-rose-900">Rejection reason<textarea value={reason} onChange={e => setReason(e.target.value)} rows={2} className="mt-1 block w-full rounded-lg border border-rose-200 bg-white p-2 text-sm" /></label><div className="mt-2 flex gap-2"><button type="button" disabled={busy} onClick={() => void review(item,'reject')} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white">Confirm rejection</button><button type="button" onClick={() => setRejectId(null)} className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">Cancel</button></div></div>}
      </article>)}</div>}
    </section>
  </div>;
};