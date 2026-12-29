import React, { useCallback, useEffect, useState } from 'react';
import { 
  Award, 
  Download, 
  ExternalLink, 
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
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { Certificate } from '../../types';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { CertificatePreviewCard } from '../../components/course/CertificatePreviewCard';

export const StudentCertificates: React.FC = () => {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedVerifyCert, setSelectedVerifyCert] = useState<Certificate | null>(null);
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
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-6 pb-10 sm:space-y-8">
      {/* Certificate workspace header */}
      <header className="relative isolate overflow-hidden rounded-[26px] bg-gradient-to-br from-teal-950 via-teal-900 to-emerald-700 px-5 py-7 text-white shadow-lg shadow-teal-950/10 sm:px-7 sm:py-8 print:hidden">
        <div className="pointer-events-none absolute -right-14 -top-20 h-64 w-64 rounded-full border-[34px] border-white/[0.06]" />
        <div className="pointer-events-none absolute -bottom-24 right-[22%] h-48 w-48 rounded-full bg-emerald-300/10 blur-3xl" />
        <div className="relative flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold tracking-[0.16em] text-emerald-50"><Award className="h-3.5 w-3.5" /> LEARNING ACHIEVEMENTS</div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My certificates</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-emerald-50/85">Your verified learning achievements, issued credentials and course completion milestones in one place.</p>
          </div>
          <button onClick={handleRefresh} disabled={refreshing || loading} className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-teal-900 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing…' : 'Refresh certificates'}
          </button>
        </div>
      </header>

      {/* Credential overview */}
      <section aria-label="Certificate overview" className="grid grid-cols-1 gap-3 sm:grid-cols-3 print:hidden">
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-600">Issued certificates</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck className="h-[18px] w-[18px]" /></span></div><p className="mt-3 text-2xl font-bold tabular-nums text-slate-950">{loading ? '—' : approvedCertificates.length}</p><p className="mt-1 text-xs text-slate-500">Approved and ready to view</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-600">Awaiting approval</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Clock className="h-[18px] w-[18px]" /></span></div><p className="mt-3 text-2xl font-bold tabular-nums text-slate-950">{loading ? '—' : pendingCertificates.length}</p><p className="mt-1 text-xs text-slate-500">Under administrator review</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-600">Needs attention</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700"><AlertCircle className="h-[18px] w-[18px]" /></span></div><p className="mt-3 text-2xl font-bold tabular-nums text-slate-950">{loading ? '—' : rejectedCertificates.length}</p><p className="mt-1 text-xs text-slate-500">Requires follow-up</p></article>
      </section>

      {loadError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-800 print:hidden"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition-colors shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Pending Approval Section */}
      {pendingCertificates.length > 0 && (
        <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-50 to-orange-50/60 rounded-2xl sm:rounded-3xl border border-amber-200 shadow-xs space-y-3 print:hidden">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-xs sm:text-sm">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{pendingCertificates.length} Course Certificate(s) Awaiting Administrator Approval</span>
          </div>
          <p className="text-xs text-amber-800/90 leading-relaxed max-w-2xl">
            You have successfully completed 100% of coursework for the courses below. Our faculty administrator is reviewing your completion. Once approved, your official diploma will be generated and available below.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {pendingCertificates.map((p) => (
              <div key={p.id} className="p-3.5 bg-white rounded-2xl border border-amber-200 shadow-2xs flex flex-col justify-between space-y-2 min-w-0">
                <div>
                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 mb-1.5">
                    ⏳ Pending Admin Review
                  </span>
                  <p className="font-bold text-xs text-slate-900 line-clamp-1">{p.course_title}</p>
                </div>
                <div className="text-[10px] text-slate-400 border-t border-slate-100 pt-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="truncate">Serial: {p.certificate_number}</span>
                  <span>{formatDate(p.issue_date)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Rejected Certificates Notice */}
      {rejectedCertificates.length > 0 && (
        <div className="p-4 bg-rose-50 rounded-2xl border border-rose-200 text-xs text-rose-800 print:hidden space-y-1">
          <p className="font-bold flex items-center gap-1.5 text-rose-900">
            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>Certificate Accreditation Withheld</span>
          </p>
          <p className="text-[11px] text-rose-700">
            {rejectedCertificates.map(r => r.course_title).join(', ')} did not pass faculty accreditation requirements. Please reach out to your instructor or support.
          </p>
        </div>
      )}

      {loading ? (
        <div aria-busy="true" aria-label="Loading certificates" className="grid gap-4 sm:grid-cols-2"><div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" /><div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" /></div>
      ) : approvedCertificates.length === 0 ? (
        <div className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-12 text-center border border-slate-200 space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto ring-8 ring-amber-50/50">
            <Award className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-800">
              {pendingCertificates.length > 0 ? 'No Approved Certificates Yet' : 'No Certificates Earned Yet'}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              {pendingCertificates.length > 0 
                ? 'Your completed coursework is currently undergoing faculty review. Your certificate will appear here once approved by the administrator.'
                : 'Complete 100% of any enrolled course to request and receive your accredited graduation diploma.'}
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-2.5 sm:gap-3">
            <Link
              to="/student/my-courses"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl transition-all shadow-sm shadow-teal-200"
            >
              <BookOpen className="w-4 h-4" />
              <span>Go to My Courses</span>
            </Link>
            <button
              onClick={handleRefresh}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Check for Approval Updates</span>
            </button>
          </div>
        </div>
      ) : (
        <section aria-label="Issued certificates" className="space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 print:hidden"><div><h2 className="text-lg font-bold tracking-tight text-slate-900">Your earned credentials</h2><p className="mt-1 text-sm text-slate-500">Official certificates available to view, verify and print.</p></div><span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">{approvedCertificates.length} issued</span></div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {approvedCertificates.map((cert) => (
            <article
              key={cert.id}
              className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-amber-200 hover:shadow-lg sm:rounded-3xl sm:p-5 print:break-inside-avoid print:rounded-none print:border-none print:p-0 print:shadow-none"
            >
              <div className="mb-3 flex items-center justify-between gap-2 print:hidden"><span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-800"><CheckCircle2 className="h-3.5 w-3.5" /> Officially issued</span><span className="text-[10px] font-medium text-slate-400">Credential</span></div>
              <CertificatePreviewCard
                studentName={cert.student_name || 'Graduate Student'}
                courseTitle={cert.course_title}
                certificateNumber={cert.certificate_number}
                verificationCode={cert.verification_code}
                issueDate={cert.issue_date}
                template={cert.template_details}
              />

              <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 print:hidden">
                <button
                  onClick={handlePrint}
                  className="px-4 py-2.5 sm:py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Print page</span>
                </button>
                <button
                  onClick={() => setSelectedVerifyCert(cert)}
                  className="px-4 py-2.5 sm:py-2 rounded-xl bg-teal-50 text-teal-800 hover:bg-teal-100 text-xs font-bold transition-colors flex items-center justify-center gap-2 border border-teal-200 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-teal-700" />
                  <span>Certificate details</span>
                </button>
              </div>
            </article>
          ))}
          </div>
        </section>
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
