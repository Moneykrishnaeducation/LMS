import React, { useEffect, useState } from 'react';
import { Award, Download, ExternalLink, CheckCircle, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';
import { Certificate } from '../../types';

export const CertificatesView: React.FC = () => {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const certs = await api.getCertificates();
      setCertificates(certs);
      setLoading(false);
    };
    load();
  }, []);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 sm:space-y-8 min-w-0">
      <div>
        <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
          My Verified Certificates
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Official credentials awarded upon 100% completion and assessment success.
        </p>
      </div>

      {loading ? (
        <div className="h-64 bg-slate-200 rounded-2xl sm:rounded-3xl animate-pulse"></div>
      ) : certificates.length === 0 ? (
        <div className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-12 text-center border border-slate-200 space-y-3">
          <Award className="w-12 h-12 text-slate-400 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No Certificates Earned Yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Complete all video lectures, submit capstone projects, and pass knowledge checks to earn your first certified credential.
          </p>
        </div>
      ) : (
        <div className="space-y-6 sm:space-y-8">
          {certificates.map((cert) => (
            <div
              key={cert.id}
              className="bg-white rounded-2xl sm:rounded-3xl border-2 border-amber-200 shadow-xl overflow-hidden p-3.5 sm:p-10 relative"
            >
              {/* Outer certificate frame */}
              <div className="border-4 border-double border-amber-100 p-4 sm:p-10 rounded-xl sm:rounded-2xl text-center space-y-5 sm:space-y-6 relative bg-gradient-to-b from-amber-50/20 via-white to-amber-50/20">
                
                {/* Certificate Header */}
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase tracking-widest">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Official Certification of Achievement</span>
                  </div>
                  <h2 className="text-xl sm:text-4xl font-serif font-black text-slate-900 tracking-tight">
                    Certificate of Mastery
                  </h2>
                  <p className="text-xs text-slate-500 italic">This is proudly presented to</p>
                </div>

                {/* Student Name */}
                <div className="py-2 border-b-2 border-slate-200 max-w-md mx-auto">
                  <span className="text-xl sm:text-3xl font-bold text-emerald-900 font-serif break-words">
                    {cert.student_name}
                  </span>
                </div>

                {/* Course statement */}
                <div className="max-w-xl mx-auto space-y-2 text-xs text-slate-600 leading-relaxed">
                  <p>
                    For successfully fulfilling all program requirements, assignments, and architectural design evaluations for:
                  </p>
                  <p className="text-base sm:text-lg font-black text-slate-900 break-words">
                    {cert.course_title}
                  </p>
                  <p className="text-[11px] text-emerald-700 font-semibold">
                    With an overall distinction score of {cert.grade_percentage}%
                  </p>
                </div>

                {/* Signatures & Seal Footer */}
                <div className="pt-6 sm:pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-5 sm:gap-6 text-xs text-slate-600">
                  <div className="text-center sm:text-left">
                    <p className="font-serif italic text-sm text-slate-800">{cert.instructor_name}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Instructor & Lead Architect</p>
                  </div>

                  {/* Seal Badge */}
                  <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-amber-400 to-amber-600 text-white flex items-center justify-center shadow-lg shadow-amber-200 ring-4 ring-amber-100 shrink-0">
                    <Award className="w-8 h-8" />
                  </div>

                  <div className="text-center sm:text-right">
                    <p className="font-bold text-slate-800">{cert.issue_date}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Issue Date</p>
                  </div>
                </div>

                {/* Verification ID */}
                <div className="text-[10px] text-slate-400 pt-2 flex flex-wrap items-center justify-center gap-1 text-center">
                  <span>Certificate ID:</span>
                  <span className="font-mono font-bold text-slate-600 break-all">{cert.certificate_number}</span>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3">
                <button
                  onClick={handlePrint}
                  className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Download / Print PDF</span>
                </button>
                <a
                  href={cert.verification_url}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition-colors flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  <span>Verify Online</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
