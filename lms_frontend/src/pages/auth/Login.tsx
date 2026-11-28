import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Lock,
  Mail,
  ArrowRight,
  Sparkles,
  KeyRound,
  CheckCircle2,
  X,
  RefreshCw,
  ShieldCheck,
  Eye,
  EyeOff,
  Check,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, isAuthenticated, user, role: currentRole } = useAuth();
  const redirect = searchParams.get('redirect');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Forgot password OTP modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<'email' | 'otp' | 'password'>('email');
  const [resetEmail, setResetEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotInfo, setForgotInfo] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  // Auto-redirect if user is already authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      if (currentRole === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (currentRole === 'instructor' || currentRole === 'staff') {
        navigate('/staff/dashboard', { replace: true });
      } else {
        navigate('/student/dashboard', { replace: true });
      }
    }
  }, [isAuthenticated, user, currentRole, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const loggedUser = await login(email, password);

      // If redirect query param is present, navigate to the target route
      if (redirect && redirect.startsWith('/')) {
        navigate(redirect, { replace: true });
        return;
      }

      const role = loggedUser?.role;
      if (role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (role === 'instructor' || role === 'staff') {
        navigate('/staff/dashboard', { replace: true });
      } else {
        navigate('/student/dashboard', { replace: true });
      }
    } catch {
      setError('Invalid credentials. Please verify email and password.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (fillEmail: string, fillPassword: string) => {
    setEmail(fillEmail);
    setPassword(fillPassword);
  };

  const extractApiError = (err: unknown, fallback: string) => {
    const respData = (err as { response?: { data?: { detail?: string; message?: string } } })?.response?.data;
    return respData?.detail || respData?.message || fallback;
  };

  const openForgotModal = () => {
    setResetEmail(email.trim());
    setOtpCode('');
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setForgotError('');
    setForgotInfo('');
    setForgotStep('email');
    setResendCooldown(0);
    setForgotOpen(true);
  };

  const handleOtpDigitChange = (index: number, rawValue: string) => {
    const digits = rawValue.replace(/\D/g, '');
    if (!digits) {
      const next = otpCode.padEnd(6, ' ').split('');
      next[index] = ' ';
      setOtpCode(next.join('').trimEnd());
      return;
    }

    if (digits.length > 1) {
      const pasted = digits.slice(0, 6);
      setOtpCode(pasted);
      const focusIdx = Math.min(pasted.length, 5);
      otpInputRefs.current[focusIdx]?.focus();
      return;
    }

    const chars = otpCode.padEnd(6, ' ').split('');
    chars[index] = digits;
    setOtpCode(chars.join('').replace(/\s+$/, ''));
    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      const currentChar = otpCode[index] || '';
      if (!currentChar && index > 0) {
        e.preventDefault();
        const chars = otpCode.padEnd(6, ' ').split('');
        chars[index - 1] = ' ';
        setOtpCode(chars.join('').replace(/\s+$/, ''));
        otpInputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedDigits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pastedDigits) return;
    setOtpCode(pastedDigits);
    const focusIdx = Math.min(pastedDigits.length, 5);
    otpInputRefs.current[focusIdx]?.focus();
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setForgotLoading(true);
    setForgotError('');
    setForgotInfo('');
    try {
      const res = await api.sendPasswordResetOtp(resetEmail.trim());
      setResetEmail(res.email || resetEmail.trim());
      setForgotInfo(
        res.delivery === 'console'
          ? `${res.message} (Development mode: OTP is logged in the backend terminal console.)`
          : res.message
      );
      setForgotStep('otp');
      setResendCooldown(30);
    } catch (err) {
      setForgotError(extractApiError(err, 'Unable to send OTP. Verify your registered email address.'));
    } finally {
      setForgotLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    setForgotError('');
    try {
      await api.verifyPasswordResetOtp(resetEmail.trim(), otpCode.replace(/\s/g, ''));
      setForgotInfo('OTP verified. Enter your new password below.');
      setForgotStep('password');
    } catch (err) {
      setForgotError(extractApiError(err, 'Invalid or expired OTP code.'));
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setForgotError('New password and confirmation password do not match.');
      return;
    }
    setForgotLoading(true);
    setForgotError('');
    try {
      const res = await api.resetPasswordWithOtp({
        email: resetEmail.trim(),
        otp: otpCode.replace(/\s/g, ''),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setEmail(resetEmail.trim());
      setPassword('');
      setError('');
      setSuccessMessage(res.message || 'Password updated successfully. Please sign in.');
      setForgotOpen(false);
    } catch (err) {
      setForgotError(extractApiError(err, 'Failed to reset password. Check password requirements and try again.'));
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6">
        
        {/* Header */}
        <div className="text-center space-y-2">
          <Link to="/" className="inline-block">
            <img src="/logo_of_MKE.webp" alt="Money Krishna Education" className="h-10 w-auto mx-auto object-contain" />
          </Link>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Sign In to Your Workspace
          </h2>
          <p className="text-xs text-slate-500">
            Access your student, staff, instructor, or admin dashboard.
          </p>
        </div>

        {/* Quick Backend Fill Buttons */}
        <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-100 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-900">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>1-Click Role Accounts (Seeded PostgreSQL)</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => handleQuickFill('student@lmsplatform.com', 'StudentPassword123!')}
              className="py-1.5 px-2 bg-white rounded-lg text-[11px] font-bold text-slate-700 hover:text-emerald-700 hover:border-emerald-300 border border-slate-200 shadow-2xs transition-colors"
            >
              🎓 Student
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill('staff@lmsplatform.com', 'StaffPassword123!')}
              className="py-1.5 px-2 bg-white rounded-lg text-[11px] font-bold text-slate-700 hover:text-amber-700 hover:border-amber-300 border border-slate-200 shadow-2xs transition-colors"
            >
              💼 Staff
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill('instructor@lmsplatform.com', 'InstructorPassword123!')}
              className="py-1.5 px-2 bg-white rounded-lg text-[11px] font-bold text-slate-700 hover:text-indigo-700 hover:border-indigo-300 border border-slate-200 shadow-2xs transition-colors"
            >
              👨‍🏫 Instructor
            </button>
            <button
              type="button"
              onClick={() => handleQuickFill('admin@lmsplatform.com', 'AdminPassword123!')}
              className="py-1.5 px-2 bg-white rounded-lg text-[11px] font-bold text-purple-700 hover:border-purple-300 border border-purple-200 shadow-2xs transition-colors ring-1 ring-purple-500/20"
            >
              🛡️ Admin
            </button>
          </div>
        </div>

        {/* Form */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-5">
          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700">Email Address</label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="name@domain.com"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-700">Password</label>
                <button
                  type="button"
                  onClick={openForgotModal}
                  className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-200 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{loading ? 'Authenticating...' : 'Sign In with JWT'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-center text-xs text-slate-500 pt-2 border-t border-slate-100">
            Student accounts are created by staff or administrators.
          </p>
        </div>
      </div>

      {/* Forgot Password OTP Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200/80 overflow-hidden">
            {/* Emerald Header Banner */}
            <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-emerald-600 px-6 py-5 text-white relative">
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label="Close password reset dialog"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors absolute right-5 top-5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[10px] font-bold uppercase tracking-wider text-emerald-50 mb-3">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Security Verification</span>
              </div>

              <div className="flex items-start gap-3 pr-8">
                <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 text-white flex items-center justify-center shrink-0">
                  {forgotStep === 'email' ? (
                    <Mail className="w-5 h-5" />
                  ) : forgotStep === 'otp' ? (
                    <KeyRound className="w-5 h-5" />
                  ) : (
                    <Lock className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-black tracking-tight text-white">
                    {forgotStep === 'email'
                      ? 'Reset Password via OTP'
                      : forgotStep === 'otp'
                      ? 'Enter Verification OTP'
                      : 'Create New Password'}
                  </h3>
                  <p className="text-xs text-emerald-100/90 mt-0.5 leading-relaxed">
                    {forgotStep === 'email'
                      ? 'Enter your registered email to receive a 6-digit security code.'
                      : forgotStep === 'otp'
                      ? `Check ${resetEmail} for your 6-digit verification code.`
                      : 'Choose a strong password to secure your LMS account.'}
                  </p>
                </div>
              </div>

              {/* 3-Step Progress Stepper */}
              <div className="mt-5 grid grid-cols-3 gap-2">
                {[
                  { id: 'email', num: '1', label: 'Email' },
                  { id: 'otp', num: '2', label: 'Verify OTP' },
                  { id: 'password', num: '3', label: 'Password' },
                ].map((step, idx) => {
                  const stepOrder = { email: 0, otp: 1, password: 2 };
                  const currentIdx = stepOrder[forgotStep];
                  const isCompleted = idx < currentIdx;
                  const isActive = idx === currentIdx;
                  return (
                    <div
                      key={step.id}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all ${
                        isActive
                          ? 'bg-white text-emerald-900 shadow-sm'
                          : isCompleted
                          ? 'bg-emerald-500/35 text-white border border-white/25'
                          : 'bg-white/10 text-emerald-100/75'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                          isActive
                            ? 'bg-emerald-600 text-white'
                            : isCompleted
                            ? 'bg-emerald-300 text-emerald-950'
                            : 'bg-white/20 text-white'
                        }`}
                      >
                        {isCompleted ? <Check className="w-2.5 h-2.5" /> : step.num}
                      </span>
                      <span className="truncate">{step.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              {forgotError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {forgotError}
                </div>
              )}

              {forgotInfo && !forgotError && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{forgotInfo}</span>
                </div>
              )}

              {forgotStep === 'email' && (
                <form onSubmit={handleSendOtp} className="space-y-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">Registered Email Address</label>
                    <div className="relative">
                      <input
                        type="email"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        required
                        placeholder="name@domain.com"
                        className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all"
                      />
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      We will send a single-use 6-digit OTP valid for 10 minutes.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setForgotOpen(false)}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-200 flex items-center gap-1.5 disabled:opacity-50 transition-all cursor-pointer"
                    >
                      <span>{forgotLoading ? 'Sending OTP...' : 'Send OTP'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              )}

              {forgotStep === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-4 text-xs">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-700">6-Digit Email OTP</label>
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        Valid for 10 mins
                      </span>
                    </div>

                    <div className="grid grid-cols-6 gap-2 sm:gap-2.5 pt-1">
                      {Array.from({ length: 6 }).map((_, idx) => {
                        const digit = (otpCode[idx] || '').trim();
                        return (
                          <input
                            key={idx}
                            ref={(el) => {
                              otpInputRefs.current[idx] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            autoFocus={idx === 0}
                            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                            maxLength={6}
                            value={digit}
                            onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                            onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                            onPaste={handleOtpPaste}
                            aria-label={`OTP digit ${idx + 1}`}
                            placeholder="•"
                            className={`h-12 sm:h-13 w-full text-center text-lg font-mono font-black rounded-xl border-2 outline-none transition-all ${
                              digit
                                ? 'border-emerald-500 bg-emerald-50/60 text-emerald-900 shadow-xs'
                                : 'border-slate-200 bg-slate-50 text-slate-900 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] bg-slate-50 px-3 py-2.5 rounded-xl border border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep('email');
                        setOtpCode('');
                        setForgotError('');
                        setForgotInfo('');
                      }}
                      className="text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
                    >
                      Change email
                    </button>
                    <button
                      type="button"
                      disabled={forgotLoading || resendCooldown > 0}
                      onClick={() => handleSendOtp()}
                      className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:text-emerald-800 disabled:text-slate-400 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${forgotLoading ? 'animate-spin' : ''}`} />
                      <span>{resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setForgotOpen(false)}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={forgotLoading || otpCode.replace(/\s/g, '').length !== 6}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-200 flex items-center gap-1.5 disabled:opacity-50 transition-all cursor-pointer"
                    >
                      <span>{forgotLoading ? 'Verifying...' : 'Verify OTP'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              )}

              {forgotStep === 'password' && (
                <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">New Password</label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        minLength={8}
                        placeholder="At least 8 characters"
                        className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all"
                      />
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                        className="text-slate-400 hover:text-slate-700 absolute right-3 top-2.5 p-0.5 cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">Confirm New Password</label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        minLength={8}
                        placeholder="Re-enter new password"
                        className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all"
                      />
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="text-slate-400 hover:text-slate-700 absolute right-3 top-2.5 p-0.5 cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Live Password Requirements */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5 text-[11px]">
                    <div className={`flex items-center gap-1.5 font-semibold ${newPassword.length >= 8 ? 'text-emerald-700' : 'text-slate-500'}`}>
                      <CheckCircle2 className={`w-3.5 h-3.5 ${newPassword.length >= 8 ? 'text-emerald-600' : 'text-slate-300'}`} />
                      <span>Minimum 8 characters</span>
                    </div>
                    <div
                      className={`flex items-center gap-1.5 font-semibold ${
                        confirmPassword.length > 0 && newPassword === confirmPassword ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${
                          confirmPassword.length > 0 && newPassword === confirmPassword ? 'text-emerald-600' : 'text-slate-300'
                        }`}
                      />
                      <span>Passwords match</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setForgotOpen(false)}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={forgotLoading || newPassword.length < 8 || newPassword !== confirmPassword}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-200 flex items-center gap-1.5 disabled:opacity-50 transition-all cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{forgotLoading ? 'Updating...' : 'Reset Password'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
