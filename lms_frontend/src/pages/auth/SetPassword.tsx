import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api';
import { checkStrongPassword, getStrongPasswordError } from '../../utils/passwordValidation';
import loginBgImage from '../../public/login_bg.webp';

export const SetPassword: React.FC = () => {
  const [searchParams] = useSearchParams();
  const uid = searchParams.get('uid') || '';
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const passwordChecks = useMemo(() => checkStrongPassword(password), [password]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const strengthError = getStrongPasswordError(password);
    if (strengthError) {
      setError(strengthError);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!uid || !token) {
      setError('This account setup link is incomplete. Please contact the LMS team for a new invitation.');
      return;
    }

    setLoading(true);
    try {
      const response = await api.setSignupPassword({
        uid,
        token,
        password,
        confirm_password: confirmPassword,
      });
      setSuccess(response.message || 'Your password has been set successfully. You can now sign in.');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      const data = (err as { response?: { data?: Record<string, unknown> } })?.response?.data;
      const firstMessage = data
        ? Object.values(data).flatMap((value) => Array.isArray(value) ? value : [value])
            .find((value) => typeof value === 'string')
        : undefined;
      setError(typeof firstMessage === 'string' ? firstMessage : 'Unable to set your password. The link may have expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-slate-900 px-4 py-10">
      <div
        aria-hidden="true"
        className="absolute inset-0 scale-105 bg-cover bg-center bg-no-repeat blur-md"
        style={{ backgroundImage: `url(${loginBgImage})` }}
      />
      <div aria-hidden="true" className="absolute inset-0 bg-slate-950/35 backdrop-blur-[3px]" />
      <section className="relative z-10 w-full max-w-md overflow-hidden rounded-[28px] border border-white/50 bg-white/95 shadow-[0_24px_70px_-18px_rgba(10,35,75,0.45)] backdrop-blur-xl">
        <header className="relative overflow-hidden bg-gradient-to-br from-[#064AB0] via-[#04378A] to-[#03235E] px-7 pb-8 pt-7 text-center text-white">
          <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-cyan-400/15 blur-2xl" />
          <div className="relative mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/15">
            <ShieldCheck className="h-6 w-6 text-[#4ADE80]" aria-hidden="true" />
          </div>
          <h1 className="relative text-xl font-extrabold tracking-tight">Set Your Account Password</h1>
          <p className="relative mt-1 text-xs text-blue-100/90">
            Create a secure password to access your Moneykrishna Education workspace.
          </p>
        </header>

        <div className="space-y-4 px-6 py-6 sm:px-7">
          {error && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {success ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <p role="status" className="text-sm font-semibold text-slate-800">{success}</p>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0956CA] via-[#1B8494] to-[#43B226] px-5 py-3 text-sm font-bold text-white shadow-md shadow-blue-500/20 transition hover:brightness-105"
              >
                Go to Login <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="setup-password" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Lock className="h-3.5 w-3.5 text-[#0B3B75]" aria-hidden="true" />
                  New password
                </label>
                <div className="relative">
                  <input
                    id="setup-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Create a strong password"
                    className="w-full rounded-full border border-slate-200 bg-slate-100/85 px-4 py-3 pr-11 text-xs outline-none transition focus:border-[#0C63E4] focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="setup-confirm-password" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Lock className="h-3.5 w-3.5 text-[#0B3B75]" aria-hidden="true" />
                  Confirm password
                </label>
                <div className="relative">
                  <input
                    id="setup-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Enter the password again"
                    className="w-full rounded-full border border-slate-200 bg-slate-100/85 px-4 py-3 pr-11 text-xs outline-none transition focus:border-[#0C63E4] focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((value) => !value)}
                    aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-[10.5px]">
                {[
                  { ok: passwordChecks.hasMinLength, label: 'Minimum 8 characters' },
                  { ok: passwordChecks.hasLetter, label: 'At least one letter' },
                  { ok: passwordChecks.hasNumber, label: 'At least one number' },
                  { ok: passwordChecks.hasSymbol, label: 'At least one symbol' },
                  { ok: password.length > 0 && passwordChecks.hasNoSpaces, label: 'No spaces' },
                  { ok: confirmPassword.length > 0 && password === confirmPassword, label: 'Passwords match' },
                ].map((item) => (
                  <div key={item.label} className={item.ok ? 'flex items-center gap-1.5 font-semibold text-emerald-700' : 'flex items-center gap-1.5 font-semibold text-slate-500'}>
                    <CheckCircle2 className={item.ok ? 'h-3.5 w-3.5 text-emerald-600' : 'h-3.5 w-3.5 text-slate-300'} aria-hidden="true" />
                    {item.label}
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={loading || !passwordChecks.isStrong || password !== confirmPassword || !uid || !token}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0956CA] via-[#1B8494] to-[#43B226] px-5 py-3 text-sm font-bold text-white shadow-md shadow-blue-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? 'Saving password...' : 'Set Password'}
                {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </form>
          )}

          <p className="text-center text-[11px] text-slate-500">
            <Link to="/login" className="font-semibold text-[#0C63E4] hover:underline">Back to Login</Link>
          </p>
        </div>
      </section>
    </main>
  );
};

export default SetPassword;
