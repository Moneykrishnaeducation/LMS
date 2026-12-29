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
      className="certificate-artwork relative isolate flex min-h-[500px] w-full items-stretch overflow-hidden border-[1px] bg-white p-2 shadow-xl sm:min-h-[540px] sm:p-3 print:h-[180mm] print:min-h-0 print:w-full print:p-2 print:shadow-none"
      style={{
        borderColor: accent,
        backgroundImage: template?.background_url ? `url(${template.background_url})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      {/* Layered corner ribbons echo the formal green-and-gold reference design. */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-28 -top-36 h-[330px] w-[430px] -rotate-[18deg] rounded-[48%] bg-emerald-700 print:-left-24 print:-top-32 print:h-[290px] print:w-[390px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-32 h-[320px] w-[420px] -rotate-[18deg] rounded-[48%] border-[7px] border-amber-300 print:border-[6px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -left-20 -top-28 h-[310px] w-[410px] -rotate-[18deg] rounded-[48%] border-[12px] border-white/90 print:border-[10px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -right-32 h-[360px] w-[470px] -rotate-[18deg] rounded-[48%] bg-emerald-700 print:-bottom-36 print:-right-28 print:h-[320px] print:w-[420px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-36 -right-28 h-[350px] w-[460px] -rotate-[18deg] rounded-[48%] border-[7px] border-amber-300 print:border-[6px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -right-24 h-[340px] w-[450px] -rotate-[18deg] rounded-[48%] border-[12px] border-white/90 print:border-[10px]" />

      <div className="relative z-10 flex min-h-0 w-full flex-col justify-between border border-slate-200 bg-white/95 px-5 py-6 text-center sm:px-10 sm:py-8 print:px-8 print:py-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 text-left">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500 sm:text-[10px]">
              Money Krishna Education
            </p>
            <p className="mt-1 text-[9px] text-slate-400">Enterprise Learning Management</p>
          </div>
          <div className="flex h-[62px] w-[62px] shrink-0 flex-col items-center justify-center rounded-full border-[3px] border-amber-300 bg-emerald-800 text-amber-100 shadow-md ring-4 ring-amber-100/80 sm:h-[72px] sm:w-[72px] print:h-[66px] print:w-[66px]">
            <Award className="h-6 w-6 print:h-5 print:w-5" />
            <span className="mt-0.5 text-[7px] font-black uppercase tracking-wider">Best award</span>
            <span className="text-[7px] leading-none">✦ ✦ ✦</span>
          </div>
        </div>

        <div className="mx-auto w-full max-w-3xl py-3 print:py-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-slate-500 sm:text-xs">
            Official recognition
          </p>
          <h2 className="mt-1 text-3xl font-black uppercase leading-none tracking-[0.04em] text-slate-900 sm:text-5xl print:text-[38px]">
            Certificate
          </h2>
          <p className="mt-2 text-xs font-semibold uppercase tracking-[0.28em] text-slate-400 sm:text-sm">
            {subtitle}
          </p>
          <div className="mx-auto mt-3 h-px w-36 bg-gradient-to-r from-transparent via-amber-400 to-transparent print:mt-2" />
          <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-700 sm:text-xs print:mt-2">
            This certificate is proudly presented to
          </p>
          <p className="mt-2 break-words font-serif text-3xl italic leading-tight text-emerald-800 sm:text-5xl print:mt-1 print:text-[38px]">
            {studentName}
          </p>
          <p className="mx-auto mt-3 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm print:mt-2 print:text-xs">
            {renderedBody}
          </p>
          <div className="mx-auto mt-3 inline-flex max-w-full items-center rounded-md border border-emerald-800/15 bg-emerald-50 px-5 py-1.5 text-xs font-bold uppercase tracking-wide text-emerald-900 print:mt-2">
            {courseTitle}
          </div>
        </div>

        <div className="grid grid-cols-3 items-end gap-3 border-t border-slate-200/90 pt-3 text-left print:pt-2">
          <div className="min-w-0">
            <div className="mb-1 h-px w-full max-w-[110px] bg-slate-400" />
            <p className="text-[8px] font-bold uppercase tracking-wider text-slate-500 sm:text-[9px]">Date issued</p>
            <p className="mt-0.5 text-[10px] font-semibold text-slate-800 sm:text-xs">{formattedDate}</p>
          </div>
          <div className="min-w-0 text-center">
            <div className="mx-auto mb-1 h-px w-full max-w-[150px] bg-slate-400" />
            <p className="text-[8px] font-bold uppercase tracking-wider text-slate-500 sm:text-[9px]">Credential ID</p>
            <p className="mt-0.5 break-all font-mono text-[9px] font-bold text-slate-800 sm:text-[10px]">{certificateNumber}</p>
            {verificationCode && <p className="mt-0.5 break-all font-mono text-[7px] text-slate-400">{verificationCode}</p>}
          </div>
          <div className="min-w-0 text-right">
            <div className="ml-auto mb-1 h-px w-full max-w-[110px] bg-slate-400" />
            <p className="text-[10px] font-bold text-slate-900 sm:text-xs">{signatoryName}</p>
            <p className="mt-0.5 text-[8px] text-slate-500 sm:text-[9px]">{signatoryTitle}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
