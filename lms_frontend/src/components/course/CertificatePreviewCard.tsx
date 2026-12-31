import React, { useId } from 'react';
import { CertificateTemplate } from '../../types';
import emeraldArtwork from '../../assets/certificate-emerald-artwork.png';
import './CertificatePreviewCard.css';

interface CertificatePreviewCardProps {
  studentName: string;
  courseTitle: string;
  certificateNumber: string;
  verificationCode?: string;
  issueDate?: string;
  gradePercentage?: number;
  organizationName?: string;
  verificationUrl?: string;
  template?: CertificateTemplate | null;
}

function shade(hex: string, target: number, amount: number) {
  const value = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : '00583d';
  return '#' + [0, 2, 4].map((offset) => {
    const channel = parseInt(value.slice(offset, offset + 2), 16);
    return Math.round(channel + (target - channel) * amount).toString(16).padStart(2, '0');
  }).join('');
}

// The scalloped edge stays crisp at preview and print sizes.
const sealOutline = Array.from({ length: 320 }, (_, index) => {
  const angle = index * Math.PI * 2 / 320 - Math.PI / 2;
  const radius = 63 + 3.2 * Math.cos(16 * angle);
  return `${index ? 'L' : 'M'}${(90 + radius * Math.cos(angle)).toFixed(2)} ${(76 + radius * Math.sin(angle)).toFixed(2)}`;
}).join(' ') + ' Z';

