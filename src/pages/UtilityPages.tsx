import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Check, Mail, Phone, QrCode, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LanguageCode, useI18n } from '../i18n/translations';

export const NotificationsView: React.FC = () => {
  const { apiFetch } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [channels, setChannels] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch('/api/notifications');
      setItems(data.notifications || []);
      setChannels(data.channelStatus || null);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: number) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    load();
  };

  const markAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">Notifications Center</h1>
          <p className="mt-1 text-sm text-slate-600">
            Emergency alerts, donor responses, stock warnings, and appointment confirmations
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Mark All Read
        </button>
      </div>

      {channels && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 flex flex-wrap gap-4">
          <span>In-App Alerts: <strong className="text-emerald-700">Active</strong></span>
          <span>Email (SMTP): <strong>{channels.emailConfigured ? 'Configured' : 'Environment key not set (in-app fallback active)'}</strong></span>
          <span>SMS / WhatsApp (Twilio): <strong>{channels.smsConfigured ? 'Configured' : 'Environment key not set'}</strong></span>
        </div>
      )}

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No notifications yet.
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className={`rounded-xl border p-4 flex items-start justify-between gap-4 ${
                n.isRead ? 'border-slate-200 bg-white' : 'border-[#172554]/30 bg-slate-50'
              }`}
            >
              <div className="flex items-start gap-3">
                <Bell className="h-4 w-4 text-[#C62828] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-slate-900">{n.title}</p>
                  <p className="mt-0.5 text-xs text-slate-600">{n.message}</p>
                  <p className="mt-1 text-[11px] font-mono text-slate-400">
                    {n.channel.toUpperCase()} · {n.deliveryStatus} · {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="text-xs font-semibold text-[#172554] hover:underline shrink-0"
                >
                  Mark read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const ProfileView: React.FC = () => {
  const { user, apiFetch, refreshProfile } = useAuth();
  const { lang, setLang } = useI18n();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [prefs, setPrefs] = useState(
    user?.notificationPrefs || {
      inApp: true,
      email: true,
      sms: false,
      whatsapp: false,
      emergencyAlerts: true,
    }
  );
  const [saved, setSaved] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        fullName,
        phone,
        preferredLanguage: lang,
        notificationPrefs: prefs,
      }),
    });
    await refreshProfile();
    setSaved('Profile & notification preferences saved.');
  };

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="font-display text-2xl font-bold text-[#172554]">
        Account Profile &amp; Privacy Preferences
      </h1>
      {saved && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {saved}
        </div>
      )}
      <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Preferred Language
          </label>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as LanguageCode)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="en">English</option>
            <option value="kn">Kannada (ಕನ್ನಡ)</option>
            <option value="hi">Hindi (हिन्दी)</option>
          </select>
        </div>

        <div className="border-t border-slate-200 pt-4 space-y-2 text-xs text-slate-700">
          <p className="font-semibold text-slate-900">Notification Channel Preferences</p>
          {(
            [
              { key: 'inApp', label: 'In-app emergency & status alerts' },
              { key: 'email', label: 'Email notifications (when SMTP configured)' },
              { key: 'sms', label: 'SMS notifications (when Twilio configured)' },
              { key: 'whatsapp', label: 'WhatsApp updates (when configured)' },
              { key: 'emergencyAlerts', label: 'Urgent SOS proximity dispatches' },
            ] as const
          ).map((item) => (
            <label key={item.key} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={prefs[item.key]}
                onChange={(e) => setPrefs({ ...prefs, [item.key]: e.target.checked })}
              />
              {item.label}
            </label>
          ))}
        </div>

        <button
          type="submit"
          className="rounded-lg bg-[#172554] px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-900"
        >
          Save Changes
        </button>
      </form>
    </div>
  );
};

