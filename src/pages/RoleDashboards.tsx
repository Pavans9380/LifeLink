import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  HeartHandshake,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { evaluateDonorEligibility } from '../lib/compatibility';
import type { DonorRecord, HospitalRecord, InventoryItem, SosRequestRecord } from '../types';
import type { AppRoute } from './LandingPage';

interface RoleDashboardsProps {
  onNavigate: (route: AppRoute) => void;
  onOpenSosModal: () => void;
  onOpenHelper: () => void;
}

export function RoleDashboards({ onNavigate, onOpenSosModal, onOpenHelper }: RoleDashboardsProps) {
  const { user, apiFetch, refreshUser, dataVersion, bumpDataVersion } = useAuth();
  const [sosList, setSosList] = useState<SosRequestRecord[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [adminOverview, setAdminOverview] = useState<{
    hospitals: HospitalRecord[];
    donors: DonorRecord[];
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    apiFetch<{ requests: SosRequestRecord[] }>('/api/sos')
      .then((res) => {
        if (active) setSosList(res.requests);
      })
      .catch(() => {});

    if (user.role === 'hospital' && user.hospital) {
      apiFetch<{ items: InventoryItem[] }>(`/api/inventory?hospitalId=${user.hospital.id}`)
        .then((res) => {
          if (active) setInventory(res.items);
        })
        .catch(() => {});
    }

    if (user.role === 'admin') {
      apiFetch<{ hospitals: HospitalRecord[]; donors: DonorRecord[] }>('/api/admin/overview')
        .then((res) => {
          if (active) setAdminOverview(res);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [user, apiFetch, dataVersion]);

  if (!user) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="text-lg font-bold text-[#172554]">Sign in to access your role dashboard</h2>
        <p className="mt-1 text-sm text-slate-600">
          Choose any of the 4 1-Click Demo roles or sign in with email to manage your workspace.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="mt-4 rounded-lg bg-[#172554] px-4 py-2 text-sm font-semibold text-white hover:bg-slate-900"
        >
          Go to Login
        </button>
      </div>
    );
  }

  // Donor Actions
  const handleToggleDonorAvailability = async () => {
    if (!user.donor) return;
    setError('');
    try {
      await apiFetch('/api/donor/profile', {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !user.donor.isAvailable }),
      });
      await refreshUser();
      bumpDataVersion();
      setStatusMessage(
        !user.donor.isAvailable ? 'Status updated to Available for SOS alerts.' : 'Status set to Resting / Unavailable.',
      );
    } catch (err: any) {
      setError(err?.message || 'Unable to update availability.');
    }
  };

  const handleToggleDirectContact = async () => {
    if (!user.donor) return;
    setError('');
    try {
      await apiFetch('/api/donor/profile', {
        method: 'PATCH',
        body: JSON.stringify({ allowDirectContact: !user.donor.allowDirectContact }),
      });
      await refreshUser();
      bumpDataVersion();
      setStatusMessage(
        !user.donor.allowDirectContact
          ? 'Direct contact visibility enabled in search.'
          : 'Privacy masking enabled: contact hidden until you accept an SOS.',
      );
    } catch (err: any) {
      setError(err?.message || 'Unable to update privacy setting.');
    }
  };

  // Admin Verify Action
  const handleVerifyToggle = async (targetType: 'hospital' | 'donor', targetId: number, nextVerified: boolean) => {
    setError('');
    try {
      await apiFetch('/api/admin/verify', {
        method: 'PATCH',
        body: JSON.stringify({ targetType, targetId, isVerified: nextVerified }),
      });
      setStatusMessage(`${targetType === 'hospital' ? 'Blood bank' : 'Donor'} verification updated.`);
      bumpDataVersion();
    } catch (err: any) {
      setError(err?.message || 'Verification update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-semibold text-slate-500">
            {user.role === 'donor'
              ? 'Donor Workspace'
              : user.role === 'patient'
                ? 'Patient / Requester Workspace'
                : user.role === 'hospital'
                  ? 'Hospital / Blood Bank Workspace'
                  : 'System Admin Console'}
            <span aria-hidden="true"> · </span>
            <span>{user.city}</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[#172554]">Welcome, {user.fullName}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenHelper}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#172554] hover:text-[#172554] whitespace-nowrap"
          >
            Eligibility & Compatibility
          </button>
          <button
            type="button"
            onClick={onOpenSosModal}
            className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
          >
            Trigger Emergency SOS
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#C62828]">
          {error}
        </div>
      )}
      {statusMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#16A34A]">
          {statusMessage}
        </div>
      )}

      {/* 1. DONOR DASHBOARD */}
      {user.role === 'donor' && user.donor && (() => {
        const elig = evaluateDonorEligibility({
          age: user.donor.age,
          weightKg: user.donor.weightKg,
          lastDonationDate: user.donor.lastDonationDate,
        });
        const openSos = sosList.filter((s) => s.status !== 'Fulfilled');

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="text-xs font-medium text-slate-500">Blood Group</div>
                <div className="mt-2 font-mono text-3xl font-bold text-[#C62828]">{user.donor.bloodGroup}</div>
                <div className="mt-1 text-xs text-slate-500">{user.donor.rarePhenotype || 'Standard registry'}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="text-xs font-medium text-slate-500">Total Donations</div>
                <div className="mt-2 font-mono text-3xl font-bold text-[#172554] tabular-nums">
                  {user.donor.totalDonations}
                </div>
                <div className="mt-1 font-mono text-xs text-slate-500">
                  Last: {user.donor.lastDonationDate || 'None logged'}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="text-xs font-medium text-slate-500">Eligibility Status</div>
                <div
                  className={`mt-2 text-lg font-bold ${elig.eligible ? 'text-[#16A34A]' : 'text-[#D97706]'}`}
                >
                  {elig.eligible ? 'Eligible Today' : `Wait ${elig.daysRemaining}d`}
                </div>
                <div className="mt-1 font-mono text-xs text-slate-500">Next date: {elig.nextEligibleDate}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="text-xs font-medium text-slate-500">SOS Alerts Active</div>
                <div className="mt-2 font-mono text-3xl font-bold text-[#172554] tabular-nums">{openSos.length}</div>
                <button
                  type="button"
                  onClick={() => onNavigate('sos')}
                  className="mt-1 text-xs font-semibold text-[#C62828] hover:underline"
                >
                  Review SOS Board →
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center gap-2.5">
                  <HeartHandshake className="h-5 w-5 text-[#C62828]" />
                  <h2 className="text-base font-bold text-[#172554]">Availability & Contact Privacy</h2>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Donor Availability Status</div>
                    <div className="text-xs text-slate-500">
                      Currently: <strong className="text-slate-800">{user.donor.isAvailable ? 'Available' : 'Unavailable'}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleDonorAvailability}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap ${
                      user.donor.isAvailable ? 'bg-[#16A34A] hover:bg-emerald-700' : 'bg-slate-600 hover:bg-slate-700'
                    }`}
                  >
                    {user.donor.isAvailable ? 'Set Unavailable' : 'Set Available'}
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      <Lock className="h-4 w-4 text-slate-500" />
                      <span>Direct Contact Privacy</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {user.donor.allowDirectContact
                        ? 'Direct contact visible in search'
                        : 'Masked until you accept an SOS request'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleDirectContact}
                    className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    {user.donor.allowDirectContact ? 'Enable Masking' : 'Allow Direct'}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-base font-bold text-[#172554]">Recent SOS Alerts</h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('sos')}
                    className="text-xs font-semibold text-[#C62828] hover:underline"
                  >
                    Open SOS Board
                  </button>
                </div>
                <div className="mt-3 divide-y divide-slate-100">
                  {openSos.slice(0, 3).map((s) => (
                    <div key={s.id} className="flex items-center justify-between py-3 text-xs">
                      <div>
                        <span className="font-mono font-bold text-[#C62828]">{s.bloodGroup}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="font-semibold text-slate-900">{s.hospitalName}</span>
                        <div className="text-slate-500">
                          {s.requestCode} · {s.unitsRequired} unit(s) · {s.urgency}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('sos')}
                        className="rounded-md bg-slate-100 px-2.5 py-1.5 font-semibold text-[#172554] hover:bg-slate-200"
                      >
                        Respond
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 2. PATIENT / REQUESTER DASHBOARD */}
      {user.role === 'patient' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">My Broadcast SOS Requests</div>
              <div className="mt-2 font-mono text-3xl font-bold text-[#172554] tabular-nums">
                {sosList.filter((s) => s.requesterUserId === user.id).length}
              </div>
              <div className="mt-1 text-xs text-slate-500">Tracked across SQLite lifecycle</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">Donors Responding</div>
              <div className="mt-2 font-mono text-3xl font-bold text-[#16A34A] tabular-nums">
                {sosList
                  .filter((s) => s.requesterUserId === user.id)
                  .reduce((acc, s) => acc + s.responses.filter((r) => r.status === 'accepted').length, 0)}
              </div>
              <div className="mt-1 text-xs text-slate-500">Contacts unlocked upon acceptance</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
              <div className="text-xs font-medium text-slate-500">Quick Actions</div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('search')}
                  className="rounded-lg bg-[#172554] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-900"
                >
                  Search Banks & Donors
                </button>
                <button
                  type="button"
                  onClick={onOpenSosModal}
                  className="rounded-lg bg-[#C62828] px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800"
                >
                  New SOS
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-[#172554]" />
                <h2 className="text-base font-bold text-[#172554]">Your SOS Requests & Accepted Donor Contacts</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('sos')}
                className="text-xs font-semibold text-[#C62828] hover:underline"
              >
                Manage All SOS →
              </button>
            </div>
            <div className="mt-4 divide-y divide-slate-100">
              {sosList
                .filter((s) => s.requesterUserId === user.id)
                .map((s) => (
                  <div key={s.id} className="py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-[#172554]">{s.requestCode}</span>
                        <span className="mx-2 text-slate-300">·</span>
                        <span className="text-sm font-bold text-slate-900">
                          {s.patientName} ({s.bloodGroup}, {s.unitsRequired}u)
                        </span>
                        <div className="text-xs text-slate-500">{s.hospitalName}</div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#D97706]">{s.status}</span>
                    </div>
                    {s.responses.filter((r) => r.status === 'accepted').length > 0 && (
                      <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-[#16A34A]">
                        {s.responses
                          .filter((r) => r.status === 'accepted')
                          .map((r) => (
                            <div key={r.id}>
                              Accepted by <strong>{r.donorName || r.donorHandle}</strong> · Phone:{' '}
                              <span className="font-mono font-semibold">{r.donorPhone || 'Shared'}</span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. HOSPITAL / BLOOD BANK DASHBOARD */}
      {user.role === 'hospital' && user.hospital && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">Total Stock Units</div>
              <div className="mt-2 font-mono text-3xl font-bold text-[#172554] tabular-nums">
                {inventory.reduce((acc, i) => acc + i.units, 0)}
              </div>
              <div className="mt-1 text-xs text-slate-500">{inventory.length} active batches</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">Low Stock Alerts</div>
              <div className="mt-2 font-mono text-3xl font-bold text-[#C62828] tabular-nums">
                {inventory.filter((i) => i.isLowStock).length}
              </div>
              <div className="mt-1 text-xs text-slate-500">Batches at 4 units or fewer</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">Expiring Within 7 Days</div>
              <div className="mt-2 font-mono text-3xl font-bold text-[#D97706] tabular-nums">
                {inventory.filter((i) => i.isExpiringSoon).length}
              </div>
              <div className="mt-1 text-xs text-slate-500">Prioritize FIFO dispatch</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
              <div className="text-xs font-medium text-slate-500">Bank Status</div>
              <div className="mt-1 text-sm font-bold text-[#16A34A]">
                {user.hospital.isVerified ? 'Verified Blood Center' : 'Pending Verification'}
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('inventory')}
                  className="rounded-lg bg-[#172554] px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
                >
                  Manage Stock
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('camps')}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Publish Camp
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-[#172554]" />
                <h2 className="text-base font-bold text-[#172554]">{user.hospital.name} — Inventory Snapshot</h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="text-xs font-semibold text-[#C62828] hover:underline"
              >
                Open Full Inventory Manager →
              </button>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 font-semibold">Group</th>
                    <th className="py-2 font-semibold">Component</th>
                    <th className="py-2 font-semibold text-right">Units</th>
                    <th className="py-2 font-semibold text-right">Expiry</th>
                    <th className="py-2 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inventory.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 font-mono font-bold text-[#C62828]">{item.bloodGroup}</td>
                      <td className="py-2.5 text-slate-700">{item.component}</td>
                      <td className="py-2.5 text-right font-mono font-semibold tabular-nums">{item.units}</td>
                      <td className="py-2.5 text-right font-mono text-slate-500 tabular-nums">{item.expiryDate}</td>
                      <td className="py-2.5 text-right font-semibold">
                        {item.isLowStock ? (
                          <span className="text-[#C62828]">Low Stock</span>
                        ) : item.isExpiringSoon ? (
                          <span className="text-[#D97706]">Expiring Soon</span>
                        ) : (
                          <span className="text-[#16A34A]">Nominal</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. SYSTEM ADMIN DASHBOARD */}
      {user.role === 'admin' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">Registered Blood Banks</div>
              <div className="mt-2 font-mono text-3xl font-bold text-[#172554] tabular-nums">
                {adminOverview?.hospitals.length ?? 0}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {adminOverview?.hospitals.filter((h) => !h.isVerified).length ?? 0} pending verification
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">Registered Donors</div>
              <div className="mt-2 font-mono text-3xl font-bold text-[#172554] tabular-nums">
                {adminOverview?.donors.length ?? 0}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {adminOverview?.donors.filter((d) => !d.isVerified).length ?? 0} pending review
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">Open Emergencies</div>
              <div className="mt-2 font-mono text-3xl font-bold text-[#C62828] tabular-nums">
                {sosList.filter((s) => s.status !== 'Fulfilled').length}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('sos')}
                className="mt-1 text-xs font-semibold text-[#172554] hover:underline"
              >
                Inspect SOS Queue →
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
              <div className="text-xs font-medium text-slate-500">Platform Telemetry</div>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="mt-3 rounded-lg bg-[#172554] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-900"
              >
                View Analytics Charts
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                <ShieldCheck className="h-5 w-5 text-[#172554]" />
                <h2 className="text-base font-bold text-[#172554]">Blood Bank Verification Queue</h2>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {(adminOverview?.hospitals ?? []).map((h) => (
                  <div key={h.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{h.name}</div>
                      <div className="text-slate-500">
                        {h.city} · <span className="font-mono tabular-nums">{h.totalUnits ?? 0} units</span> ·{' '}
                        <span className={h.isVerified ? 'text-[#16A34A] font-semibold' : 'text-[#D97706] font-semibold'}>
                          {h.isVerified ? 'Verified' : 'Pending Review'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleVerifyToggle('hospital', h.id, !h.isVerified)}
                      className={`rounded-lg px-3 py-1.5 font-semibold whitespace-nowrap ${
                        h.isVerified
                          ? 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                          : 'bg-[#16A34A] text-white hover:bg-emerald-700'
                      }`}
                    >
                      {h.isVerified ? 'Revoke' : 'Verify Bank'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                <CheckCircle2 className="h-5 w-5 text-[#172554]" />
                <h2 className="text-base font-bold text-[#172554]">Donor Verification Queue</h2>
              </div>
              <div className="mt-3 max-h-80 divide-y divide-slate-100 overflow-y-auto">
                {(adminOverview?.donors ?? []).map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">
                        {d.fullName || d.maskedHandle} (<span className="font-mono text-[#C62828]">{d.bloodGroup}</span>)
                      </div>
                      <div className="text-slate-500">
                        {d.city} · {d.rarePhenotype || 'Standard'} ·{' '}
                        <span className={d.isVerified ? 'text-[#16A34A] font-semibold' : 'text-[#D97706] font-semibold'}>
                          {d.isVerified ? 'Verified' : 'Pending'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleVerifyToggle('donor', d.id, !d.isVerified)}
                      className={`rounded-lg px-3 py-1.5 font-semibold whitespace-nowrap ${
                        d.isVerified
                          ? 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                          : 'bg-[#16A34A] text-white hover:bg-emerald-700'
                      }`}
                    >
                      {d.isVerified ? 'Revoke' : 'Verify Donor'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
