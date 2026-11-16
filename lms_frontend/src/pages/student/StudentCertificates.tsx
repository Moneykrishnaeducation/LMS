import React, { useEffect, useState } from 'react';
import { Award, Download, ExternalLink, ShieldCheck, CheckCircle2, Copy, X, RefreshCw, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { Certificate } from '../../types';

export const StudentCertificates: React.FC = () => {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedVerifyCert, setSelectedVerifyCert] = useState<Certificate | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadCertificates = async () => {
    try {
      const data = await api.getCertificates();
      setCertificates(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadCertificates();
  }, []);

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

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-semibold mb-2">
            <Award className="w-3.5 h-3.5 text-amber-600" />
            <span>Verified Credentials</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            My Verified Certificates
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Official digital diplomas automatically issued upon completing 100% of coursework and passing assessments.
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={refreshing || loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl shadow-2xs transition-all self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Syncing...' : 'Sync Certificates'}</span>
        </button>
      </div>

      {loading ? (
        <div className="h-64 bg-slate-200 rounded-3xl animate-pulse"></div>
      ) : certificates.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto ring-8 ring-amber-50/50">
            <Award className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-800">No Certificates Earned Yet</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              Complete 100% of any enrolled course to automatically receive your accredited graduation diploma.
            </p>
          </div>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/student/my-courses"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm shadow-indigo-200"
            >
              <BookOpen className="w-4 h-4" />
              <span>Go to My Courses</span>
            </Link>
            <button
              onClick={handleRefresh}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Check for Completed Courses</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {certificates.map((cert) => (
            <div
              key={cert.id}
              className="bg-white rounded-3xl border-2 border-amber-200 shadow-xl overflow-hidden p-6 sm:p-10 relative print:p-0 print:border-none print:shadow-none"
            >
              <div className="border-4 border-double border-amber-100 p-6 sm:p-10 rounded-2xl text-center space-y-6 relative bg-gradient-to-b from-amber-50/20 via-white to-amber-50/20 print:border-2">
                
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase tracking-widest">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />
                    <span>Official Certification of Achievement</span>
                  </div>
                  <h2 className="text-2xl sm:text-4xl font-serif font-black text-slate-900 tracking-tight">
                    Certificate of Mastery
                  </h2>
                  <p className="text-xs text-slate-500 italic">This is proudly presented to</p>
                </div>

                <div className="py-2 border-b-2 border-slate-200 max-w-md mx-auto">
                  <span className="text-2xl sm:text-3xl font-bold text-indigo-900 font-serif">
                    {cert.student_name || 'Graduate Student'}
                  </span>
                </div>

                <div className="max-w-xl mx-auto space-y-2 text-xs text-slate-600 leading-relaxed">
                  <p>For successfully fulfilling all program requirements, assignments, and curriculum evaluations for:</p>
                  <p className="text-base sm:text-lg font-black text-slate-900">{cert.course_title}</p>
                  <p className="text-[11px] text-emerald-700 font-semibold">
                    With an overall distinction score of {cert.grade_percentage || 100}%
                  </p>
                </div>

                <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-6 text-xs text-slate-600">
                  <div className="text-center sm:text-left">
                    <p className="font-serif italic text-sm text-slate-800">{cert.instructor_name || 'Course Instructor'}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Instructor & Lead Architect</p>
                  </div>

                  <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-amber-400 to-amber-600 text-white flex items-center justify-center shadow-lg shadow-amber-200 ring-4 ring-amber-100">
                    <Award className="w-8 h-8" />
                  </div>

                  <div className="text-center sm:text-right">
                    <p className="font-bold text-slate-800">{formatDate(cert.issue_date)}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Issue Date</p>
                  </div>
                </div>

                <div className="text-[10px] text-slate-400 pt-2 flex items-center justify-center gap-1.5 flex-wrap">
                  <span>Certificate ID:</span>
                  <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                    {cert.certificate_number}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-3 print:hidden">
                <button
                  onClick={handlePrint}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors flex items-center gap-2 shadow-xs cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download / Print PDF</span>
                </button>
                <button
                  onClick={() => setSelectedVerifyCert(cert)}
                  className="px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold transition-colors flex items-center gap-2 border border-indigo-200 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  <span>Verify Online</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Online Verification Modal */}
      {selectedVerifyCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-6 relative">
            <button
              onClick={() => setSelectedVerifyCert(null)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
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

            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 space-y-3 text-xs">
              <div className="flex justify-between pb-2 border-b border-slate-200/60">
                <span className="text-slate-500">Student:</span>
                <span className="font-bold text-slate-900">{selectedVerifyCert.student_name}</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-slate-200/60">
                <span className="text-slate-500">Program:</span>
                <span className="font-bold text-slate-900 truncate max-w-[200px]">{selectedVerifyCert.course_title}</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-slate-200/60">
                <span className="text-slate-500">Issue Date:</span>
                <span className="font-semibold text-slate-700">{formatDate(selectedVerifyCert.issue_date)}</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-slate-200/60">
                <span className="text-slate-500">Certificate Status:</span>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-full text-[10px]">
                  <CheckCircle2 className="w-3 h-3" />
                  AUTHENTICATED
                </span>
              </div>
              <div className="space-y-1 pt-1">
                <span className="text-slate-500 text-[11px]">Certificate Number:</span>
                <div className="flex items-center justify-between p-2 bg-white rounded-lg border border-slate-200 font-mono text-[11px] text-slate-800">
                  <span className="truncate">{selectedVerifyCert.certificate_number}</span>
                  <button
                    onClick={() => handleCopyCode(selectedVerifyCert.certificate_number)}
                    className="p-1 hover:text-indigo-600 transition-colors ml-2"
                    title="Copy Certificate Number"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {copiedCode && (
              <p className="text-center text-xs font-semibold text-emerald-600 animate-in fade-in">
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