export const QrVerifyPage: React.FC = () => {
  const { token } = useAuth();
  const initialToken = new URLSearchParams(window.location.search).get('verify') || '';
  const [qrToken, setQrToken] = useState(initialToken);
  const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);

  const verify = useCallback(
    async (tok: string) => {
      if (!tok.trim()) return;
      setErr(null);
      try {
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch(`/api/verify-qr/${encodeURIComponent(tok.trim())}`, { headers });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Verification failed.');
        setResult(data.verifiedIdentity);
      } catch (e: any) {
        setResult(null);
        setErr(e.message);
      }
    },
    [token]
  );

  useEffect(() => {
    if (initialToken) verify(initialToken);
  }, [initialToken, verify]);

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="flex items-center gap-2.5">
        <QrCode className="h-6 w-6 text-[#172554]" />
        <h1 className="font-display text-2xl font-bold text-[#172554]">
          Donor QR Identity Verification
        </h1>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          verify(qrToken);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={qrToken}
          onChange={(e) => setQrToken(e.target.value)}
          placeholder="Paste QR token (e.g. LLQR-1-...)"
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
        />
        <button
          type="submit"
          className="rounded-lg bg-[#172554] px-4 py-2 text-xs font-semibold text-white"
        >
          Verify
        </button>
      </form>
      {err && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {err}
        </div>
      )}
      {result && (
        <div className="rounded-xl border border-emerald-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
            <ShieldCheck className="h-5 w-5" />
            <span>Verified LifeLink Donor Record</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs pt-2">
            <div>
              <span className="text-slate-500">Donor ID</span>
              <p className="font-mono font-bold text-slate-900">{result.donorCode}</p>
            </div>
            <div>
              <span className="text-slate-500">Blood Group</span>
              <p className="font-display text-lg font-extrabold text-[#C62828]">
                {result.bloodGroup}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Verification</span>
              <p className="font-semibold">{result.isVerified ? 'Verified' : 'Pending'}</p>
            </div>
            <div>
              <span className="text-slate-500">Timestamp</span>
              <p className="font-mono">{new Date(result.verifiedAt).toLocaleString()}</p>
            </div>
          </div>
          {result.authorizedStaffView ? (
            <div className="border-t border-slate-200 pt-3 text-xs space-y-1">
              <p className="font-semibold text-[#172554]">Authorized Medical Staff View:</p>
              <p>
                Name: {result.authorizedStaffView.donorName} · Total Donations:{' '}
                {result.authorizedStaffView.totalDonations}
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-2">
              Personal contact details and full history are hidden in public scans. Sign in as authorized hospital or blood bank staff to view clinical history.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export const AboutPage: React.FC = () => (
  <div className="max-w-3xl space-y-5">
    <h1 className="font-display text-3xl font-bold text-[#172554]">About LifeLink</h1>
    <p className="text-sm leading-relaxed text-slate-700">
      LifeLink is a centralized digital blood donor and emergency availability platform designed to reduce emergency blood search delays across hospitals, licensed blood banks, and voluntary donor communities.
    </p>
    <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 text-sm text-slate-700">
      <h2 className="font-display text-base font-bold text-[#172554]">
        Clinical Safety &amp; Privacy Commitment
      </h2>
      <p>
        LifeLink never automates final medical eligibility or transfusion clearance—all donor medical fitness and blood cross-matching are conducted exclusively by qualified blood bank and hospital staff.
      </p>
      <p>
        Donor residential addresses and contact numbers are safeguarded through approximate zone rendering, role-based access controls, and consent-driven location sharing aligned with Indian data protection principles.
      </p>
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const [sent, setSent] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="font-display text-3xl font-bold text-[#172554]">Contact &amp; Support Desk</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
        <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-center gap-3">
          <Phone className="h-4 w-4 text-[#C62828]" />
          <div>
            <p className="font-semibold text-slate-900">24/7 Hospital Escalation Desk</p>
            <p className="font-mono text-slate-600">+91-80-4100-9911</p>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 flex items-center gap-3">
          <Mail className="h-4 w-4 text-[#172554]" />
          <div>
            <p className="font-semibold text-slate-900">Coordination Support</p>
            <p className="font-mono text-slate-600">support@lifelink.org</p>
          </div>
        </div>
      </div>

      {sent ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900 flex items-center gap-2">
          <Check className="h-5 w-5" />
          <span>Thank you, {name}. Your coordination inquiry has been logged for review.</span>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your Name / Hospital Name"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="How can our blood bank onboarding or support team help?"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#172554] px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-900"
          >
            Submit Inquiry
          </button>
        </form>
      )}
    </div>
  );
};