export const CertificatePreviewCard: React.FC<CertificatePreviewCardProps> = ({
  studentName,
  courseTitle,
  certificateNumber,
  verificationCode,
  issueDate,
  gradePercentage,
  organizationName = 'Money Krishna Education',
  verificationUrl,
  template,
}) => {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const accent = template?.accent_color;
  const green = !accent || accent.toLowerCase() === '#0f766e' ? '#00583d' : accent;
  const useReferenceArtwork = !template?.background_url &&
    (!accent || ['#0f766e', '#00583d'].includes(accent.toLowerCase()));
  const subtitle = template?.subtitle || 'Certificate of Completion';
  const date = issueDate ? new Date(issueDate) : new Date();
  const formattedDate = Number.isNaN(date.getTime()) ? (issueDate || '') : date.toLocaleDateString('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
  const placeholders: Record<string, string> = {
    student_name: studentName,
    course_title: courseTitle,
    issue_date: formattedDate,
    certificate_number: certificateNumber,
    verification_code: verificationCode || '',
    grade_percentage: gradePercentage === undefined || gradePercentage === null ? '' : String(gradePercentage),
    organization_name: organizationName,
  };
  const renderedBody = (template?.body_text ||
    'This is to certify that {student_name} has successfully completed {course_title}.')
    .replace(/\\{\\s*([a-z_]+)\\s*\\}/gi, (match, key: string) =>
      Object.prototype.hasOwnProperty.call(placeholders, key.toLowerCase())
        ? placeholders[key.toLowerCase()]
        : match
    );
  const nameSize = Math.min(7.2, 105 / Math.max(studentName.length, 1));
  const bodySize = renderedBody.length > 300 ? 1.05 : renderedBody.length > 200 ? 1.2 : renderedBody.length > 130 ? 1.4 : 1.65;
  const resolvedVerificationUrl = verificationUrl
    ? (verificationUrl.startsWith('http') ? verificationUrl : `${window.location.origin}${verificationUrl.startsWith('/') ? '' : '/'}${verificationUrl}`)
    : '';

  return (
    <div className="certificate-artwork">
      {useReferenceArtwork ? (
        <img className="certificate-reference-artwork" src={emeraldArtwork} alt="" />
      ) : template?.background_url ? (
        <img className="certificate-custom-background" src={template.background_url} alt="" />
      ) : (
        <svg className="certificate-background" viewBox="0 0 1200 848" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#a87512" />
              <stop offset="20%" stopColor="#f6dc72" />
              <stop offset="40%" stopColor="#fff1a2" />
              <stop offset="63%" stopColor="#bd8b1d" />
              <stop offset="82%" stopColor="#efd160" />
              <stop offset="100%" stopColor="#a97713" />
            </linearGradient>
            <linearGradient id={`${id}-green`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={shade(green, 0, .32)} />
              <stop offset="48%" stopColor={green} />
              <stop offset="100%" stopColor={shade(green, 0, .48)} />
            </linearGradient>
            <linearGradient id={`${id}-ivory`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#f0ece4" />
            </linearGradient>
          </defs>
          <rect width="1200" height="848" fill={`url(#${id}-green)`} />
          <path d="M780 0H825C1000 138 1130 300 1200 485V565C1120 330 984 145 780 0Z"
            fill={shade(green, 0, .22)} opacity=".75" />
          <path d="M1090 0H1114C1170 315 1060 622 823 848H790C1025 603 1140 300 1090 0Z"
            fill={shade(green, 255, .12)} opacity=".6" />
          <path d="M620 0H735C860 85 965 190 1040 302L1000 355C900 195 770 82 620 0Z"
            fill={`url(#${id}-gold)`} />
          <path d="M0 0H620C805 86 961 247 1002 425C1002 591 864 752 742 848H0Z"
            fill={`url(#${id}-ivory)`} />
          <path d="M0 0H620C795 87 928 250 932 426C944 590 813 755 680 848H0Z" fill="#fdfdfc" />
          <path d="M1020 0H1074C1134 311 1003 620 770 848H716C953 603 1080 308 1020 0Z"
            fill={`url(#${id}-gold)`} />
          <path d="M1020 0C1080 308 953 603 716 848" fill="none" stroke="#fff1ad" strokeWidth="2" opacity=".8" />
        </svg>
      )}

      {!useReferenceArtwork && <div className="certificate-brand">
        <strong>Money Krishna Education</strong>
        <span>Enterprise Learning Management</span>
      </div>}

      <div className="certificate-heading">
        <h2>Certificate</h2>
        <p>{subtitle}</p>
      </div>
      <p className="certificate-presentation">This certificate is proudly presented<br />to</p>
      <div className="certificate-recipient" style={{ fontSize: `${Math.max(2.1, nameSize)}cqw` }}>
        {studentName}
      </div>
      <p className="certificate-body" style={{ fontSize: `${bodySize}cqw` }}>{renderedBody}</p>

      <div className="certificate-date">
        <strong>Date</strong>
        <span>{formattedDate}</span>
      </div>
      {!useReferenceArtwork && <svg className="certificate-seal" viewBox="0 0 180 230" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-seal-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#95630d" />
            <stop offset="30%" stopColor="#f8df78" />
            <stop offset="53%" stopColor="#bd8d20" />
            <stop offset="75%" stopColor="#ffe78a" />
            <stop offset="100%" stopColor="#a57512" />
          </linearGradient>
          <radialGradient id={`${id}-seal-green`} cx="32%" cy="22%" r="85%">
            <stop offset="0%" stopColor={shade(green, 255, .28)} />
            <stop offset="100%" stopColor={shade(green, 0, .38)} />
          </radialGradient>
        </defs>
        <g fill={`url(#${id}-seal-gold)`}>
          <path d="M62 112L20 205L45 198L56 219L99 139Z" />
          <path d="M118 112L160 205L135 198L124 219L81 139Z" />
          <path d={sealOutline} />
        </g>
        <circle cx="90" cy="76" r="55" fill={`url(#${id}-seal-green)`} stroke="#91640f" strokeWidth="2" />
        <circle cx="90" cy="76" r="49" fill="none" stroke="#f1d477" strokeWidth="1.6" />
        <g fill="#f5da79" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="bold">
          <text x="90" y="55" fontSize="17">★ ★ ★</text>
          <text x="90" y="77" fontSize="13">OFFICIAL</text>
          <text x="90" y="92" fontSize="13">SEAL</text>
          <text x="90" y="109" fontSize="13">★ ★ ★</text>
        </g>
      </svg>}
      <div className="certificate-signature">
        <strong>Signature</strong>
        <span>{template?.signatory_name || 'Program Director'}</span>
        <small>{template?.signatory_title || 'Money Krishna Education'}</small>
      </div>
      {resolvedVerificationUrl && <div className="certificate-qr">
        <img src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=1&data=${encodeURIComponent(resolvedVerificationUrl)}`} alt="Scan to verify certificate" />
        <span>SCAN TO VERIFY</span>
      </div>}
      <div className="certificate-credential">
        <span>Credential ID: {certificateNumber}</span>
        {verificationCode && <span>Verification: {verificationCode}</span>}
      </div>
    </div>
  );
};
