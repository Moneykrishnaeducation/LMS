import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, CheckCircle2, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { CertificatePreviewCard } from '../../components/course/CertificatePreviewCard';

interface VerifiedCertificate {
  valid: true;
  certificate_number: string;
  verification_code: string;
  verification_url?: string;
  student_name: string;
  course_title: string;
  issued_at: string | null;
  file_url?: string;
  template_details?: any;
}

type VerificationState =
  | { status: 'idle' | 'loading' | 'invalid' | 'error' }
  | { status: 'valid'; certificate: VerifiedCertificate };

export const CertificateVerification: React.FC = () => {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(code);
  const [result, setResult] = useState<VerificationState>({ status: code ? 'loading' : 'idle' });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setInput(code);
    if (!code) {
      setResult({ status: 'idle' });
      return;
    }
    const controller = new AbortController();
    setResult({ status: 'loading' });
    const verify = async () => {
      try {
        const response = await fetch(`/api/admin/certificates/verify/${encodeURIComponent(code)}/`, {
          signal: controller.signal, credentials: 'omit', cache: 'no-store',
        });
        if (response.status === 404) {
          setResult({ status: 'invalid' });
          return;
        }
        if (!response.ok) throw new Error('Verification unavailable');
        const data: VerifiedCertificate = await response.json();
        if (data.valid !== true) setResult({ status: 'invalid' });
        else setResult({ status: 'valid', certificate: data });
      } catch {
        if (!controller.signal.aborted) setResult({ status: 'error' });
      }
    };
    void verify();
    return () => controller.abort();
  }, [code, retry]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const value = input.trim();
    if (!value) return;
    if (value === code) setRetry(value => value + 1);
    else navigate(`/certificates/verify/${encodeURIComponent(value)}`);
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:py-16">
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-800">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Verify a certificate</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Enter a certificate number or verification code to check its current validity.</p>
        <form onSubmit={submit} className="mt-6 space-y-2">
          <label htmlFor="certificate-code" className="text-sm font-semibold text-slate-800">Certificate number or code</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input id="certificate-code" required value={input} onChange={event => setInput(event.target.value)}
              placeholder="Enter certificate number or code"
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-sm focus:border-teal-700 focus:outline-2 focus:outline-teal-700" />
            <button type="submit" disabled={!input.trim()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal-800 px-5 text-sm font-semibold text-white hover:bg-teal-900 disabled:opacity-50">
              <Search className="h-4 w-4" aria-hidden="true" /> Verify
            </button>
          </div>
        </form>

        <div className="mt-6" aria-live="polite">
          {result.status === 'loading' && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Checking certificate…</p>}
          {result.status === 'invalid' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="flex items-center gap-2 font-semibold"><ShieldAlert className="h-5 w-5" /> Certificate not found or revoked</p>
              <p className="mt-1">Check the number or code and try again.</p>
            </div>
          )}
          {result.status === 'error' && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <p className="font-semibold">Verification is temporarily unavailable.</p>
              <button type="button" onClick={() => setRetry(value => value + 1)} className="mt-2 font-semibold underline">Retry</button>
            </div>
          )}
          {result.status === 'valid' && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 sm:p-5">
              <p className="flex items-center gap-2 font-bold text-emerald-800"><CheckCircle2 className="h-5 w-5" /> Valid certificate</p>
              <dl className="mt-4 space-y-3 text-sm">
                {[
                  ['Recipient', result.certificate.student_name],
                  ['Course', result.certificate.course_title],
                  ['Certificate number', result.certificate.certificate_number],
                  ['Issued', result.certificate.issued_at ? new Date(result.certificate.issued_at).toLocaleDateString() : '—'],
                ].map(([label, value]) => (
                  <div key={label} className="flex flex-wrap justify-between gap-2 border-t border-emerald-200/70 pt-2">
                    <dt className="text-slate-600">{label}</dt><dd className="break-all font-semibold text-slate-900">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-6 overflow-hidden rounded-2xl border border-emerald-200/80 bg-white p-2 shadow-sm">
                <CertificatePreviewCard
                  studentName={result.certificate.student_name}
                  courseTitle={result.certificate.course_title}
                  certificateNumber={result.certificate.certificate_number}
                  verificationCode={result.certificate.verification_code}
                  verificationUrl={result.certificate.verification_url}
                  issueDate={result.certificate.issued_at || undefined}
                  template={result.certificate.template_details}
                />
              </div>
            </div>
          )}
        </div>
        <Link to="/" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-teal-800 hover:underline">
          <Award className="h-4 w-4" aria-hidden="true" /> Back to home
        </Link>
      </section>
    </div>
  );
};
