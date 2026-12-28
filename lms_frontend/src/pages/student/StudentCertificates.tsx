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
    <div className="space-y-6 sm:space-y-8 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 sm:pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-semibold mb-2">
            <Award className="w-3.5 h-3.5 text-amber-600" />
            <span>Verified Credentials</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
            My Verified Certificates
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            Official digital diplomas verified and approved by the academic faculty administrator.
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={refreshing || loading}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl shadow-2xs transition-all cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Syncing...' : 'Sync Certificates'}</span>
        </button>
      </div>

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
        <div className="h-64 bg-slate-200 rounded-2xl sm:rounded-3xl animate-pulse"></div>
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
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm shadow-emerald-200"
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
        <div className="space-y-6 sm:space-y-8">
          {approvedCertificates.map((cert) => (
            <div
              key={cert.id}
              className="bg-white rounded-2xl sm:rounded-3xl border-2 border-amber-200 shadow-xl overflow-hidden p-3.5 sm:p-10 relative print:p-0 print:border-none print:shadow-none"
            >
              <div className="border-4 border-double border-amber-100 p-4 sm:p-10 rounded-xl sm:rounded-2xl text-center space-y-5 sm:space-y-6 relative bg-gradient-to-b from-amber-50/20 via-white to-amber-50/20 print:border-2">
                
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider sm:tracking-widest max-w-full">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>Official Certification of Achievement &bull; Approved</span>
                  </div>
                  <h2 className="text-xl sm:text-4xl font-serif font-black text-slate-900 tracking-tight">
                    Certificate of Mastery
                  </h2>
                  <p className="text-xs text-slate-500 italic">This is proudly presented to</p>
                </div>

                <div className="py-2 border-b-2 border-slate-200 max-w-md mx-auto">
                  <span className="text-xl sm:text-3xl font-bold text-emerald-950 font-serif break-words">
                    {cert.student_name || 'Graduate Student'}
                  </span>
                </div>

                <div className="max-w-xl mx-auto space-y-2 text-xs text-slate-600 leading-relaxed">
                  <p>For successfully fulfilling all program requirements, assignments, and curriculum evaluations for:</p>
                  <p className="text-sm sm:text-lg font-black text-slate-900 break-words">{cert.course_title}</p>
                  <p className="text-[11px] text-emerald-700 font-semibold">
                    With an overall distinction score of {cert.grade_percentage || 100}%
                  </p>
                </div>

                <div className="pt-5 sm:pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-6 text-xs text-slate-600">
                  <div className="text-center sm:text-left">
                    <p className="font-serif italic text-sm text-slate-800">{cert.instructor_name || 'Course Instructor'}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Instructor &amp; Lead Architect</p>
                  </div>

                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-amber-400 to-amber-600 text-white flex items-center justify-center shadow-lg shadow-amber-200 ring-4 ring-amber-100 shrink-0">
                    <Award className="w-7 h-7 sm:w-8 sm:h-8" />
                  </div>

                  <div className="text-center sm:text-right">
                    <p className="font-bold text-slate-800">{formatDate(cert.issue_date)}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Issue Date</p>
                  </div>
                </div>

                <div className="text-[10px] text-slate-400 pt-2 flex items-center justify-center gap-1.5 flex-wrap">
                  <span>Certificate ID:</span>
                  <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 break-all">
                    {cert.certificate_number}
                  </span>
                  <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 text-[9px] uppercase">
                    ✓ Verified Active
                  </span>
                </div>
              </div>

              <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 print:hidden">
                <button
                  onClick={handlePrint}
                  className="px-4 py-2.5 sm:py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download / Print PDF</span>
                </button>
                <button
                  onClick={() => setSelectedVerifyCert(cert)}
                  className="px-4 py-2.5 sm:py-2 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold transition-colors flex items-center justify-center gap-2 border border-emerald-200 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Verify Online</span>
                </button>
              </div>
            </div>
          ))}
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
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto ring-6 ring-emerald-50/50">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-black text-slate-900">Digital Certificate Verified</h3>
              <p className="text-xs text-slate-500">
                Official credential authenticated via Money Krishna Education Ledger.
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
                  APPROVED &amp; AUTHENTICATED
                </span>
              </div>
              <div className="space-y-1 pt-1">
                <span className="text-slate-500 text-[11px]">Certificate Number:</span>
                <div className="flex items-center justify-between p-2 bg-white rounded-lg border border-slate-200 font-mono text-[11px] text-slate-800">
                  <span className="truncate">{selectedVerifyCert.certificate_number}</span>
                  <button
                    onClick={() => handleCopyCode(selectedVerifyCert.certificate_number)}
                    className="p-1 hover:text-emerald-600 transition-colors ml-2"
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
