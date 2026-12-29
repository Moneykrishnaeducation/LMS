import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Camera, CheckCircle2, UserRound } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const sections = ['profile', 'verification', 'address', 'notifications', 'security'] as const;
type Section = typeof sections[number];
const labels: Record<Section, string> = {
  profile: 'Profile', verification: 'Verification', address: 'Address',
  notifications: 'Notifications', security: 'Security',
};
const unavailable: Partial<Record<Section, string>> = {
  verification: 'Document verification is currently unavailable. Contact your coordinator for help with verification.',
  address: 'Address editing is currently unavailable.',
  notifications: 'Notification preferences are currently unavailable.',
  security: 'Password and two-factor settings are currently unavailable here. Contact your administrator for help securing your account.',
};

export const StudentSettings: React.FC = () => {
  const { user, updateUser } = useAuth();
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab') as Section;
  const section = sections.includes(requested) ? requested : 'profile';
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    setFirstName(user?.first_name || '');
    setLastName(user?.last_name || '');
    setPhone(user?.phone || '');
  }, [user?.first_name, user?.last_name, user?.phone]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api.updateCurrentUser({ first_name: firstName.trim(), last_name: lastName.trim(), phone: phone.trim() });
      updateUser(result);
      setNotice('Profile saved.');
    } catch { setError('Could not save your profile. Please try again.'); }
    finally { setBusy(false); }
  };
  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Choose a JPG, PNG, WebP or GIF image up to 5 MB.'); return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api.uploadAvatar(file);
      if (!result) throw new Error('Upload failed');
      updateUser({ profile_image: result.profile_image });
      setNotice('Profile photo updated.');
    } catch { setError('Could not upload your photo. Please try again.'); }
    finally { setBusy(false); }
  };

  return <div className="mx-auto max-w-4xl space-y-6 pb-10">
    <header><p className="text-xs font-bold uppercase tracking-wider text-teal-800">Account</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Student settings</h1>
      <p className="mt-2 text-sm text-slate-600">Manage your account information and preferences.</p></header>
    <nav aria-label="Settings sections" className="flex flex-wrap gap-2 border-b border-slate-200 pb-4">
      {sections.map((item) => <button key={item} onClick={() => { setParams({ tab: item }, { replace: true }); setError(''); setNotice(''); }}
        aria-current={section === item ? 'page' : undefined}
        className={'min-h-10 rounded-xl px-4 text-sm font-semibold ' + (section === item ? 'bg-teal-800 text-white' : 'bg-white text-slate-700 hover:bg-slate-100')}>{labels[item]}</button>)}
    </nav>
    {section !== 'profile' ? <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-bold text-slate-900">{labels[section]}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{unavailable[section]}</p>
    </section> : <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-center gap-4">
        {user?.profile_image ? <img src={user.profile_image} alt="" className="h-16 w-16 rounded-2xl object-cover" /> :
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-800"><UserRound className="h-7 w-7" /></span>}
        <div><label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-teal-800 focus-within:ring-2 focus-within:ring-teal-600">
          <Camera className="h-4 w-4" />Change photo
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={upload} disabled={busy} className="sr-only" />
        </label><p className="mt-1 text-xs text-slate-500">JPG, PNG, WebP or GIF, up to 5 MB</p></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-semibold text-slate-700">First name<input value={firstName} onChange={e => setFirstName(e.target.value)} className="block min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" /></label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">Last name<input value={lastName} onChange={e => setLastName(e.target.value)} className="block min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" /></label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">Phone number<input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className="block min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" /></label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">Email<input value={user?.email || ''} readOnly className="block min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-normal text-slate-600" /></label>
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {notice && <p role="status" className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" />{notice}</p>}
      <button disabled={busy} className="min-h-11 rounded-xl bg-teal-800 px-5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save profile'}</button>
    </form>}
  </div>;
};
