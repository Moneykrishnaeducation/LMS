import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Lock,
  Mail,
  ArrowRight,
  KeyRound,
  CheckCircle2,
  X,
  RefreshCw,
  ShieldCheck,
  Eye,
  EyeOff,
  Check,
  Info,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { TwoFactorChallengeResponse, User } from '../../types';
import { checkStrongPassword, getStrongPasswordError } from '../../utils/passwordValidation';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import loginBgImage from '../../public/login_bg.png';

const MkeBrandMark: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 48 44" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <rect x="9" y="18" width="6.5" height="14" rx="1.2" fill="#4ADE80" />
    <rect x="18" y="12" width="6.5" height="19" rx="1.2" fill="#22C55E" />
    <rect x="27" y="6" width="6.5" height="23" rx="1.2" fill="#16A34A" />
    <path
      d="M4 31.5C14.5 38.5 29.5 34.5 39 20.5L35 19.2L44.5 14L43.2 24.5L40 22.8C30 37.5 13.5 41.5 4 31.5Z"
      fill="#4ADE80"
    />
  </svg>
);

const WaveDivider: React.FC = () => (
  <svg
    viewBox="0 0 440 46"
    preserveAspectRatio="none"
    className="absolute bottom-0 left-0 w-full h-9 sm:h-10 pointer-events-none"
    aria-hidden="true"
  >
    <path
      d="M0,18 C110,44 260,42 440,6 L440,46 L0,46 Z"
      fill="#59C91E"
    />
    <path
      d="M0,26 C115,46 275,45 440,12 L440,46 L0,46 Z"
      fill="#ffffff"
    />
  </svg>
);

