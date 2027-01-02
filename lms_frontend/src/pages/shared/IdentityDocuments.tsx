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

  return <div className="mx-auto w-full max-w-6xl space-y-5 pb-10">
    <header className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck className="h-6 w-6" /></span>
        <div><p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Identity verification</p><h1 className="mt-1 text-2xl font-bold text-slate-900">{isAdmin ? 'Student document review and upload' : isStaff ? 'Student identity documents' : 'Submit identity document'}</h1><p className="mt-1 text-sm text-slate-500">{isAdmin ? 'Upload proof for any student, or review submissions and approve or reject them.' : isStaff ? 'Upload identity documents for students assigned to you. Enter the student account ID.' : 'Upload a clear copy of an identity document. Approval is required before certificates can be issued.'}</p></div>
      </div>
    </header>
    {(error || message) && <div role={error ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${error ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>{error ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}{error || message}</div>}
    {<form onSubmit={upload} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-bold text-slate-900">{isAdmin ? 'Upload proof for a student' : 'Upload document'}</h2>
      {(isStaff || isAdmin) && <label className="block text-sm font-semibold text-slate-700">Student account ID<input value={studentId} onChange={e => setStudentId(e.target.value)} required inputMode="numeric" className="mt-1.5 block w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal" placeholder="Enter student ID" /></label>}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-slate-700">Document type<select value={documentType} onChange={e => setDocumentType(e.target.value)} className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5">{documentTypes.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="block text-sm font-semibold text-slate-700">Document file<input id="identity-proof-file" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e => setFile(e.target.files?.[0] || null)} required className="mt-1.5 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:font-semibold file:text-emerald-800" /><span className="mt-1 block text-xs text-slate-500">PDF, JPG or PNG · maximum 10 MB</span></label>
      </div>
      <button disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />} {isAdmin ? 'Upload for student' : 'Submit document'}</button>
    </form>}
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="font-bold text-slate-900">{isAdmin ? 'Submitted documents' : 'Submission history'}</h2><p className="mt-0.5 text-xs text-slate-500">{items.length} document(s)</p></div><button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button></div>
      {loading ? <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin text-emerald-700" /></div> : items.length === 0 ? <div className="p-10 text-center"><FileText className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-2 text-sm font-semibold text-slate-700">No identity documents found</p></div> : <div className="divide-y divide-slate-100">{items.map(item => <article key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex min-w-0 items-start gap-3"><span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><FileCheck2 className="h-4 w-4" /></span><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-900">{item.student_name || 'Student'} {item.student_email ? <span className="font-normal text-slate-500">· {item.student_email}</span> : null}</p><p className="mt-0.5 text-xs text-slate-600">{item.document_type.replaceAll('_',' ')} · {item.original_filename || 'Uploaded document'}</p><p className="mt-1 text-[11px] text-slate-400">Submitted {formatDate(item.created_at)}{item.reviewed_by_name ? ` · Reviewed by ${item.reviewed_by_name}` : ''}</p>{item.status === 'rejected' && item.rejection_reason && <p className="mt-1 text-xs text-rose-700">Reason: {item.rejection_reason}</p>}</div></div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${item.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : item.status === 'rejected' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>{item.status === 'approved' ? <CheckCircle2 className="h-3 w-3" /> : item.status === 'rejected' ? <XCircle className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}{item.status}</span><button onClick={() => void download(item)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Download className="h-3.5 w-3.5" /> Download</button>
        {isAdmin && item.status === 'pending' && <><button disabled={busy} onClick={() => void review(item,'approve')} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Approve</button><button disabled={busy} onClick={() => {setRejectId(item.id);setReason('');}} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Reject</button></>}
        </div>
        {rejectId === item.id && <div className="w-full rounded-xl border border-rose-200 bg-rose-50 p-3 sm:basis-full"><label className="block text-xs font-bold text-rose-900">Rejection reason<textarea value={reason} onChange={e => setReason(e.target.value)} rows={2} className="mt-1 block w-full rounded-lg border border-rose-200 bg-white p-2 text-sm" /></label><div className="mt-2 flex gap-2"><button disabled={busy} onClick={() => void review(item,'reject')} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white">Confirm rejection</button><button onClick={() => setRejectId(null)} className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">Cancel</button></div></div>}
      </article>)}</div>}
    </section>
  </div>;
};
