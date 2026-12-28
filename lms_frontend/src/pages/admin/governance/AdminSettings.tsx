import React, { useState } from 'react';
import {
  Save,
  Mail,
  AlertTriangle,
  Lock,
  Globe,
} from 'lucide-react';
import { AdminSectionHeader } from '../../../components/admin';

export const AdminSettings: React.FC = () => {
  const [saveError, setSaveError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'general' | 'smtp' | 'security'>('general');

  const [settings, setSettings] = useState({
    platform_name: 'Money Krishna Education',
    support_email: 'support@moneykrishnaeducation.com',
    platform_timezone: 'UTC',
    maintenance_mode: false,

    smtp_host: '',
    smtp_port: 587,
    smtp_user: '',
    smtp_pass: '',
    smtp_tls: true,

    require_2fa_staff: true,
    session_timeout_hours: 24,
    max_upload_size_mb: 2048,
  });

  // Not yet backed by a server-side settings API; never display a fake save confirmation.
  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('Settings are not connected to a persistent backend yet. No configuration was saved.');
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        eyebrow="Infrastructure & preferences"
        title="System settings & integrations"
        description="Global platform identity, SMTP delivery, and security defaults."
        actions={
          <button
            type="submit"
            form="admin-settings-form"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:text-sm"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>Save configuration</span>
          </button>
        }
      />

      <div
        role={saveError ? 'alert' : 'note'}
        className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs ${
          saveError
            ? 'border-rose-200 bg-rose-50 text-rose-800'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        }`}
      >
        <AlertTriangle
          className={`h-4 w-4 shrink-0 mt-0.5 ${saveError ? 'text-rose-600' : 'text-amber-600'}`}
          aria-hidden="true"
        />
        <span>
          {saveError ||
            'Preview only: these settings are not yet persisted to the backend. Configure environment variables on the server for production changes.'}
        </span>
      </div>

      {/* Navigation Tabs */}
      <div role="tablist" aria-label="Settings sections" className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'general'}
          onClick={() => setActiveTab('general')}
          className={`inline-flex min-h-10 items-center gap-1.5 px-4 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'general'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Globe className="w-4 h-4" aria-hidden="true" />
          <span>Platform general</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'smtp'}
          onClick={() => setActiveTab('smtp')}
          className={`inline-flex min-h-10 items-center gap-1.5 px-4 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'smtp'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Mail className="w-4 h-4" aria-hidden="true" />
          <span>Email &amp; SMTP</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'security'}
          onClick={() => setActiveTab('security')}
          className={`inline-flex min-h-10 items-center gap-1.5 px-4 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'security'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Lock className="w-4 h-4" aria-hidden="true" />
          <span>Security &amp; 2FA</span>
        </button>
      </div>

      {/* Tab Panels */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 shadow-2xs">
        <form id="admin-settings-form" onSubmit={handleSave} className="space-y-6">
          {activeTab === 'general' && (
            <div className="space-y-5 max-w-2xl">
              <h3 className="text-base font-bold text-slate-900">General brand identity</h3>

              <div>
                <label htmlFor="settings-platform-name" className="text-xs font-semibold text-slate-700">Platform legal name</label>
                <input
                  id="settings-platform-name"
                  type="text"
                  value={settings.platform_name}
                  onChange={(e) => setSettings({ ...settings, platform_name: e.target.value })}
                  className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 font-medium"
                />
              </div>

              <div>
                <label htmlFor="settings-support-email" className="text-xs font-semibold text-slate-700">Support email</label>
                <input
                  id="settings-support-email"
                  type="email"
                  value={settings.support_email}
                  onChange={(e) => setSettings({ ...settings, support_email: e.target.value })}
                  className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                />
              </div>

              <div>
                <label htmlFor="settings-timezone" className="text-xs font-semibold text-slate-700">Server timezone</label>
                <select
                  id="settings-timezone"
                  value={settings.platform_timezone}
                  onChange={(e) => setSettings({ ...settings, platform_timezone: e.target.value })}
                  className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-medium text-slate-700"
                >
                  <option value="UTC">UTC (Coordinated Universal Time)</option>
                  <option value="America/New_York">America/New_York (EST)</option>
                  <option value="Europe/London">Europe/London (GMT)</option>
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                </select>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.maintenance_mode}
                    onChange={(e) => setSettings({ ...settings, maintenance_mode: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 accent-teal-700 focus:ring-teal-600"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">Maintenance lockdown mode</span>
                    <span className="text-[11px] text-slate-500">Temporarily returns HTTP 503 to non-admin visitors.</span>
                  </div>
                </label>
              </div>
            </div>
          )}

          {activeTab === 'smtp' && (
            <div className="space-y-5 max-w-2xl">
              <h3 className="text-base font-bold text-slate-900">Outgoing mail transfer (SMTP)</h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="settings-smtp-host" className="text-xs font-semibold text-slate-700">SMTP host</label>
                  <input
                    id="settings-smtp-host"
                    type="text"
                    value={settings.smtp_host}
                    onChange={(e) => setSettings({ ...settings, smtp_host: e.target.value })}
                    placeholder="smtp.example.com"
                    className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="settings-smtp-port" className="text-xs font-semibold text-slate-700">Port</label>
                  <input
                    id="settings-smtp-port"
                    type="number"
                    value={settings.smtp_port}
                    onChange={(e) => setSettings({ ...settings, smtp_port: Number(e.target.value) })}
                    className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="settings-smtp-user" className="text-xs font-semibold text-slate-700">Username</label>
                  <input
                    id="settings-smtp-user"
                    type="text"
                    value={settings.smtp_user}
                    onChange={(e) => setSettings({ ...settings, smtp_user: e.target.value })}
                    className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="settings-smtp-pass" className="text-xs font-semibold text-slate-700">Password</label>
                  <input
                    id="settings-smtp-pass"
                    type="password"
                    value={settings.smtp_pass}
                    onChange={(e) => setSettings({ ...settings, smtp_pass: e.target.value })}
                    className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer pt-2">
                <input
                  type="checkbox"
                  checked={settings.smtp_tls}
                  onChange={(e) => setSettings({ ...settings, smtp_tls: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 accent-teal-700 focus:ring-teal-600"
                />
                <span className="text-xs font-semibold text-slate-700">Enforce TLS encryption (STARTTLS)</span>
              </label>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-5 max-w-2xl">
              <h3 className="text-base font-bold text-slate-900">Security &amp; session policies</h3>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.require_2fa_staff}
                  onChange={(e) => setSettings({ ...settings, require_2fa_staff: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 accent-teal-700 focus:ring-teal-600"
                />
                <div>
                  <span className="text-xs font-bold text-slate-900 block">Enforce 2-factor authentication</span>
                  <span className="text-[11px] text-slate-500">Requires authenticator app for staff and admin access.</span>
                </div>
              </label>

              <div>
                <label htmlFor="settings-session-timeout" className="text-xs font-semibold text-slate-700">Session invalidation (hours)</label>
                <input
                  id="settings-session-timeout"
                  type="number"
                  value={settings.session_timeout_hours}
                  onChange={(e) => setSettings({ ...settings, session_timeout_hours: Number(e.target.value) })}
                  className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-mono"
                />
              </div>

              <div>
                <label htmlFor="settings-max-upload" className="text-xs font-semibold text-slate-700">Max video asset upload (MB)</label>
                <input
                  id="settings-max-upload"
                  type="number"
                  value={settings.max_upload_size_mb}
                  onChange={(e) => setSettings({ ...settings, max_upload_size_mb: Number(e.target.value) })}
                  className="w-full mt-1.5 h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-mono"
                />
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
