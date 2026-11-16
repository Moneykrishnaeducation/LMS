import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GraduationCap, Lock, Mail, ArrowRight, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login, isAuthenticated, user, role: currentRole } = useAuth();
  const redirect = searchParams.get('redirect');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
                <span className="text-[11px] text-indigo-600 hover:underline cursor-pointer">
                  Forgot password?
                </span>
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
            Don't have an account yet?{' '}
            <Link
              to={redirect ? `/register?redirect=${encodeURIComponent(redirect)}` : '/register'}
              className="font-bold text-indigo-600 hover:underline"
            >
              Create Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
