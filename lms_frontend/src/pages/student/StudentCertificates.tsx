import React, { useCallback, useEffect, useState } from 'react';
import { 
  Award, 
  ChevronRight,
  Printer,
  ArrowLeft, 
  ShieldCheck, 
  CheckCircle2, 
  Copy, 
  X, 
  RefreshCw, 
  BookOpen, 
  Clock, 
  XCircle,
  AlertCircle
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { Certificate } from '../../types';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { CertificatePreviewCard } from '../../components/course/CertificatePreviewCard';
import { CertificateShareButton } from '../../components/course/CertificateShareButton';

export const StudentCertificates: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedVerifyCert, setSelectedVerifyCert] = useState<Certificate | null>(null);
  const [selectedCertificate, setSelectedCertificate] = useState<Certificate | null>(null);
  const [identityGateOpen, setIdentityGateOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const verifyModalRef = useFocusTrap<HTMLDivElement>(Boolean(selectedVerifyCert));
  useEscapeKey(Boolean(selectedVerifyCert), () => setSelectedVerifyCert(null));

  const loadCertificates = useCallback(async () => {
    try {
      setLoadError(null);
      const data = await api.getCertificates({ throwOnError: true });
      setCertificates(data);
    } catch (err: any) {
      setLoadError(
        err?.response?.data?.detail ||
          err?.response?.data?.error ||
          'Failed to load certificates. Please try again.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadCertificates();
  }, [loadCertificates]);

  const certificateId = searchParams.get('certificate');
  useEffect(() => {
    if (!certificateId) return;
    const match = certificates.find(cert => String(cert.id) === certificateId &&
      (cert.status === 'approved' || cert.status === 'issued'));
    if (match) setSelectedCertificate(match);
  }, [certificateId, certificates]);

  const viewCertificate = (cert: Certificate) => {
    if (cert.identity_approved === false) { setIdentityGateOpen(true); return; }
    setSelectedCertificate(cert);
    const next = new URLSearchParams(searchParams);
    next.set('certificate', String(cert.id));
    setSearchParams(next, { replace: true });
  };

  const closeCertificate = () => {
    setSelectedCertificate(null);
    const next = new URLSearchParams(searchParams);
    next.delete('certificate');
    setSearchParams(next, { replace: true });
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadCertificates();
  };

  const handlePrint = () => {
    window.print();
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Verified';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return dateString;
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const approvedCertificates = certificates.filter(c => c.status === 'approved' || c.status === 'issued');
  const pendingCertificates = certificates.filter(c => c.status === 'pending');
  const rejectedCertificates = certificates.filter(c => c.status === 'rejected');

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-6 pb-10 sm:space-y-7">
      <style>{`
        @page { size: A4 landscape; margin: 0; }
        @media print {
          html, body, #root { width: 297mm !important; height: 210mm !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; background: #fff !important; }
          body * { visibility: hidden !important; }
          .certificate-print-root, .certificate-print-root * { visibility: visible !important; }
          .certificate-print-root { position: fixed !important; inset: 0 !important; width: 297mm !important; height: 210mm !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; border: 0 !important; box-shadow: none !important; }
          .certificate-print-sheet { display: block !important; width: 100% !important; height: 100% !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; break-before: avoid !important; break-after: avoid !important; break-inside: avoid !important; page-break-before: avoid !important; page-break-after: avoid !important; page-break-inside: avoid !important; }
          .certificate-print-root .certificate-artwork { display: block !important; width: 100% !important; height: 100% !important; min-height: 0 !important; max-height: none !important; aspect-ratio: auto !important; overflow: hidden !important; border: 0 !important; outline: 0 !important; border-radius: 0 !important; padding: 0 !important; box-shadow: none !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
      `}</style>
      {selectedCertificate ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <button type="button" onClick={closeCertificate} className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"><ArrowLeft className="h-4 w-4" /> Back to certificates</button>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setSelectedVerifyCert(selectedCertificate)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-teal-200 bg-white px-4 text-sm font-semibold text-teal-800 hover:bg-teal-50"><ShieldCheck className="h-4 w-4" /> Verify details</button>
              <button type="button" onClick={handlePrint} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm hover:bg-teal-900"><Printer className="h-4 w-4" /> Print certificate</button>
            </div>
          </div>
          <div className="print:hidden"><h1 className="text-xl font-bold tracking-tight text-slate-900">Certificate preview</h1><p className="mt-1 text-sm text-slate-500">Review your credential before printing or verifying it.</p></div>
          <div className="certificate-print-root"><div className="certificate-print-sheet">
            <CertificatePreviewCard studentName={selectedCertificate.student_name || 'Graduate Student'} courseTitle={selectedCertificate.course_title} certificateNumber={selectedCertificate.certificate_number} verificationCode={selectedCertificate.verification_code} verificationUrl={selectedCertificate.verification_url} issueDate={selectedCertificate.issue_date} gradePercentage={selectedCertificate.grade_percentage} template={selectedCertificate.template_details} />
          </div></div>
        </div>
      ) : (
        <>
          <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div><div className="mb-2 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-teal-800"><Award className="h-4 w-4" /> Learning achievements</div><h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">My certificates</h1><p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">View, verify and print the certificates you have earned.</p></div>
            <button onClick={handleRefresh} disabled={refreshing || loading} className="inline-flex min-h-10 w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"><RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /> {refreshing ? 'Refreshing…' : 'Refresh'}</button>
          </header>
          <section aria-label="Certificate overview" className="grid grid-cols-1 gap-3 sm:grid-cols-3 print:hidden">
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-semibold text-slate-500">Issued certificates</p><p className="mt-2 text-2xl font-bold tabular-nums text-slate-950">{loading ? '—' : approvedCertificates.length}</p></article>
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-semibold text-slate-500">Awaiting approval</p><p className="mt-2 text-2xl font-bold tabular-nums text-slate-950">{loading ? '—' : pendingCertificates.length}</p></article>
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-semibold text-slate-500">Needs attention</p><p className="mt-2 text-2xl font-bold tabular-nums text-slate-950">{loading ? '—' : rejectedCertificates.length}</p></article>
          </section>
          {loadError && <div role="alert" className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 sm:flex-row sm:items-center print:hidden"><span className="flex items-center gap-2 font-semibold"><AlertCircle className="h-4 w-4 shrink-0" />{loadError}</span><button type="button" onClick={handleRefresh} className="rounded-xl bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700">Retry</button></div>}
          {pendingCertificates.length > 0 && <section className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5 print:hidden"><div className="flex items-center gap-2 text-sm font-bold text-amber-900"><Clock className="h-4 w-4" /> Awaiting approval ({pendingCertificates.length})</div><p className="text-xs leading-5 text-amber-800">Your course completion is being reviewed. Approved certificates will appear in your issued certificate list.</p><div className="divide-y divide-amber-200/70 rounded-xl border border-amber-200 bg-white">{pendingCertificates.map(cert => <div key={cert.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 text-sm"><span className="font-semibold text-slate-800">{cert.course_title}</span><span className="text-xs font-medium text-amber-700">Pending review</span></div>)}</div></section>}
          {rejectedCertificates.length > 0 && <section className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 print:hidden"><p className="flex items-center gap-2 font-bold"><XCircle className="h-4 w-4" /> Certificates requiring attention</p><p className="mt-1 text-xs leading-5">{rejectedCertificates.map(r => r.course_title).join(', ')}. Please contact your instructor or support team.</p></section>}
          {loading ? <div aria-busy="true" aria-label="Loading certificates" className="space-y-3"><div className="h-20 animate-pulse rounded-2xl bg-slate-200" /><div className="h-20 animate-pulse rounded-2xl bg-slate-200" /></div> : certificates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center shadow-sm"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><Award className="h-6 w-6" /></span><h2 className="mt-3 text-base font-bold text-slate-900">No certificates yet</h2><p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-500">{pendingCertificates.length ? 'Your completed coursework is awaiting approval. Your certificate will appear here once issued.' : 'Complete your enrolled courses to earn certificates. An approved identity document is also required before certificates become available.'}</p><Link to="/student/my-courses" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900"><BookOpen className="h-4 w-4" /> Go to My Courses</Link>
              <Link to="/student/identity-documents" className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-xl border border-teal-200 bg-white px-4 text-sm font-semibold text-teal-800 hover:bg-teal-50"><ShieldCheck className="h-4 w-4" /> Submit identity proof</Link></div>
          ) : (
            <section aria-label="Issued certificates" className="space-y-4 print:hidden">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-800">Your achievements</p>
                  <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">Certificates you've earned</h2>
                  <p className="mt-1 text-sm text-slate-500">Your completed learning milestones and verified credentials.</p>
                </div>
                <span className="rounded-full bg-teal-100 px-3 py-1.5 text-xs font-bold text-teal-900">{approvedCertificates.length} issued</span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {approvedCertificates.map((cert) => (
                  <article
                    key={cert.id}
                    className={`min-w-0 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm sm:p-5 ${cert.identity_approved === false ? "cursor-pointer" : ""}`}
                  >
                    <div className={`relative overflow-hidden rounded-xl border border-teal-900/10 bg-gradient-to-br from-teal-950 via-teal-900 to-teal-700 px-4 py-5 text-white sm:px-5 ${cert.identity_approved === false ? "blur-[3px] select-none" : ""}`}>
                      <div className="pointer-events-none absolute -right-7 -top-10 h-32 w-32 rounded-full border-[18px] border-white/[0.07]" />
                      <div className="pointer-events-none absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-amber-300/10 blur-2xl" />
                      <div className="relative flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-teal-100/80">Money Krishna Education</p>
                          <p className="mt-2 text-sm font-semibold tracking-wide text-white">Certificate of achievement</p>
                          <div className="mt-3 h-px w-16 bg-amber-300/80" />
                        </div>
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-200/25 bg-amber-100/10 text-amber-200 shadow-inner">
                          <Award className="h-6 w-6" />
                        </span>
                      </div>
                      <div className="relative mt-5 flex items-end justify-between gap-3">
                        <p className="text-[10px] font-medium text-teal-100/75">VERIFIED LEARNING MILESTONE</p>
                        <span className="text-[10px] font-bold tracking-[0.16em] text-amber-200">★ ACHIEVED</span>
                      </div>
                    </div>
                    <div className={`px-1 pb-1 pt-4 ${cert.identity_approved === false ? "blur-[3px] select-none" : ""}`}>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="min-w-0 text-base font-bold leading-snug text-slate-900">{cert.course_title}</h3>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" /> Issued
                        </span>
                      </div>
                      <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-slate-50 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Certificate ID</p>
                          <p className="mt-1 break-all font-mono text-xs font-semibold text-slate-700">{cert.certificate_number || 'Not available'}</p>
                        </div>
                        <div className="sm:text-right">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Issue date</p>
                          <p className="mt-1 text-xs font-semibold text-slate-700">{cert.issue_date ? new Date(cert.issue_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date unavailable'}</p>
                        </div>
                      </div>
                      <div className="mt-4 grid grid-cols-2 items-start gap-2">
                        <button type="button" onClick={() => viewCertificate(cert)} aria-label={`View certificate for ${cert.course_title}`}
                          className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border border-teal-800 bg-white px-2 py-2.5 text-sm font-semibold text-teal-900 transition hover:bg-teal-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
                          View certificate <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                        </button>
                        {cert.identity_approved === false ? <button type="button" onClick={() => setIdentityGateOpen(true)} className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border border-teal-200 bg-white px-2 py-2.5 text-sm font-semibold text-teal-900 hover:bg-teal-50">Unlock</button> : <CertificateShareButton certificate={cert} />}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}
      {identityGateOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" onClick={() => setIdentityGateOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="identity-gate-title" onClick={e => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><ShieldCheck className="h-6 w-6" /></div>
            <h2 id="identity-gate-title" className="mt-4 text-center text-lg font-bold text-slate-900">Verify your identity to unlock certificates</h2>
            <p className="mt-2 text-center text-sm leading-6 text-slate-500">Your course achievements are recorded. Submit your identity document and wait for approval to view or download your certificates.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link to="/student/profile" onClick={() => setIdentityGateOpen(false)} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900"><ShieldCheck className="h-4 w-4" /> Go to Identity Documents</Link>
              <button type="button" onClick={() => setIdentityGateOpen(false)} className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Close</button>
            </div>
          </div>
        </div>
      )}
      {/* Online Verification Modal */}
      {selectedVerifyCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-xs lms-fade-in">
          <div
            ref={verifyModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Digital certificate verification"
            className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl p-5 sm:p-8 space-y-5 sm:space-y-6 relative max-h-[92vh] overflow-y-auto outline-none"
          >
            <button
              onClick={() => setSelectedVerifyCert(null)}
              aria-label="Close certificate details"
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto ring-6 ring-emerald-50/50">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-black text-slate-900">Certificate details</h3>
              <p className="text-xs text-slate-500">
                Details of your issued certificate.
              </p>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-200/60">
                <span className="text-slate-500 shrink-0">Student:</span>
                <span className="font-bold text-slate-900 text-right break-words">{selectedVerifyCert.student_name}</span>
              </div>
              <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-200/60">
                <span className="text-slate-500 shrink-0">Program:</span>
                <span className="font-bold text-slate-900 truncate max-w-[180px] sm:max-w-[200px] text-right">{selectedVerifyCert.course_title}</span>
              </div>
              <div className="flex items-center justify-between gap-3 pb-2 border-b border-slate-200/60">
                <span className="text-slate-500 shrink-0">Issue Date:</span>
                <span className="font-semibold text-slate-700">{formatDate(selectedVerifyCert.issue_date)}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/60">
                <span className="text-slate-500 shrink-0">Approval Status:</span>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full text-[10px]">
                  <CheckCircle2 className="w-3 h-3" />
                  ISSUED
                </span>
              </div>
              <div className="space-y-1 pt-1">
                <span className="text-slate-500 text-[11px]">Certificate Number:</span>
                <div className="flex items-center justify-between p-2 bg-white rounded-lg border border-slate-200 font-mono text-[11px] text-slate-800">
                  <span className="truncate">{selectedVerifyCert.certificate_number}</span>
                  <button
                    onClick={() => handleCopyCode(selectedVerifyCert.certificate_number)}
                    className="p-1 hover:text-teal-700 transition-colors ml-2"
                    title="Copy Certificate Number"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {copiedCode && (
              <p className="text-center text-xs font-semibold text-emerald-600 lms-fade-in">
                ✓ Certificate serial copied to clipboard!
              </p>
            )}

            <button
              onClick={() => setSelectedVerifyCert(null)}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all"
            >
              Close Verification
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
