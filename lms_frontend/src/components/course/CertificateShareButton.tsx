import React, { useState } from 'react';
import { Share2 } from 'lucide-react';
import type { Certificate } from '../../types';
import { certificateVerificationPath } from '../../utils/certificateVerification';

interface CertificateShareButtonProps {
  certificate: Pick<Certificate, 'certificate_number' | 'verification_code' | 'course_title'>;
}

export function CertificateShareButton({ certificate }: CertificateShareButtonProps) {
  const [notice, setNotice] = useState('');
  const [manualLink, setManualLink] = useState('');
  const canShare = Boolean(certificate.verification_code || certificate.certificate_number);

  const handleShare = async () => {
    setNotice('');
    setManualLink('');
    if (!canShare) return;
    const url = new URL(certificateVerificationPath(certificate), window.location.origin).href;

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Certificate of achievement · ${certificate.course_title}`,
          text: `Verify this certificate for ${certificate.course_title}.`,
          url,
        });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
        // Some browsers expose Web Share but cannot open a share target.
      }
    }

    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);
      setNotice('Certificate link copied.');
    } catch {
      setNotice('Copy the certificate link below.');
      setManualLink(url);
    }
  };

  return (
    <div className="min-w-0">
      <button type="button" onClick={handleShare} disabled={!canShare}
        aria-label={`Share certificate for ${certificate.course_title}`}
        className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-teal-700 hover:bg-teal-50 hover:text-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
        <Share2 className="h-4 w-4" aria-hidden="true" /> Share
      </button>
      {notice && <p role="status" className="mt-1.5 text-xs text-slate-600">{notice}</p>}
      {manualLink && <input aria-label="Certificate share link" readOnly value={manualLink}
        onFocus={event => event.currentTarget.select()}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800" />}
    </div>
  );
}