const GoogleLogo: React.FC = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.73-2.49 1.16-4.225 1.16-3.24 0-5.99-2.19-6.97-5.14H1.02v3.14C3.055 21.2 7.21 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.03 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.02A11.97 11.97 0 0 0 0 11.7c0 1.94.46 3.77 1.02 5.45l4.01-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.055 2.8 1.02 6.25l4.01 3.14C6.01 6.94 8.76 4.75 12 4.75Z"
    />
  </svg>
);

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, completeTwoFactorLogin, isAuthenticated, isAuthInitialized, user, role: currentRole } = useAuth();
  const redirect = searchParams.get('redirect');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [googleNotice, setGoogleNotice] = useState('');

  // Public signup request modal state (requests require staff/admin approval).
  const [signupOpen, setSignupOpen] = useState(false);
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupError, setSignupError] = useState('');
  const [signupForm, setSignupForm] = useState({
    full_name: '',
    email: '',
    phone_number: '',
    requested_role: 'student' as 'student' | 'staff',
    message: '',
  });

  // Two-Factor Authentication login challenge state
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<TwoFactorChallengeResponse | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [twoFactorLoading, setTwoFactorLoading] = useState(false);
  const [twoFactorError, setTwoFactorError] = useState('');
  const [twoFactorInfo, setTwoFactorInfo] = useState('');
  const [twoFactorResendCooldown, setTwoFactorResendCooldown] = useState(0);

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
  const forgotModalRef = useFocusTrap<HTMLDivElement>(forgotOpen);
  const twoFactorModalRef = useFocusTrap<HTMLDivElement>(Boolean(twoFactorChallenge));
  const signupModalRef = useFocusTrap<HTMLDivElement>(signupOpen);
  useEscapeKey(forgotOpen, () => setForgotOpen(false));
  useEscapeKey(Boolean(twoFactorChallenge), () => setTwoFactorChallenge(null));
  useEscapeKey(signupOpen, () => setSignupOpen(false));

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (twoFactorResendCooldown <= 0) return;
    const timer = setTimeout(() => setTwoFactorResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(timer);
  }, [twoFactorResendCooldown]);

  const navigateAfterLogin = (loggedUser: User) => {
    if (redirect && redirect.startsWith('/') && !redirect.startsWith('//')) {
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
  };

  // Auto-redirect if user is already authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      if (redirect && redirect.startsWith('/') && !redirect.startsWith('//')) {
        navigate(redirect, { replace: true });
      } else if (currentRole === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else if (currentRole === 'instructor' || currentRole === 'staff') {
        navigate('/staff/dashboard', { replace: true });
      } else {
        navigate('/student/dashboard', { replace: true });
      }
    }
  }, [isAuthenticated, user, currentRole, navigate, redirect]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setGoogleNotice('');
    try {
      const loginResult = await login(email, password);

      if ('requires_2fa' in loginResult) {
        setTwoFactorChallenge(loginResult);
        setTwoFactorCode('');
        setTwoFactorError('');
        setTwoFactorInfo(
          loginResult.delivery === 'console'
            ? `${loginResult.message} (Development mode: 2FA OTP is logged in the backend terminal console.)`
            : loginResult.message
        );
        setTwoFactorResendCooldown(loginResult.method === 'email' ? 30 : 0);
        return;
      }

      navigateAfterLogin(loginResult as User);
    } catch {
      setError('Invalid credentials. Please verify email and password.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyTwoFactorLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFactorChallenge) return;
    setTwoFactorLoading(true);
    setTwoFactorError('');
    try {
      const loggedUser = await completeTwoFactorLogin(twoFactorChallenge.challenge_token, twoFactorCode.trim());
      setTwoFactorChallenge(null);
      navigateAfterLogin(loggedUser);
    } catch (err) {
      setTwoFactorError(extractApiError(err, 'Invalid or expired 2FA verification code.'));
    } finally {
      setTwoFactorLoading(false);
    }
  };

  const handleResendTwoFactorOtp = async () => {
    if (!twoFactorChallenge || twoFactorChallenge.method !== 'email') return;
    setTwoFactorLoading(true);
    setTwoFactorError('');
    try {
      const res = await api.resendTwoFactorLoginOtp(twoFactorChallenge.challenge_token);
      setTwoFactorInfo(
        res.delivery === 'console'
          ? `${res.message} (Development mode: 2FA OTP is logged in the backend terminal console.)`
          : res.message
      );
      setTwoFactorResendCooldown(30);
    } catch (err) {
      setTwoFactorError(extractApiError(err, 'Unable to resend 2FA code. Please sign in again.'));
    } finally {
      setTwoFactorLoading(false);
    }
  };

  const handleGoogleContinue = () => {
    setError('');
    setGoogleNotice('Google Sign-In is not enabled on this server yet. Please sign in with your email and password.');
  };

  const extractApiError = (err: unknown, fallback: string) => {
    const respData = (err as { response?: { data?: { detail?: string; message?: string } } })?.response?.data;
    return respData?.detail || respData?.message || fallback;
  };

  const handleSignupRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupLoading(true);
    setSignupError('');
    try {
      const response = await api.submitSignupRequest({
        full_name: signupForm.full_name.trim(),
        email: signupForm.email.trim(),
        phone_number: signupForm.phone_number.trim(),
        requested_role: signupForm.requested_role,
        message: signupForm.message.trim(),
      });
      setSignupOpen(false);
      setSignupForm({ full_name: '', email: '', phone_number: '', requested_role: 'student', message: '' });
      setSuccessMessage(response.message || 'Your signup request has been submitted for review.');
    } catch (err) {
      const responseData = (err as { response?: { data?: Record<string, unknown> } })?.response?.data;
      const firstValidation = responseData
        ? Object.values(responseData).flatMap((value) => Array.isArray(value) ? value : [value])
            .find((value) => typeof value === 'string')
        : undefined;
      setSignupError(typeof firstValidation === 'string' ? firstValidation : extractApiError(err, 'Unable to submit your request. Please try again.'));
    } finally {
      setSignupLoading(false);
    }
  };

  const openSignupModal = () => {
    setSignupError('');
    setSignupOpen(true);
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

  const passwordChecks = checkStrongPassword(newPassword);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const strengthError = getStrongPasswordError(newPassword);
    if (strengthError) {
      setForgotError(strengthError);
      return;
    }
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

  if (!isAuthInitialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-700 border-t-transparent" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-600">Checking your session…</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative pt-[84px] sm:pt-[96px] min-h-screen w-full flex items-center px-4 sm:px-6 lg:px-0 overflow-hidden bg-[#eaf3ff] bg-cover bg-left lg:bg-center bg-no-repeat"
      style={{ backgroundImage: `url(${loginBgImage})`, backgroundSize: 'cover',backgroundPosition: 'fixed' }}
    >
      {/* Subtle scrim on mobile/tablet so card remains readable over hero illustration */}
      <div className="absolute inset-0 bg-white/35 backdrop-blur-[1px] lg:hidden pointer-events-none" />

      <div className="relative z-10 w-full lg:w-[90%] max-w-[1600px] mx-auto flex justify-center lg:justify-end">
        <div className="max-w-[440px] sm:max-w-[465px] lg:max-w-[475px] w-full bg-white rounded-[28px] border border-slate-200/75 shadow-[0_24px_60px_-15px_rgba(10,45,105,0.28)] overflow-hidden">
          {/* Curved Blue & Green Wave Card Header */}
          <div className="relative bg-gradient-to-br from-[#064AB0] via-[#04378A] to-[#03235E] px-6 pt-7 pb-12 text-center text-white overflow-hidden">
            <div className="absolute -top-12 -right-10 w-40 h-40 rounded-full bg-cyan-400/15 blur-2xl pointer-events-none" />
            <div className="absolute -bottom-6 -left-10 w-36 h-36 rounded-full bg-emerald-400/15 blur-2xl pointer-events-none" />

            <Link to="/" className="relative inline-flex items-center justify-center gap-2 mb-3 group">
              <MkeBrandMark className="w-8 h-8 transition-transform group-hover:scale-105" />
              <span className="text-lg font-bold tracking-tight text-white">
                Moneykrishna <span className="text-[#38BDF8]">Education</span>
              </span>
            </Link>

            <h2 className="relative text-xl sm:text-[23px] font-extrabold tracking-tight text-white">
              Sign In to Your Workspace
            </h2>
            <p className="relative text-xs text-blue-100/90 mt-1">
              Access your account, courses and dashboard
            </p>

            <WaveDivider />
          </div>

          {/* Card Body */}
          <div className="px-6 sm:px-7 pt-2 pb-6 space-y-4">
          

            {successMessage && (
              <div role="status" className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>{successMessage}</span>
              </div>
            )}

            {error && (
              <div role="alert" className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {error}
              </div>
            )}

            {googleNotice && (
              <div role="status" className="p-3 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-medium flex items-start gap-2">
                <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{googleNotice}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Mail className="w-3.5 h-3.5 text-[#0B3B75]" />
                  <span>Email Address</span>
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="Enter your email address"
                  className="w-full px-4 py-3 text-xs sm:text-[13px] bg-slate-100/85 border border-slate-200/90 rounded-full focus:bg-white focus:border-[#0C63E4] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all placeholder:text-slate-400"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Lock className="w-3.5 h-3.5 text-[#0B3B75]" />
                    <span>Password</span>
                  </label>
                  <button
                    type="button"
                    onClick={openForgotModal}
                    className="text-xs font-semibold text-[#0C63E4] hover:text-[#084BB5] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="Enter your password"
                    className="w-full pl-4 pr-11 py-3 text-xs sm:text-[13px] bg-slate-100/85 border border-slate-200/90 rounded-full focus:bg-white focus:border-[#0C63E4] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all placeholder:text-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="text-slate-400 hover:text-slate-700 absolute right-3.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-full bg-gradient-to-r from-[#0956CA] via-[#1B8494] to-[#43B226] hover:from-[#084BB3] hover:via-[#167382] hover:to-[#389B1E] text-white font-bold text-xs sm:text-sm shadow-lg shadow-blue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <span>{loading ? 'Login...' : 'Login'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={openSignupModal}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-5 py-2.5 text-xs font-bold text-[#0956CA] transition-all hover:border-blue-300 hover:bg-blue-100 focus:outline-none focus:ring-4 focus:ring-blue-500/10"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                Request an Account
              </button>
            </div>

            <p className="text-center text-[11px] text-slate-500 pt-1">
              New accounts are reviewed and created by staff or administrators.
            </p>
          </div>
        </div>
      </div>

      {/* Signup Request Modal */}
      {signupOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 lms-fade-in">
          <div
            ref={signupModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="signup-request-title"
            className="w-full max-w-lg overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_24px_60px_-15px_rgba(10,45,105,0.38)] lms-scale-in"
          >
            <div className="relative overflow-hidden bg-gradient-to-br from-[#064AB0] via-[#04378A] to-[#03235E] px-6 pb-6 pt-6 text-white">
              <button
                type="button"
                onClick={() => setSignupOpen(false)}
                aria-label="Close signup request dialog"
                className="absolute right-5 top-5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-50">
                <UserPlus className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />
                Account access
              </div>
              <h3 id="signup-request-title" className="pr-10 text-xl font-black tracking-tight">
                Request an Account
              </h3>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-blue-100/90">
                Submit your details. Our admin or staff team will review your request before an account is created.
              </p>
            </div>

            <form onSubmit={handleSignupRequest} className="space-y-3.5 px-6 py-5">
              {signupError && (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                  {signupError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="signup-full-name" className="text-xs font-bold text-slate-800">Full name</label>
                  <input
                    id="signup-full-name"
                    type="text"
                    autoFocus
                    required
                    maxLength={180}
                    value={signupForm.full_name}
                    onChange={(e) => setSignupForm((prev) => ({ ...prev, full_name: e.target.value }))}
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs outline-none transition focus:border-[#0C63E4] focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="signup-email" className="text-xs font-bold text-slate-800">Email address</label>
                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={signupForm.email}
                    onChange={(e) => setSignupForm((prev) => ({ ...prev, email: e.target.value }))}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs outline-none transition focus:border-[#0C63E4] focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="signup-phone" className="text-xs font-bold text-slate-800">Phone number</label>
                  <input
                    id="signup-phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={25}
                    value={signupForm.phone_number}
                    onChange={(e) => setSignupForm((prev) => ({ ...prev, phone_number: e.target.value }))}
                    placeholder="Enter phone number"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs outline-none transition focus:border-[#0C63E4] focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="signup-role" className="text-xs font-bold text-slate-800">Account type</label>
                  <select
                    id="signup-role"
                    value={signupForm.requested_role}
                    onChange={(e) => setSignupForm((prev) => ({ ...prev, requested_role: e.target.value as 'student' | 'staff' }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs outline-none transition focus:border-[#0C63E4] focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  >
                    <option value="student">Student</option>
                    <option value="staff">Staff / Instructor</option>
                  </select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="signup-message" className="text-xs font-bold text-slate-800">Message <span className="font-normal text-slate-400">(optional)</span></label>
                  <textarea
                    id="signup-message"
                    rows={3}
                    maxLength={2000}
                    value={signupForm.message}
                    onChange={(e) => setSignupForm((prev) => ({ ...prev, message: e.target.value }))}
                    placeholder="Tell us which course or access you need..."
                    className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs outline-none transition focus:border-[#0C63E4] focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-3 text-[11px] leading-relaxed text-blue-900">
                Submitting this form does not create an account immediately. You will receive an update after the team reviews your request.
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  disabled={signupLoading}
                  onClick={() => setSignupOpen(false)}
                  className="rounded-full bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-200 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={signupLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0956CA] via-[#1B8494] to-[#43B226] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {signupLoading ? 'Submitting...' : 'Submit Request'}
                  {!signupLoading && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Forgot Password OTP Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 lms-fade-in">
          <div
            ref={forgotModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-password-modal-title"
            className="bg-white rounded-[28px] max-w-md w-full shadow-[0_24px_60px_-15px_rgba(10,45,105,0.38)] border border-slate-200/80 overflow-hidden lms-scale-in"
          >
            {/* Curved Royal Blue & Green Wave Modal Header */}
            <div className="bg-gradient-to-br from-[#064AB0] via-[#04378A] to-[#03235E] px-6 pt-5 pb-11 text-white relative overflow-hidden">
              <div className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-cyan-400/15 blur-2xl pointer-events-none" />

              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                aria-label="Close password reset dialog"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors absolute right-5 top-5 cursor-pointer z-10"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[10px] font-bold uppercase tracking-wider text-blue-50 mb-3">
                <ShieldCheck className="w-3.5 h-3.5 text-[#4ADE80]" />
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
                  <h3 id="forgot-password-modal-title" className="text-lg font-black tracking-tight text-white">
                    {forgotStep === 'email'
                      ? 'Reset Password via OTP'
                      : forgotStep === 'otp'
                      ? 'Enter Verification OTP'
                      : 'Create New Password'}
                  </h3>
                  <p className="text-xs text-blue-100/90 mt-0.5 leading-relaxed">
                    {forgotStep === 'email'
                      ? 'Enter your registered email to receive a 6-digit security code.'
                      : forgotStep === 'otp'
                      ? `Check ${resetEmail} for your 6-digit verification code.`
                      : 'Choose a strong password to secure your LMS account.'}
                  </p>
                </div>
              </div>

              {/* 3-Step Progress Stepper */}
              <div className="mt-5 grid grid-cols-3 gap-2 relative z-10">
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
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-bold transition-all ${
                        isActive
                          ? 'bg-white text-[#04378A] shadow-sm'
                          : isCompleted
                          ? 'bg-emerald-500/30 text-white border border-emerald-300/40'
                          : 'bg-white/10 text-blue-100/80'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                          isActive
                            ? 'bg-[#0C63E4] text-white'
                            : isCompleted
                            ? 'bg-[#4ADE80] text-[#03235E]'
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

              <WaveDivider />
            </div>

            {/* Modal Body */}
            <div className="px-6 pt-2 pb-6 space-y-4">
              {forgotError && (
                <div role="alert" className="p-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold">
                  {forgotError}
                </div>
              )}

              {forgotInfo && !forgotError && (
                <div role="status" className="p-2.5 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-[11px] font-semibold flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0C63E4] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{forgotInfo}</span>
                </div>
              )}

              {forgotStep === 'email' && (
                <form onSubmit={handleSendOtp} className="space-y-3 text-xs">
                  <div className="space-y-1">
                    <label htmlFor="forgot-reset-email" className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800">
                      <Mail className="w-3.5 h-3.5 text-[#0B3B75]" aria-hidden="true" />
                      <span>Registered Email Address</span>
                    </label>
                    <input
                      id="forgot-reset-email"
                      type="email"
                      autoFocus
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                      placeholder="Enter your registered email"
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-100/85 border border-slate-200/90 rounded-full focus:bg-white focus:border-[#0C63E4] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all placeholder:text-slate-400"
                    />
                    <p className="text-[10.5px] text-slate-500 pl-1">
                      We will send a single-use 6-digit OTP valid for 10 minutes.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setForgotOpen(false)}
                      className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="px-4 py-2 rounded-full bg-gradient-to-r from-[#0956CA] via-[#1B8494] to-[#43B226] hover:from-[#084BB3] hover:via-[#167382] hover:to-[#389B1E] text-white text-xs font-bold shadow-md shadow-blue-500/20 flex items-center gap-1.5 disabled:opacity-50 transition-all cursor-pointer"
                    >
                      <span>{forgotLoading ? 'Sending OTP...' : 'Send OTP'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              )}

              {forgotStep === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-3 text-xs">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label id="forgot-otp-label" htmlFor="forgot-otp-digit-0" className="text-[11px] font-bold text-slate-800">6-Digit Email OTP</label>
                      <span className="text-[10.5px] font-semibold text-[#0C63E4] bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                        Valid for 10 mins
                      </span>
                    </div>

                    <div role="group" aria-labelledby="forgot-otp-label" className="grid grid-cols-6 gap-2 pt-0.5">
                      {Array.from({ length: 6 }).map((_, idx) => {
                        const digit = (otpCode[idx] || '').trim();
                        return (
                          <input
                            key={idx}
                            id={`forgot-otp-digit-${idx}`}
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
                            className={`h-10 sm:h-11 w-full text-center text-base font-mono font-black rounded-xl border-2 outline-none transition-all ${
                              digit
                                ? 'border-[#0C63E4] bg-blue-50/70 text-[#04378A] shadow-xs'
                                : 'border-slate-200 bg-slate-100/80 text-slate-900 focus:bg-white focus:border-[#0C63E4] focus:ring-4 focus:ring-blue-500/10'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] bg-slate-50 px-3 py-2 rounded-full border border-slate-200/70">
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
                      className="inline-flex items-center gap-1 font-bold text-[#0C63E4] hover:text-[#084BB5] disabled:text-slate-400 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${forgotLoading ? 'animate-spin' : ''}`} />
                      <span>{resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setForgotOpen(false)}
                      className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={forgotLoading || otpCode.replace(/\s/g, '').length !== 6}
                      className="px-4 py-2 rounded-full bg-gradient-to-r from-[#0956CA] via-[#1B8494] to-[#43B226] hover:from-[#084BB3] hover:via-[#167382] hover:to-[#389B1E] text-white text-xs font-bold shadow-md shadow-blue-500/20 flex items-center gap-1.5 disabled:opacity-50 transition-all cursor-pointer"
                    >
                      <span>{forgotLoading ? 'Verifying...' : 'Verify OTP'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              )}

              {forgotStep === 'password' && (
                <form onSubmit={handleResetPassword} className="space-y-3 text-xs">
                  <div className="space-y-1">
                    <label htmlFor="forgot-new-password" className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800">
                      <Lock className="w-3.5 h-3.5 text-[#0B3B75]" aria-hidden="true" />
                      <span>New Password</span>
                    </label>
                    <div className="relative">
                      <input
                        id="forgot-new-password"
                        type={showNewPassword ? 'text' : 'password'}
                        autoFocus
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        minLength={8}
                        placeholder="Min 8 chars, letter, number & symbol"
                        className="w-full pl-3.5 pr-10 py-2.5 text-xs bg-slate-100/85 border border-slate-200/90 rounded-full focus:bg-white focus:border-[#0C63E4] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all placeholder:text-slate-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                        className="text-slate-400 hover:text-slate-700 absolute right-3 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                      >
                        {showNewPassword ? <EyeOff className="w-3.5 h-3.5" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="forgot-confirm-password" className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800">
                      <Lock className="w-3.5 h-3.5 text-[#0B3B75]" aria-hidden="true" />
                      <span>Confirm New Password</span>
                    </label>
                    <div className="relative">
                      <input
                        id="forgot-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        minLength={8}
                        placeholder="Re-enter new password"
                        className="w-full pl-3.5 pr-10 py-2.5 text-xs bg-slate-100/85 border border-slate-200/90 rounded-full focus:bg-white focus:border-[#0C63E4] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all placeholder:text-slate-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="text-slate-400 hover:text-slate-700 absolute right-3 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Live Password Requirements */}
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1 text-[10.5px]">
                    {[
                      { ok: passwordChecks.hasMinLength, label: 'Minimum 8 characters' },
                      { ok: passwordChecks.hasLetter, label: 'At least one letter (A-Z or a-z)' },
                      { ok: passwordChecks.hasNumber, label: 'At least one number (0-9)' },
                      { ok: passwordChecks.hasSymbol, label: 'At least one symbol (!@#$%^&*)' },
                      {
                        ok: newPassword.length > 0 && passwordChecks.hasNoSpaces,
                        label: 'No spaces',
                      },
                      {
                        ok: confirmPassword.length > 0 && newPassword === confirmPassword,
                        label: 'Passwords match',
                      },
                    ].map((req) => (
                      <div
                        key={req.label}
                        className={`flex items-center gap-1.5 font-semibold ${req.ok ? 'text-emerald-700' : 'text-slate-500'}`}
                      >
                        <CheckCircle2 className={`w-3.5 h-3.5 ${req.ok ? 'text-emerald-600' : 'text-slate-300'}`} />
                        <span>{req.label}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2.5 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setForgotOpen(false)}
                      className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={forgotLoading || !passwordChecks.isStrong || newPassword !== confirmPassword}
                      className="px-4 py-2 rounded-full bg-gradient-to-r from-[#0956CA] via-[#1B8494] to-[#43B226] hover:from-[#084BB3] hover:via-[#167382] hover:to-[#389B1E] text-white text-xs font-bold shadow-md shadow-blue-500/20 flex items-center gap-1.5 disabled:opacity-50 transition-all cursor-pointer"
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

      {/* Two-Factor Authentication Login Challenge Modal */}
      {twoFactorChallenge && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 lms-fade-in">
          <div
            ref={twoFactorModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="two-factor-modal-title"
            className="bg-white rounded-[28px] max-w-md w-full shadow-[0_24px_60px_-15px_rgba(10,45,105,0.38)] border border-slate-200/80 overflow-hidden lms-scale-in"
          >
            <div className="bg-gradient-to-br from-[#064AB0] via-[#04378A] to-[#03235E] px-6 pt-5 pb-11 text-white relative overflow-hidden">
              <button
                type="button"
                onClick={() => setTwoFactorChallenge(null)}
                aria-label="Close 2FA verification dialog"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors absolute right-5 top-5 cursor-pointer z-10"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[10px] font-bold uppercase tracking-wider text-blue-50 mb-3">
                <ShieldCheck className="w-3.5 h-3.5 text-[#4ADE80]" />
                <span>Two-Factor Authentication</span>
              </div>

              <div className="flex items-start gap-3 pr-8">
                <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 text-white flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="two-factor-modal-title" className="text-lg font-black tracking-tight text-white">
                    Verify Your Sign-In
                  </h3>
                  <p className="text-xs text-blue-100/90 mt-0.5 leading-relaxed">
                    {twoFactorChallenge.method === 'totp'
                      ? 'Enter the 6-digit code from your Authenticator app (or a backup recovery code).'
                      : `Enter the 6-digit verification code sent to ${twoFactorChallenge.email || 'your email'} (or a backup code).`}
                  </p>
                </div>
              </div>

              <WaveDivider />
            </div>

            <div className="px-6 pt-2 pb-6 space-y-4">
              {twoFactorError && (
                <div role="alert" className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {twoFactorError}
                </div>
              )}

              {twoFactorInfo && !twoFactorError && (
                <div role="status" className="p-3 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0C63E4] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{twoFactorInfo}</span>
                </div>
              )}

              <form onSubmit={handleVerifyTwoFactorLogin} className="space-y-4 text-xs">
                <div className="space-y-1.5">
                  <label htmlFor="two-factor-login-code" className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                    <KeyRound className="w-3.5 h-3.5 text-[#0B3B75]" />
                    <span>6-Digit Code or Backup Recovery Code</span>
                  </label>
                  <input
                    id="two-factor-login-code"
                    type="text"
                    autoFocus
                    required
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value)}
                    placeholder="e.g. 123456 or ABCD-EFGH"
                    className="w-full px-4 py-3 text-center text-sm font-mono font-bold tracking-widest bg-slate-100/85 border border-slate-200/90 rounded-full focus:bg-white focus:border-[#0C63E4] focus:ring-4 focus:ring-blue-500/10 outline-none transition-all placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-slate-400"
                  />
                </div>

                {twoFactorChallenge.method === 'email' && (
                  <div className="flex items-center justify-between text-[11px] bg-slate-50 px-3.5 py-2.5 rounded-full border border-slate-200/70">
                    <span className="text-slate-500">Didn&apos;t receive the code?</span>
                    <button
                      type="button"
                      disabled={twoFactorLoading || twoFactorResendCooldown > 0}
                      onClick={handleResendTwoFactorOtp}
                      className="inline-flex items-center gap-1 font-bold text-[#0C63E4] hover:text-[#084BB5] disabled:text-slate-400 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${twoFactorLoading ? 'animate-spin' : ''}`} />
                      <span>
                        {twoFactorResendCooldown > 0 ? `Resend in ${twoFactorResendCooldown}s` : 'Resend Code'}
                      </span>
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setTwoFactorChallenge(null)}
                    className="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={twoFactorLoading || !twoFactorCode.trim()}
                    className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#0956CA] via-[#1B8494] to-[#43B226] hover:from-[#084BB3] hover:via-[#167382] hover:to-[#389B1E] text-white font-bold shadow-md shadow-blue-500/20 flex items-center gap-1.5 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    <span>{twoFactorLoading ? 'Verifying...' : 'Verify & Sign In'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
