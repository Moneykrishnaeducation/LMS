import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, Camera, CheckCircle2, ChevronRight, LockKeyhole, MapPin, ShieldCheck, UserRound, UserRoundCog } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const sections = ['profile', 'verification', 'address', 'notifications', 'security'] as const;
type Section = typeof sections[number];
const sectionMeta: Record<Section, { label: string; description: string; icon: React.ElementType }> = {
  profile: { label: 'Profile', description: 'Personal details and profile photo', icon: UserRound },
  verification: { label: 'Verification', description: 'Identity and document status', icon: ShieldCheck },
  address: { label: 'Address', description: 'Your contact address', icon: MapPin },
  notifications: { label: 'Notifications', description: 'Updates and communication preferences', icon: Bell },
  security: { label: 'Security', description: 'Password and account protection', icon: LockKeyhole },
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

  const selectSection = (item: Section) => {
    setParams({ tab: item }, { replace: true });
    setError('');
    setNotice('');
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setError('Enter both your first name and last name.');
      setNotice('');
      return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api.updateCurrentUser({ first_name: firstName.trim(), last_name: lastName.trim(), phone: phone.trim() });
      updateUser(result);
      setNotice('Your profile details have been saved.');
    } catch { setError('Could not save your profile. Please try again.'); }
    finally { setBusy(false); }
  };

  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Choose a JPG, PNG, WebP or GIF image up to 5 MB.'); setNotice(''); return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api.uploadAvatar(file);
      if (!result) throw new Error('Upload failed');
      updateUser({ profile_image: result.profile_image });
      setNotice('Your profile photo has been updated.');
    } catch { setError('Could not upload your photo. Please try again.'); }
    finally { setBusy(false); }
  };

  const displayName = [user?.first_name, user?.last_name].filter(Boolean).join(' ') || 'Student account';
  const initials = [user?.first_name?.[0], user?.last_name?.[0]].filter(Boolean).join('').toUpperCase() || 'ST';
  const ActiveIcon = sectionMeta[section].icon;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 pb-12">
      <header className="relative overflow-hidden rounded-3xl border border-teal-900/10 bg-gradient-to-br from-teal-950 via-teal-800 to-emerald-700 px-6 py-7 text-white shadow-sm sm:px-8 sm:py-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border-[34px] border-white/10" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-teal-50"><UserRoundCog size={14}/> Account centre</span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Student settings</h1>
            <p className="mt-2 text-sm leading-6 text-teal-50/90 sm:text-base">Manage your personal information and review your account settings.</p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
            {user?.profile_image ? <img src={user.profile_image} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded-xl bg-white/15 text-sm font-bold text-white">{initials}</span>}
            <div className="min-w-0"><p className="max-w-[190px] truncate text-sm font-bold">{displayName}</p><p className="max-w-[190px] truncate text-xs text-teal-100">{user?.email || 'Student account'}</p></div>
          </div>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          <p className="px-3 pb-2 pt-1 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">Settings menu</p>
          <nav aria-label="Settings sections" className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
            {sections.map(item => {
              const Icon = sectionMeta[item].icon;
              const active = section === item;
              return <button key={item} type="button" onClick={() => selectSection(item)} aria-current={active ? 'page' : undefined}
                className={'group flex min-h-[58px] items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ' + (active ? 'bg-teal-50 text-teal-900 ring-1 ring-inset ring-teal-100' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900')}>
                <span className={'grid h-9 w-9 shrink-0 place-items-center rounded-lg ' + (active ? 'bg-teal-800 text-white' : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200')}><Icon size={17}/></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{sectionMeta[item].label}</span><span className="hidden truncate text-[11px] text-slate-500 lg:block">{sectionMeta[item].description}</span></span>
                <ChevronRight size={15} className={active ? 'text-teal-700' : 'text-slate-300'}/>
              </button>;
            })}
          </nav>
          <div className="mt-3 rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-700">Need help?</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">Some account settings are managed by your institution. Contact your coordinator if you need assistance.</p>
          </div>
        </aside>

        <section className="min-w-0 space-y-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-800"><ActiveIcon size={19}/></span>
            <div><h2 className="text-xl font-bold text-slate-900">{sectionMeta[section].label}</h2><p className="mt-0.5 text-sm text-slate-500">{sectionMeta[section].description}</p></div>
          </div>

          {section !== 'profile' ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex items-start gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><ActiveIcon size={20}/></span>
                <div><h3 className="font-bold text-slate-900">This setting is not available yet</h3><p className="mt-2 text-sm leading-6 text-slate-600">{unavailable[section]}</p></div>
              </div>
            </div>
          ) : (
            <form onSubmit={save} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-5 sm:px-7">
                <h3 className="text-base font-bold text-slate-900">Personal information</h3>
                <p className="mt-1 text-sm text-slate-500">Keep your details up to date so your learning account stays accurate.</p>
              </div>
              <div className="space-y-6 px-5 py-6 sm:px-7">
                <div className="flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 p-4">
                  {user?.profile_image ? <img src={user.profile_image} alt={displayName + ' profile'} className="h-16 w-16 rounded-2xl object-cover ring-2 ring-white" /> : <span className="grid h-16 w-16 place-items-center rounded-2xl bg-teal-100 text-lg font-bold text-teal-800 ring-2 ring-white">{initials}</span>}
                  <div className="min-w-0 flex-1"><p className="text-sm font-bold text-slate-800">Profile photo</p><p className="mt-1 text-xs text-slate-500">Use a clear image so your classmates and instructors can recognise you.</p><p className="mt-1 text-xs text-slate-400">JPG, PNG, WebP or GIF · Maximum 5 MB</p></div>
                  <label className={'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-teal-800 transition hover:border-teal-300 hover:bg-teal-50 focus-within:ring-2 focus-within:ring-teal-600 ' + (busy ? 'pointer-events-none opacity-50' : '')}>
                    <Camera className="h-4 w-4"/>Change photo
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={upload} disabled={busy} className="sr-only"/>
                  </label>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="space-y-1.5 text-sm font-semibold text-slate-700">First name <span className="text-rose-600">*</span><input required autoComplete="given-name" value={firstName} onChange={e => setFirstName(e.target.value)} className="block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-normal outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"/></label>
                  <label className="space-y-1.5 text-sm font-semibold text-slate-700">Last name <span className="text-rose-600">*</span><input required autoComplete="family-name" value={lastName} onChange={e => setLastName(e.target.value)} className="block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-normal outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"/></label>
                  <label className="space-y-1.5 text-sm font-semibold text-slate-700">Phone number<input type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Enter your phone number" className="block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-normal outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"/></label>
                  <label className="space-y-1.5 text-sm font-semibold text-slate-700">Email address<input type="email" autoComplete="email" value={user?.email || ''} readOnly aria-describedby="email-help" className="block min-h-11 w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-3 font-normal text-slate-600"/></label>
                  <p id="email-help" className="text-xs text-slate-500 sm:col-start-2 sm:-mt-4">Email address is managed by your institution.</p>
                </div>

                {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
                {notice && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"><CheckCircle2 className="h-4 w-4 shrink-0"/>{notice}</p>}
              </div>
              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                <p className="text-xs text-slate-500">Changes are applied to your student account.</p>
                <button type="submit" disabled={busy} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-800 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-teal-900 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Saving…' : 'Save changes'}</button>
              </div>
            </form>
          )}
        </section>
      </div>
    </main>
  );
};
