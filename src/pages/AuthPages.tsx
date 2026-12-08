import React, { useState } from 'react';
import { Building2, HeartHandshake, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS } from '../lib/compatibility';
import type { BloodGroup, UserRole } from '../types';

interface AuthPagesProps {
  onSuccess: () => void;
}

const DEMO_CARDS: Array<{
  role: UserRole;
  title: string;
  subtitle: string;
  highlights: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    role: 'donor',
    title: 'Demo Donor',
    subtitle: 'Ananya Rao · O- · Bengaluru',
    highlights: 'Toggle availability, check 90-day eligibility, accept SOS alerts & share contact.',
    icon: HeartHandshake,
  },
  {
    role: 'patient',
    title: 'Demo Patient / Requester',
    subtitle: 'Rohan Kulkarni · Bengaluru',
    highlights: 'Search compatible blood banks, trigger Emergency SOS, view accepted donor contacts.',
    icon: UserCheck,
  },
  {
    role: 'hospital',
    title: 'Demo Hospital / Blood Bank',
    subtitle: "St. Martha's Regional Blood Bank",
    highlights: 'Add/dispatch blood units, monitor expiry warnings, fulfill SOS & publish camps.',
    icon: Building2,
  },
  {
    role: 'admin',
    title: 'Demo System Admin',
    subtitle: 'State Coordinator · Karnataka',
    highlights: 'Verify pending blood banks & donors, inspect supply/demand analytics & SOS logs.',
    icon: Shield,
  },
];

export function AuthPages({ onSuccess }: AuthPagesProps) {
  const { demoLogin, login, register, loading } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register form state
  const [regRole, setRegRole] = useState<'donor' | 'patient' | 'hospital'>('donor');
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [phone, setPhone] = useState('+91 98450 00000');
  const [city, setCity] = useState('Bengaluru');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [area, setArea] = useState('Indiranagar');
  const [age, setAge] = useState(26);
  const [weightKg, setWeightKg] = useState(64);
  const [hospitalName, setHospitalName] = useState('');
  const [address, setAddress] = useState('');

  const handleDemo = async (role: UserRole) => {
    setError('');
    try {
      await demoLogin(role);
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Demo login failed.');
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await login(email, password);
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Unable to sign in.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await register({
        email: regEmail,
        password: regPassword,
        fullName,
        role: regRole,
        phone,
        city,
        bloodGroup: regRole === 'donor' ? bloodGroup : undefined,
        area: regRole === 'donor' ? area : undefined,
        age: regRole === 'donor' ? age : undefined,
        weightKg: regRole === 'donor' ? weightKg : undefined,
        hospitalName: regRole === 'hospital' ? hospitalName || fullName : undefined,
        address: regRole === 'hospital' ? address : undefined,
      });
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Registration failed.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* 1-Click Demo Role Switcher */}
        <div className="space-y-4 lg:col-span-6">
          <div>
            <h1 className="text-2xl font-bold text-[#172554]">1-Click Demo Role Access</h1>
            <p className="mt-1 text-sm text-slate-600">
              Sign in immediately as any of the 4 LifeLink roles backed by the local SQLite database.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {DEMO_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.role}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemo(card.role)}
                  className="flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-[#172554] hover:bg-slate-50/70 disabled:opacity-60"
                >
                  <div className="rounded-lg bg-slate-100 p-2.5 text-[#172554]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{card.title}</span>
                      <span className="text-xs font-semibold text-[#C62828] whitespace-nowrap">
                        Sign in →
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-slate-500">{card.subtitle}</div>
                    <p className="mt-1.5 text-xs text-slate-600">{card.highlights}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Standard Email/Password Auth */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-6">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                mode === 'login' ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In with Email
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                mode === 'register' ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create New Account
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#C62828]">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.org"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#172554] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#172554] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#172554] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-900 disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
              <p className="text-xs text-slate-500">
                Or use any 1-Click Demo card on the left for instant local role testing.
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Account Role</label>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {(['donor', 'patient', 'hospital'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRegRole(r)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize ${
                        regRole === r
                          ? 'border-[#172554] bg-[#172554] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Meera Nair"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#172554] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Phone Number</label>
                  <input
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#172554] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Email</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="meera@example.org"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#172554] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Password (min 6 chars)</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#172554] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#172554] focus:outline-none"
                >
                  <option value="Bengaluru">Bengaluru</option>
                  <option value="Mysuru">Mysuru</option>
                  <option value="Mangaluru">Mangaluru</option>
                </select>
              </div>

              {regRole === 'donor' && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Blood Group</label>
                    <select
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-sm text-slate-900"
                    >
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Area</label>
                    <input
                      type="text"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Age</label>
                    <input
                      type="number"
                      min={18}
                      max={65}
                      value={age}
                      onChange={(e) => setAge(Number(e.target.value) || 26)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-sm text-slate-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Weight (kg)</label>
                    <input
                      type="number"
                      min={45}
                      max={160}
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value) || 64)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-sm text-slate-900 tabular-nums"
                    />
                  </div>
                </div>
              )}

              {regRole === 'hospital' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Blood Bank / Hospital Name</label>
                    <input
                      type="text"
                      required
                      value={hospitalName}
                      onChange={(e) => setHospitalName(e.target.value)}
                      placeholder="City Hematology Bank"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Facility Address</label>
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="MG Road, Bengaluru"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#C62828] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-800 disabled:opacity-60"
              >
                {loading ? 'Creating Account...' : 'Create SQLite Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
