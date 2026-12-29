import React from 'react';
import { Award } from 'lucide-react';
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
      className="certificate-artwork relative isolate aspect-[1.414/1] w-full overflow-hidden bg-white shadow-xl print:h-[180mm] print:aspect-auto print:w-full print:shadow-none"
      style={{
        border: '1px solid #e7e5e4',
        backgroundImage: template?.background_url ? `url(${template.background_url})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1200 848"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="certificate-gold-sweep" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f8e88a" />
            <stop offset=".48" stopColor="#c99a24" />
            <stop offset="1" stopColor="#f5d96b" />
          </linearGradient>
          <linearGradient id="certificate-green-sweep" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#005b42" />
            <stop offset="1" stopColor="#003d2d" />
          </linearGradient>
        </defs>
        <rect width="1200" height="848" fill="#fff" />
        <path d="M680 0H1200V848H825C1080 610 1050 270 680 0Z" fill="url(#certificate-green-sweep)" />
        <path d="M625 0H680C1050 270 1080 610 825 848H770C1020 610 990 270 625 0Z" fill="url(#certificate-gold-sweep)" />
        <path d="M0 0H625C990 270 1020 610 770 848H0Z" fill="#fff" />
        <path d="M625 0C990 270 1020 610 770 848" fill="none" stroke="#fff4c8" strokeWidth="3" opacity=".9" />
        <rect x="8" y="8" width="1184" height="832" fill="none" stroke="#d8c77e" strokeWidth="2" opacity=".72" />
      </svg>

      <div className="relative z-10 flex h-full w-[74%] flex-col items-center px-[5.5%] pb-[5%] pt-[13%] text-center text-[#29484a]">
        <div className="w-full">
          <h2 className="text-[clamp(20px,4.2vw,58px)] font-black uppercase leading-none tracking-[0.045em] text-[#d7b548]">
            Certificate
          </h2>
          <p className="mt-[1.5%] text-[clamp(10px,2vw,29px)] font-bold uppercase leading-tight tracking-[0.04em] text-[#29484a]">
            {subtitle}
          </p>
          <p className="mt-[3.5%] text-[clamp(8px,1.45vw,19px)] font-bold uppercase leading-snug tracking-[0.025em] text-[#29484a]">
            This certificate is proudly presented
            <br />
            to
          </p>
          <div className="mx-auto mt-[1.5%] w-[78%] border-b border-[#718080] pb-[0.5%]">
            <p className="break-words font-serif text-[clamp(24px,4.4vw,60px)] italic leading-none text-[#29484a]">
              {studentName}
            </p>
          </div>
          <p className="mx-auto mt-[2.5%] max-w-[92%] font-serif text-[clamp(8px,1.2vw,16px)] font-semibold italic leading-[1.35] text-[#40595a]">
            {renderedBody}
          </p>
        </div>

        <div className="mt-auto flex w-full items-end justify-between px-[5%] pb-[1%]">
          <div className="w-[27%] text-center">
            <div className="mb-1 border-t border-[#849293]" />
            <p className="text-[clamp(7px,1.1vw,14px)] font-bold uppercase tracking-wide text-[#d5b34e]">Date</p>
            <p className="mt-1 text-[clamp(7px,1vw,13px)] font-semibold text-[#29484a]">{formattedDate}</p>
          </div>

          <div className="relative -mb-[2%] flex w-[22%] flex-col items-center">
            <div className="relative flex h-[clamp(42px,8vw,104px)] w-[clamp(42px,8vw,104px)] flex-col items-center justify-center rounded-full border-[clamp(3px,.55vw,7px)] border-[#d3a72f] bg-[radial-gradient(circle_at_35%_25%,#18765d,#004b37_72%)] text-center text-[#f8e7a2] shadow-lg ring-2 ring-[#f0d98a]">
              <div className="absolute inset-[9%] rounded-full border border-[#e8cb68]/80" />
              <Award className="h-[24%] w-[24%]" strokeWidth={1.8} />
              <span className="mt-0.5 text-[clamp(5px,.72vw,9px)] font-black uppercase leading-none tracking-wide">Best</span>
              <span className="text-[clamp(5px,.72vw,9px)] font-black uppercase leading-none tracking-wide">Award</span>
              <span className="mt-0.5 text-[clamp(5px,.7vw,8px)] leading-none">✦ ✦ ✦</span>
            </div>
            <div aria-hidden="true" className="flex -mt-[1px]">
              <span className="h-[clamp(12px,2.2vw,28px)] w-[clamp(13px,2.4vw,31px)] -rotate-[18deg] bg-gradient-to-b from-[#f4dc78] to-[#c99a22]" />
              <span className="h-[clamp(12px,2.2vw,28px)] w-[clamp(13px,2.4vw,31px)] rotate-[18deg] bg-gradient-to-b from-[#f4dc78] to-[#c99a22]" />
            </div>
          </div>

          <div className="w-[27%] text-center">
            <div className="mb-1 border-t border-[#849293]" />
            <p className="text-[clamp(7px,1.1vw,14px)] font-bold uppercase tracking-wide text-[#d5b34e]">Signature</p>
            <p className="mt-1 text-[clamp(7px,1vw,13px)] font-semibold text-[#29484a]">{signatoryName}</p>
            <p className="text-[clamp(6px,.8vw,10px)] text-[#647779]">{signatoryTitle}</p>
          </div>
        </div>

        <div className="absolute left-[3%] top-[3.5%] text-left opacity-70">
          <p className="text-[clamp(5px,.7vw,9px)] font-bold uppercase tracking-[0.18em] text-[#29484a]">Money Krishna Education</p>
          <p className="text-[clamp(5px,.6vw,8px)] text-[#647779]">Enterprise Learning Management</p>
        </div>
        <div className="absolute bottom-[2.2%] left-[28%] z-20 w-[38%] text-center">
          <p className="break-all font-mono text-[clamp(5px,.65vw,8px)] text-[#526769]">Credential ID: {certificateNumber}</p>
          {verificationCode && <p className="break-all font-mono text-[clamp(4px,.55vw,7px)] text-[#879393]">Verification: {verificationCode}</p>}
        </div>
      </div>
    </div>
  );
};
