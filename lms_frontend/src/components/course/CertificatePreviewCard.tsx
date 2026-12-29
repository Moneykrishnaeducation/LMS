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
      className="certificate-artwork relative flex min-h-[520px] w-full flex-col justify-center overflow-hidden rounded-2xl border-[5px] bg-white p-4 text-center shadow-lg sm:min-h-[560px] sm:p-7 print:min-h-0 print:aspect-auto print:rounded-none print:border-[5px] print:p-5 print:shadow-none"
      style={{
        borderColor: accent,
        backgroundImage: template?.background_url ? `url(${template.background_url})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="relative z-10 flex h-full flex-col justify-center rounded-xl border border-slate-200/80 bg-white/95 px-4 py-5 backdrop-blur-[2px] space-y-4 sm:px-8 sm:py-7 sm:space-y-5 print:px-10 print:py-6 print:space-y-4">
        <div className="flex items-center justify-center gap-2">
          <div
            className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm print:h-10 print:w-10"
            style={{ backgroundColor: accent }}
          >
            <Award className="w-6 h-6" />
          </div>
        </div>

        <div>
          <p
            className="text-xs font-extrabold uppercase tracking-[0.22em] print:tracking-[0.3em]"
            style={{ color: accent }}
          >
            {template?.name || 'Official Credential'}
          </p>
          <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl print:text-4xl">
            {subtitle}
          </h2>
        </div>

        <div className="py-2">
          <p className="text-xs uppercase tracking-widest text-slate-400 font-semibold">
            Awarded To
          </p>
          <p className="mt-2 break-words text-3xl font-extrabold text-slate-900 sm:text-4xl print:text-4xl">
            {studentName}
          </p>
        </div>

        <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-600 print:text-base">
          {renderedBody}
        </p>

        <div
          className="mx-auto inline-block max-w-full rounded-lg px-5 py-2 text-sm font-bold text-white shadow-xs print:px-6 print:py-2.5"
          style={{ backgroundColor: accent }}
        >
          {courseTitle}
        </div>

        <div className="mt-2 grid grid-cols-1 items-end gap-3 border-t border-slate-200 pt-4 text-left sm:grid-cols-3 sm:gap-4 print:mt-1 print:pt-3">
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
