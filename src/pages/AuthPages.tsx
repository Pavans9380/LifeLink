import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, MapPin, ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS } from '../lib/compatibility';
import { AppPageRoute } from './LandingPage';

interface AuthPagesProps {
  mode: 'login' | 'register';
  onNavigate: (route: AppPageRoute) => void;
}

export const AuthPages: React.FC<AuthPagesProps> = ({ mode, onNavigate }) => {
  const { setSession, signInWithGoogle, user, token, refreshProfile } = useAuth();

  // Login & Password Reset state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [subMode, setSubMode] = useState<'signin' | 'forgot' | 'reset' | 'admin-claim' | 'otp'>(
    'signin'
  );
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [previewResetCode, setPreviewResetCode] = useState<string | null>(null);

  // Admin first-run claim state
  const [adminClaimed, setAdminClaimed] = useState<boolean>(true);
  const [adminEmail, setAdminEmail] = useState('admin@lifelink.org');
  const [adminName, setAdminName] = useState('LifeLink Administrator');
  const [adminPassword, setAdminPassword] = useState('');

  // OTP state
  const [otpCode, setOtpCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);

  // Registration state
  const [role, setRole] = useState<'donor' | 'patient' | 'hospital' | 'blood_bank'>('donor');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [dateOfBirth, setDateOfBirth] = useState('1995-06-15');
  const [gender, setGender] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [address, setAddress] = useState('');
  const [lastDonationDate, setLastDonationDate] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [locationConsent, setLocationConsent] = useState(true);
  const [latitude, setLatitude] = useState(12.9716);
  const [longitude, setLongitude] = useState(77.5946);
  const [organizationName, setOrganizationName] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/auth/admin-bootstrap-status')
      .then((r) => r.json())
      .then((d) => setAdminClaimed(Boolean(d.adminClaimed)))
      .catch(() => {});
  }, []);

  const redirectToDashboard = (userRole: string) => {
    const map: Record<string, AppPageRoute> = {
      donor: 'dashboard-donor',
      patient: 'dashboard-patient',
      hospital: 'dashboard-hospital',
      blood_bank: 'dashboard-blood-bank',
      admin: 'dashboard-admin',
    };
    onNavigate(map[userRole] || 'dashboard-patient');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sign-in failed.');
      setSession(data.token, data.user);
      redirectToDashboard(data.user.role);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          fullName,
          email,
          phone,
          password: regPassword,
          bloodGroup,
          dateOfBirth,
          gender,
          city,
          state: stateName,
          address,
          lastDonationDate,
          isAvailable,
          locationConsent,
          latitude,
          longitude,
          organizationName,
          licenseNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed.');
      setSession(data.token, data.user);
      if (data.previewOtp) {
        setPreviewOtp(data.previewOtp);
        setOtpCode(data.previewOtp);
      }
      setSubMode('otp');
      setNotice('Account created. Verify your 6-digit OTP code below to activate verified alerts.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ otpCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'OTP check failed.');
      await refreshProfile();
      redirectToDashboard(data.user?.role || user?.role || 'patient');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/admin-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, fullName: adminName, password: adminPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin claim failed.');
      setSession(data.token, data.user);
      redirectToDashboard('admin');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.previewResetCode) {
        setPreviewResetCode(data.previewResetCode);
        setResetCode(data.previewResetCode);
      }
      setNotice(data.message);
      setSubMode('reset');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail, resetCode, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setNotice('Password updated. Sign in with your new password.');
      setSubMode('signin');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const captureGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Math.round(pos.coords.latitude * 10000) / 10000);
        setLongitude(Math.round(pos.coords.longitude * 10000) / 10000);
        setLocationConsent(true);
        setNotice('GPS coordinates captured with consent.');
      },
      () => {
        setError('Location permission denied. Using city default coordinates.');
      }
    );
  };

  const fillQuickTestProfile = () => {
    const rand = Math.floor(100 + Math.random() * 899);
    if (role === 'donor') {
      setFullName(`Siddharth Rao ${rand}`);
      setEmail(`siddharth.${rand}@lifelink-test.org`);
      setPhone(`+91-98450-99${rand}`);
      setRegPassword('LifeLink2026!');
      setAddress('HSR Layout Sector 2, Bengaluru');
    } else if (role === 'hospital') {
      setFullName(`Dr. Priya Kulkarni`);
      setOrganizationName(`Aster Care Hospital ${rand}`);
      setLicenseNumber(`KA-HOSP-${rand}`);
      setEmail(`desk.${rand}@aster-test.org`);
      setPhone(`+91-80-4400-${rand}`);
      setRegPassword('LifeLink2026!');
      setAddress('Hebbal Ring Road, Bengaluru');
    } else if (role === 'blood_bank') {
      setFullName(`Narayana Blood Centre Lead`);
      setOrganizationName(`Narayana Blood Centre ${rand}`);
      setLicenseNumber(`KA-BB-${rand}`);
      setEmail(`bank.${rand}@narayana-test.org`);
      setPhone(`+91-80-2211-${rand}`);
      setRegPassword('LifeLink2026!');
      setAddress('Bommasandra Industrial Area, Bengaluru');
    } else {
      setFullName(`Deepak Sharma ${rand}`);
      setEmail(`deepak.${rand}@lifelink-test.org`);
      setPhone(`+91-99002-11${rand}`);
      setRegPassword('LifeLink2026!');
    }
  };

  if (subMode === 'otp') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-7 space-y-5">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-emerald-700" />
            <h1 className="font-display text-xl font-bold text-[#172554]">
              Verify One-Time Passcode (OTP)
            </h1>
          </div>
          {notice && <p className="text-xs text-slate-600">{notice}</p>}
          {previewOtp && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Preview OTP (SMTP not configured):{' '}
              <span className="font-mono font-bold">{previewOtp}</span>
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <input
              type="text"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="6-digit OTP"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-center font-mono text-lg tracking-widest focus:border-[#172554] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#172554] py-2.5 text-sm font-semibold text-white hover:bg-slate-900"
            >
              {busy ? 'Verifying...' : 'Verify & Open Dashboard'}
            </button>
            <button
              type="button"
              onClick={() => redirectToDashboard(user?.role || 'patient')}
              className="w-full text-xs text-slate-500 hover:underline"
            >
              Skip for now and enter workspace
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-10 px-4">
      <div className="mx-auto w-full max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-xl font-extrabold text-[#172554]"
          >
            &larr; LifeLink
          </button>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setSubMode('signin');
                onNavigate('login');
              }}
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                mode === 'login'
                  ? 'bg-[#172554] text-white'
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setSubMode('signin');
                onNavigate('register');
              }}
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                mode === 'register'
                  ? 'bg-[#C62828] text-white'
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
              {notice}
            </div>
          )}

          {mode === 'login' && subMode === 'signin' && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#172554]">
                  Sign in to LifeLink
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Access your donor, patient, hospital, blood bank, or administrator workspace.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email or Phone Number
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="name@hospital.org"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#172554] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#172554] focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => setSubMode('forgot')}
                    className="text-[#172554] font-semibold hover:underline"
                  >
                    Forgot password?
                  </button>
                  {!adminClaimed && (
                    <button
                      type="button"
                      onClick={() => setSubMode('admin-claim')}
                      className="text-[#C62828] font-semibold hover:underline"
                    >
                      First-Run Admin Setup
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-[#172554] py-2.5 text-sm font-semibold text-white hover:bg-slate-900 disabled:opacity-60"
                >
                  {busy ? 'Signing in...' : 'Sign In'}
                </button>
              </form>

              <div className="relative py-2 text-center text-xs text-slate-400">
                <span className="bg-white px-3">or continue with</span>
              </div>

              <button
                type="button"
                onClick={async () => {
                  setError(null);
                  try {
                    await signInWithGoogle();
                    onNavigate('dashboard-patient');
                  } catch (err: any) {
                    setError(err.message || 'Google sign-in canceled.');
                  }
                }}
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Sign in with Google
              </button>
            </div>
          )}

          {mode === 'login' && subMode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <h1 className="font-display text-xl font-bold text-[#172554]">Reset Password</h1>
              <p className="text-xs text-slate-600">
                Enter your registered email to receive a timed password reset code.
              </p>
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setSubMode('signin')}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#172554] px-5 py-2 text-sm font-semibold text-white"
                >
                  Send Reset Code
                </button>
              </div>
            </form>
          )}

          {mode === 'login' && subMode === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <h1 className="font-display text-xl font-bold text-[#172554]">Set New Password</h1>
              {previewResetCode && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  Preview Reset Code: <span className="font-mono font-bold">{previewResetCode}</span>
                </div>
              )}
              <input
                type="text"
                required
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                placeholder="6-digit reset code"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (6+ chars)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#172554] px-5 py-2 text-sm font-semibold text-white"
              >
                Confirm Password Reset
              </button>
            </form>
          )}

          {mode === 'login' && subMode === 'admin-claim' && !adminClaimed && (
            <form onSubmit={handleClaimAdmin} className="space-y-4">
              <div className="flex items-center gap-2 text-[#C62828]">
                <KeyRound className="h-5 w-5" />
                <h1 className="font-display text-xl font-bold text-[#172554]">
                  First-Run Administrator Setup
                </h1>
              </div>
              <p className="text-xs text-slate-600">
                Create the primary platform administrator credential. This setup locks permanently once claimed.
              </p>
              <input
                type="text"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Administrator Name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@lifelink.org"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                required
                minLength={8}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Strong admin password (8+ chars)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setSubMode('signin')}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-[#C62828] px-5 py-2 text-sm font-semibold text-white"
                >
                  Claim Admin Account
                </button>
              </div>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#172554]">
                    Register on LifeLink
                  </h1>
                  <p className="mt-1 text-xs text-slate-600">
                    Select your role to configure tailored verification and dashboards.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fillQuickTestProfile}
                  className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Fill Sample Details
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    { id: 'donor', label: 'Blood Donor' },
                    { id: 'patient', label: 'Patient / Family' },
                    { id: 'hospital', label: 'Hospital' },
                    { id: 'blood_bank', label: 'Blood Bank' },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRole(r.id)}
                    className={`rounded-lg border py-2.5 px-3 text-xs font-semibold transition-colors ${
                      role === r.id
                        ? 'border-[#172554] bg-[#172554] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91-98..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password (min 6 chars) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {(role === 'hospital' || role === 'blood_bank') && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-slate-200 pt-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {role === 'hospital' ? 'Hospital Name *' : 'Blood Bank Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      License / Registration Code *
                    </label>
                    <input
                      type="text"
                      required
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>
              )}

              {role === 'donor' && (
                <div className="space-y-4 border-t border-slate-200 pt-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Blood Group *
                      </label>
                      <select
                        value={bloodGroup}
                        onChange={(e) => setBloodGroup(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
                      >
                        {BLOOD_GROUPS.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Date of Birth *
                      </label>
                      <input
                        type="date"
                        required
                        value={dateOfBirth}
                        onChange={(e) => setDateOfBirth(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Gender (Optional)
                      </label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="">Prefer not to say</option>
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        City *
                      </label>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        State *
                      </label>
                      <input
                        type="text"
                        required
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Last Donation Date
                      </label>
                      <input
                        type="date"
                        value={lastDonationDate}
                        onChange={(e) => setLastDonationDate(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Residential Area / Address (kept private) *
                    </label>
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Neighborhood, street, PIN"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                    <label className="flex items-center gap-2 font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={locationConsent}
                        onChange={(e) => setLocationConsent(e.target.checked)}
                      />
                      Consent to share approximate location for nearby SOS matching
                    </label>
                    <button
                      type="button"
                      onClick={captureGps}
                      className="flex items-center gap-1 font-semibold text-[#172554] hover:underline"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      Detect GPS ({latitude}, {longitude})
                    </button>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={isAvailable}
                      onChange={(e) => setIsAvailable(e.target.checked)}
                    />
                    Currently available for voluntary blood donation alerts (subject to clinical screening)
                  </label>
                </div>
              )}

              {(role === 'hospital' || role === 'blood_bank') && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
                    <input
                      type="text"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Facility Address
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#C62828] py-2.5 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                <span>{busy ? 'Creating Account...' : 'Create LifeLink Account'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
