import React, { useState } from 'react';
import axios from 'axios';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Edit3,
  Globe,
  Mail,
  Save,
  Sparkles,
  User,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

const getProfileSaveError = (error: unknown): string => {
  if (!axios.isAxiosError(error)) {
    return error instanceof Error ? error.message : 'Your profile could not be saved.';
  }

  const responseData = error.response?.data;
  if (responseData && typeof responseData === 'object') {
    const values = Object.values(responseData).flatMap((value: unknown) =>
      Array.isArray(value)
        ? value.filter((message): message is string => typeof message === 'string')
        : typeof value === 'string' ? [value] : []
    );
    if (values.length > 0) return values.join(' ');
  }

  if (error.response?.status === 401) return 'Your session has expired. Sign in again to save your profile.';
  if (!error.response) return 'The server could not be reached. Check your connection and try again.';
  return error.message || 'Your profile could not be saved.';
};

export const StaffProfile: React.FC = () => {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [headline, setHeadline] = useState(user?.profile?.headline || '');
  const [bio, setBio] = useState(user?.profile?.bio || '');
  const [website, setWebsite] = useState(user?.profile?.website || '');
  const [github, setGithub] = useState(user?.profile?.github_url || '');
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState('');

  const displayName = `${firstName || user?.username || 'Instructor'} ${lastName}`.trim();

  const handleBack = () => {
    if (location.key !== 'default') {
      navigate(-1);
      return;
    }
    navigate('/staff/dashboard', { replace: true });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveError('');
    setSavedSuccess(false);
    try {
      const updatedUser = await api.updateCurrentUser({
        first_name: firstName,
        last_name: lastName,
        profile: {
          headline,
          bio,
          website,
          github_url: github,
        },
      });
      updateUser(updatedUser);
      setSavedSuccess(true);
    } catch (error) {
      console.error('Unable to save staff profile', error);
      setSaveError(getProfileSaveError(error));
    } finally {
      setIsSaving(false);
    }
  };

  const inputClassName = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10';

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      <section className="relative isolate overflow-hidden rounded-[28px] bg-[#102e24] px-5 py-6 text-white shadow-xl shadow-emerald-950/10 sm:px-8 sm:py-8">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_82%_15%,rgba(74,222,128,0.22),transparent_38%),radial-gradient(ellipse_at_8%_100%,rgba(132,204,22,0.12),transparent_34%)]" />
        <div className="absolute -right-10 top-1/2 hidden h-64 w-64 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />
        <div className="absolute -right-1 top-1/2 hidden h-44 w-44 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />

        <div className="relative">
          <button
            type="button"
            onClick={handleBack}
            className="mb-5 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-emerald-50 transition hover:bg-white/10 focus:outline-none focus:ring-4 focus:ring-emerald-300/20"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
        </div>

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          {user?.profile_image ? (
            <img
              src={user.profile_image}
              alt={displayName}
              className="h-20 w-20 shrink-0 rounded-2xl object-cover ring-4 ring-white/15 shadow-lg sm:h-24 sm:w-24"
            />
          ) : (
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-3xl font-black text-emerald-900 ring-4 ring-white/15 shadow-lg sm:h-24 sm:w-24">
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-100/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-emerald-100">
              <Sparkles className="h-3.5 w-3.5" />
              Instructor profile
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{displayName}</h1>
              <span className="rounded-full border border-lime-200/20 bg-lime-200/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-lime-100">
                Educator
              </span>
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-50/70">
              Shape how learners see you. Keep your teaching profile clear, current, and ready to represent your courses.
            </p>
            {headline && (
              <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-200">
                <Award className="h-4 w-4 shrink-0" />
                {headline}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <form onSubmit={handleSave} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-5 sm:px-7">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Edit3 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-black text-slate-900">Public profile details</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                These details help students recognize and learn more about their instructor.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 sm:p-7">
            <div className="space-y-2">
              <label htmlFor="staff-first-name" className="text-xs font-bold text-slate-700">First name</label>
              <input
                id="staff-first-name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className={inputClassName}
                autoComplete="given-name"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="staff-last-name" className="text-xs font-bold text-slate-700">Last name</label>
              <input
                id="staff-last-name"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className={inputClassName}
                autoComplete="family-name"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="staff-headline" className="text-xs font-bold text-slate-700">Professional title</label>
              <input
                id="staff-headline"
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g. Product designer and educator"
                className={inputClassName}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="staff-bio" className="text-xs font-bold text-slate-700">Biography</label>
              <textarea
                id="staff-bio"
                rows={5}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share your experience, teaching approach, and what learners can expect."
                className={`${inputClassName} resize-y leading-6`}
              />
              <p className="text-right text-[11px] text-slate-400">A concise introduction helps learners connect with you.</p>
            </div>
            <div className="space-y-2">
              <label htmlFor="staff-website" className="text-xs font-bold text-slate-700">Portfolio website</label>
              <div className="relative">
                <Globe className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700/60" />
                <input
                  id="staff-website"
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://your-site.com"
                  className={`${inputClassName} pl-10`}
                  autoComplete="url"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="staff-github" className="text-xs font-bold text-slate-700">GitHub profile</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-black text-emerald-700/70">GH</span>
                <input
                  id="staff-github"
                  type="url"
                  value={github}
                  onChange={(e) => setGithub(e.target.value)}
                  placeholder="https://github.com/username"
                  className={`${inputClassName} pl-10`}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-7">
            {savedSuccess && (
              <span role="status" className="flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-700 sm:mr-auto sm:justify-start">
                <CheckCircle2 className="h-4 w-4" />
                Profile changes saved
              </span>
            )}
            {saveError && (
              <span role="alert" className="text-center text-xs font-semibold text-red-700 sm:mr-auto sm:text-left">
                {saveError}
              </span>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-xs font-black text-white shadow-lg shadow-emerald-950/10 transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-500/20 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
            >
              <Save className="h-4 w-4" />
              {isSaving ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </form>

        <aside className="space-y-4">
          <section className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm">
              <BookOpen className="h-4 w-4" />
            </div>
            <h2 className="mt-4 font-black text-emerald-950">Make your profile count</h2>
            <p className="mt-2 text-xs leading-5 text-emerald-900/70">
              A thoughtful bio and a clear headline give learners a better sense of your expertise before they begin a course.
            </p>
            <div className="mt-4 space-y-3 border-t border-emerald-200/80 pt-4">
              <div className="flex items-start gap-2.5 text-xs text-emerald-950/80">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>Use a recognizable name and professional title.</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-emerald-950/80">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>Describe your experience and teaching style.</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-emerald-950/80">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>Add portfolio links that support your work.</span>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-400">Account contact</p>
            <div className="mt-4 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <User className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">{displayName}</p>
                <p className="text-[11px] text-slate-500">Instructor account</p>
              </div>
            </div>
            {user?.email && (
              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                <Mail className="h-4 w-4 shrink-0 text-emerald-700" />
                <span className="truncate">{user.email}</span>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
