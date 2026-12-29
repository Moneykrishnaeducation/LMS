import type { Certificate } from '../types';

export function certificateVerificationPath(certificate: Pick<Certificate, 'verification_code' | 'certificate_number'>) {
  const code = certificate.verification_code || certificate.certificate_number;
  return `/certificates/verify/${encodeURIComponent(code)}`;
}
