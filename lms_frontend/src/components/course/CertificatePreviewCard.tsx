import React from 'react';
import { Award, ShieldCheck } from 'lucide-react';
import { CertificateTemplate } from '../../types';

interface CertificatePreviewCardProps {
  studentName: string;
  courseTitle: string;
  certificateNumber: string;
  verificationCode?: string;
  issueDate?: string;
  template?: CertificateTemplate | null;
}

export const CertificatePreviewCard: React.FC<CertificatePreviewCardProps> = ({
  studentName,
  courseTitle,
  certificateNumber,
  verificationCode,
  issueDate,
  template,
}) => {
  const accent = template?.accent_color || '#0f766e';
  const subtitle = template?.subtitle || 'Certificate of Completion';
  const bodyTemplate =
    template?.body_text ||
    'This is to certify that {student_name} has successfully completed {course_title}.';
  const renderedBody = bodyTemplate
    .replace(/\{student_name\}/gi, studentName)
    .replace(/\{course_title\}/gi, courseTitle);
  const signatoryName = template?.signatory_name || 'Program Director';
  const signatoryTitle = template?.signatory_title || 'MoneyKrishna Education';
  const formattedDate = issueDate
    ? new Date(issueDate).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border-4 bg-white p-8 sm:p-10 shadow-xl text-center"
      style={{
        borderColor: accent,
        backgroundImage: template?.background_url ? `url(${template.background_url})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="relative z-10 rounded-xl bg-white/92 backdrop-blur-[2px] border border-slate-200/80 p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-center gap-2">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-sm"
            style={{ backgroundColor: accent }}
          >
            <Award className="w-6 h-6" />
          </div>
        </div>

        <div>
          <p
            className="text-xs font-extrabold uppercase tracking-[0.22em]"
            style={{ color: accent }}
          >
            {template?.name || 'Official Credential'}
          </p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {subtitle}
          </h2>
        </div>

        <div className="py-2">
          <p className="text-xs uppercase tracking-widest text-slate-400 font-semibold">
            Awarded To
          </p>
          <p className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {studentName}
          </p>
        </div>

        <p className="mx-auto max-w-xl text-sm text-slate-600 leading-relaxed">
          {renderedBody}
        </p>

        <div
          className="inline-block rounded-xl px-4 py-2 text-sm font-bold text-white shadow-xs"
          style={{ backgroundColor: accent }}
        >
          {courseTitle}
        </div>

        <div className="pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end text-left">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
              Issued Date
            </p>
            <p className="text-xs font-bold text-slate-800 mt-0.5">{formattedDate}</p>
          </div>
          <div className="sm:text-center">
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold flex items-center sm:justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Credential ID
            </p>
            <p className="text-xs font-mono font-bold text-slate-800 mt-0.5">{certificateNumber}</p>
            {verificationCode && (
              <p className="text-[10px] font-mono text-slate-400 truncate">{verificationCode}</p>
            )}
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-extrabold text-slate-900">{signatoryName}</p>
            <p className="text-[10px] text-slate-500 font-medium">{signatoryTitle}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
