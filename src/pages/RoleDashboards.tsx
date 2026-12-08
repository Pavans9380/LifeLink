import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  Droplets,
  QrCode,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppPageRoute } from './LandingPage';

export const DonorDashboard: React.FC<{ onNavigate: (r: AppPageRoute) => void }> = ({
  onNavigate,
}) => {
  const { apiFetch } = useAuth();
  const [bundle, setBundle] = useState<any>(null);
  const [sosList, setSosList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [meData, sosRes] = await Promise.all([
        apiFetch('/api/donors/me'),
        fetch('/api/sos').then((r) => r.json()),
      ]);
      setBundle(meData);
      setSosList(
        (sosRes.requests || []).filter((r: any) => !['Fulfilled', 'Cancelled'].includes(r.status))
      );
    } catch {
      // ignore if not donor
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleAvailability = async () => {
    if (!bundle?.donor) return;
    const next = !bundle.donor.isAvailable;
    await apiFetch('/api/donors/me', {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable: next }),
    });
    setMsg(`Availability updated to ${next ? 'Active' : 'Paused'}.`);
    load();
  };

  if (loading) return <div className="text-sm text-slate-500 p-6">Loading Donor Dashboard...</div>;
  if (!bundle?.donor) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        This workspace is tailored for Donor accounts. Use the navigation to search blood or view your role workspace.
      </div>
    );
  }

  const { donor, history, certificates, appointments, qrIdentity, intervalGuidance } = bundle;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">Donor Dashboard</h1>
          <p className="mt-1 text-xs text-slate-600">
            Blood Group <strong className="text-[#C62828]">{donor.bloodGroup}</strong> ·{' '}
            {donor.city}, {donor.state} · Badge: <strong>{donor.badgeTier}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={toggleAvailability}
          className={`rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors ${
            donor.isAvailable ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-slate-600 hover:bg-slate-700'
          }`}
        >
          {donor.isAvailable ? 'Availability: Active (Click to Pause)' : 'Availability: Paused'}
        </button>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Total Donations</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#172554] tabular-nums">
            {donor.totalDonations}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Contribution Points</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#172554] tabular-nums">
            {donor.points}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Verification Status</p>
          <p className="mt-1 text-sm font-bold text-slate-900">
            {donor.isVerified ? 'Verified Account' : 'Pending Review'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Interval Reminder</p>
          <p className="mt-1 text-sm font-bold text-slate-900">
            {intervalGuidance.standardIntervalMet
              ? '90-Day Interval Met'
              : `${intervalGuidance.daysUntilNextReminder} days remaining`}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
        {intervalGuidance.disclaimer}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* QR Donor Identity */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-center">
          <div className="flex items-center justify-center gap-2 text-[#172554]">
            <QrCode className="h-4 w-4" />
            <h2 className="font-display text-base font-bold">Verified Donor QR ID</h2>
          </div>
          {qrIdentity?.qrDataUrl && (
            <img
              src={qrIdentity.qrDataUrl}
              alt="LifeLink Donor QR Code"
              className="mx-auto h-44 w-44 rounded-lg border border-slate-200 p-2"
            />
          )}
          <p className="font-mono text-xs text-slate-600">{qrIdentity?.token}</p>
          <p className="text-[11px] text-slate-500">
            Public scans only show verification status &amp; blood group—never your address or phone.
          </p>
        </div>

        {/* Active SOS Matches */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#172554]">
              Active Emergency Requests
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('sos')}
              className="text-xs font-semibold text-[#C62828] hover:underline"
            >
              Open Full SOS Board &rarr;
            </button>
          </div>
          {sosList.length === 0 ? (
            <p className="text-xs text-slate-500">No active SOS dispatches right now.</p>
          ) : (
            <div className="space-y-2.5">
              {sosList.slice(0, 4).map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-mono font-bold text-[#C62828]">
                      {r.requestCode} · {r.requiredBloodGroup} {r.componentRequired}
                    </p>
                    <p className="text-sm font-semibold text-slate-900">{r.hospitalName}</p>
                    <p className="text-xs text-slate-500">
                      {r.hospitalCity} · {r.emergencyLevel} Urgency
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('sos')}
                    className="rounded-lg bg-[#172554] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Respond
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Certificates & History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-[#C62828]" />
            <h3 className="font-display text-base font-bold text-[#172554]">
              Digital Certificates &amp; Milestones
            </h3>
          </div>
          {certificates.length === 0 ? (
            <p className="text-xs text-slate-500">
              Verified donations logged by blood bank staff will generate digital certificates here.
            </p>
          ) : (
            certificates.map((c: any) => (
              <div key={c.id} className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs">
                <p className="font-mono font-bold text-[#172554]">{c.certificateCode}</p>
                <p className="mt-0.5 font-semibold text-slate-900">{c.milestoneTitle}</p>
                <p className="text-slate-500">Issued by {c.issuedBy}</p>
              </div>
            ))
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#172554]">
              Appointments &amp; Donation History
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('camps')}
              className="text-xs font-semibold text-[#172554] hover:underline"
            >
              Book Camp Slot
            </button>
          </div>
          {appointments.map((a: any) => (
            <div key={a.id} className="text-xs border-b border-slate-100 pb-2">
              <span className="font-semibold capitalize">{a.appointmentType.replace('_', ' ')}</span> ·{' '}
              <span className="font-mono">{new Date(a.scheduledAt).toLocaleString()}</span> ·{' '}
              <span className="text-emerald-700 font-semibold">{a.status}</span>
            </div>
          ))}
          {history.map((h: any) => (
            <div key={h.id} className="text-xs border-b border-slate-100 pb-2">
              <span className="font-semibold">{h.componentType}</span> ({h.unitsDonated} unit) ·{' '}
              <span className="font-mono">{h.donationDate}</span> · Verified by {h.verifiedByStaff}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const PatientDashboard: React.FC<{
  onNavigate: (r: AppPageRoute) => void;
  onOpenSos: () => void;
}> = ({ onNavigate, onOpenSos }) => {
  const { user, token } = useAuth();
  const [requests, setRequests] = useState<any[]>([]);

  useEffect(() => {
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    fetch('/api/sos', { headers })
      .then((r) => r.json())
      .then((d) => setRequests(d.requests || []))
      .catch(() => {});
  }, [token]);

  const myRequests = requests.filter((r) => r.requesterUserId === user?.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">
            Patient &amp; Requester Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search verified blood bank components, submit emergency SOS requests, and track live responses
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onNavigate('search')}
            className="rounded-lg bg-[#172554] px-4 py-2 text-xs font-semibold text-white"
          >
            Search Compatible Blood
          </button>
          <button
            type="button"
            onClick={onOpenSos}
            className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white"
          >
            Dispatch Emergency SOS
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="font-display text-base font-bold text-[#172554]">
          Your Submitted Emergency Requests ({myRequests.length})
        </h2>
        {myRequests.length === 0 ? (
          <p className="text-xs text-slate-500">
            You have not submitted an Emergency SOS request yet. Use the SOS button if urgent blood is required.
          </p>
        ) : (
          myRequests.map((r) => (
            <div
              key={r.id}
              className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="font-mono text-xs font-bold text-[#C62828]">{r.requestCode}</p>
                <p className="text-sm font-bold text-slate-900">
                  {r.requiredBloodGroup} {r.componentRequired} · {r.hospitalName}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#172554]">{r.status}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const HospitalDashboard: React.FC<{
  onNavigate: (r: AppPageRoute) => void;
  onOpenSos: () => void;
}> = ({ onNavigate, onOpenSos }) => {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<any>(null);
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await apiFetch('/api/hospital/overview');
      setData(d);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const addStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/hospital/staff', {
      method: 'POST',
      body: JSON.stringify({ name: staffName, role: staffRole, email: staffEmail }),
    });
    setStaffName('');
    setStaffRole('');
    setStaffEmail('');
    setMsg('Authorized staff member added.');
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">Hospital Operations</h1>
          <p className="mt-1 text-sm text-slate-600">
            {data?.hospital?.name || 'Hospital Transfusion Desk'} ·{' '}
            {data?.hospital?.isVerified ? 'Verified Facility' : 'Pending Verification'}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800"
          >
            View Blood Bank Stock
          </button>
          <button
            type="button"
            onClick={onOpenSos}
            className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white"
          >
            Create Hospital SOS
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-[#172554]">
            Active Emergency Dispatches ({(data?.requests || []).length})
          </h2>
          {(data?.requests || []).slice(0, 6).map((r: any) => (
            <div key={r.id} className="border-b border-slate-100 pb-2.5 text-xs flex justify-between">
              <div>
                <span className="font-mono font-bold text-[#C62828]">{r.requestCode}</span> ·{' '}
                <strong>{r.requiredBloodGroup}</strong> {r.componentRequired} ({r.unitsRequired}u) —{' '}
                {r.patientName}
              </div>
              <span className="font-semibold text-[#172554]">{r.status}</span>
            </div>
          ))}
        </div>

        <form
          onSubmit={addStaff}
          className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-3"
        >
          <h2 className="font-display text-base font-bold text-[#172554]">
            Authorized Hospital Staff
          </h2>
          <div className="space-y-1.5 text-xs">
            {(data?.hospital?.authorizedStaff || []).map((s: any, idx: number) => (
              <div key={idx} className="flex justify-between border-b border-slate-100 pb-1">
                <span className="font-semibold">{s.name}</span>
                <span className="text-slate-500">{s.role}</span>
              </div>
            ))}
          </div>
          <div className="pt-2 space-y-2 border-t border-slate-100">
            <input
              type="text"
              required
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="Staff Full Name"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value)}
              placeholder="Role (e.g. Blood Bank Liaison)"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <input
              type="email"
              required
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="Staff Email"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-[#172554] py-2 text-xs font-semibold text-white"
            >
              Add Authorized Staff
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const BloodBankDashboard: React.FC<{ onNavigate: (r: AppPageRoute) => void }> = ({
  onNavigate,
}) => {
  const { user, apiFetch } = useAuth();
  const [donorId, setDonorId] = useState('1');
  const [comp, setComp] = useState('Red Blood Cells');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const logDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const data = await apiFetch(`/api/donors/${donorId}/donations`, {
        method: 'POST',
        body: JSON.stringify({ componentType: comp }),
      });
      setMsg(`Donation recorded and Certificate ${data.certificate.certificateCode} issued.`);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172554]">
          Blood Bank Operations Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {user?.bloodBankProfile?.name || user?.fullName} · Component inventory, expiry alerts, SOS fulfillment, and donor collection verification
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-[#172554]"
        >
          <Droplets className="h-5 w-5 text-[#C62828]" />
          <h2 className="mt-3 font-display text-base font-bold text-[#172554]">
            Manage Component Inventory
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Add batches, clear expired stock, and dispatch facility transfers.
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('sos')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-[#172554]"
        >
          <AlertTriangle className="h-5 w-5 text-amber-600" />
          <h2 className="mt-3 font-display text-base font-bold text-[#172554]">
            Incoming SOS Escalations
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Verify hospital requests and update fulfillment status.
          </p>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('camps')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left hover:border-[#172554]"
        >
          <Users className="h-5 w-5 text-[#172554]" />
          <h2 className="mt-3 font-display text-base font-bold text-[#172554]">
            Donation Camp Scheduling
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Create community drives and monitor slot bookings.
          </p>
        </button>
      </div>

      <form
        onSubmit={logDonation}
        className="max-w-xl rounded-xl border border-slate-200 bg-white p-5 space-y-3"
      >
        <h3 className="font-display text-base font-bold text-[#172554]">
          Record Verified Clinical Donation &amp; Issue Certificate
        </h3>
        {msg && <p className="text-xs text-emerald-700 font-semibold">{msg}</p>}
        {err && <p className="text-xs text-red-700 font-semibold">{err}</p>}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Donor ID #</label>
            <input
              type="number"
              min={1}
              value={donorId}
              onChange={(e) => setDonorId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Component</label>
            <select
              value={comp}
              onChange={(e) => setComp(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option>Whole Blood</option>
              <option>Red Blood Cells</option>
              <option>Plasma</option>
              <option>Platelets</option>
            </select>
          </div>
        </div>
        <button
          type="submit"
          className="rounded-lg bg-[#172554] px-4 py-2 text-xs font-semibold text-white"
        >
          Verify Collection &amp; Issue Certificate
        </button>
      </form>
    </div>
  );
};

export const AdminDashboard: React.FC = () => {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<'verifications' | 'sos' | 'users' | 'audit'>('verifications');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await apiFetch('/api/admin/overview');
      setData(d);
    } catch {
      // ignore
    }
  }, [apiFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const verifyEntity = async (entityType: string, id: number, isVerified: boolean) => {
    await apiFetch(`/api/admin/verify/${entityType}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isVerified }),
    });
    setMsg(`Updated ${entityType} #${id} verification status.`);
    load();
  };

  const toggleSuspicious = async (id: number, current: boolean) => {
    await apiFetch(`/api/admin/sos/${id}/flag`, {
      method: 'PATCH',
      body: JSON.stringify({
        isFlaggedSuspicious: !current,
        flagReason: !current ? 'Flagged for administrative review' : '',
      }),
    });
    setMsg(`Updated SOS #${id} review status.`);
    load();
  };

  const toggleUserActive = async (id: number, current: boolean) => {
    await apiFetch(`/api/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !current }),
    });
    load();
  };

  if (!data) return <div className="p-6 text-sm text-slate-500">Loading Admin Console...</div>;

  const m = data.metrics;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172554]">
          Platform Administration &amp; Governance
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Entity verification, suspicious SOS triage, account oversight, and immutable audit logs
        </p>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Total Users', value: m.totalUsers },
          { label: 'Verified Donors', value: `${m.verifiedDonors} / ${m.totalDonors}` },
          { label: 'Hospitals & Banks', value: `${m.registeredHospitals} / ${m.registeredBloodBanks}` },
          { label: 'Active / Completed SOS', value: `${m.activeRequests} / ${m.completedRequests}` },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{k.label}</p>
            <p className="mt-1 font-mono text-xl font-bold text-[#172554] tabular-nums">
              {k.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {(
          [
            { id: 'verifications', label: 'Verifications' },
            { id: 'sos', label: 'SOS Review' },
            { id: 'users', label: 'User Accounts' },
            { id: 'audit', label: 'Audit Logs' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold ${
              tab === t.id ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'verifications' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#172554]">Donors</h2>
            {data.donors.map((d: any) => (
              <div key={d.id} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2">
                <div>
                  <span className="font-semibold">{d.fullName}</span> ({d.bloodGroup} · {d.city})
                </div>
                <button
                  type="button"
                  onClick={() => verifyEntity('donor', d.id, !d.isVerified)}
                  className={`rounded px-2.5 py-1 font-semibold ${
                    d.isVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {d.isVerified ? 'Verified' : 'Verify Donor'}
                </button>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#172554]">
              Hospitals &amp; Blood Banks
            </h2>
            {data.hospitals.map((h: any) => (
              <div key={`h-${h.id}`} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2">
                <span>Hospital: {h.name}</span>
                <button
                  type="button"
                  onClick={() => verifyEntity('hospital', h.id, !h.isVerified)}
                  className="rounded px-2.5 py-1 font-semibold bg-slate-100 text-[#172554]"
                >
                  {h.isVerified ? 'Verified' : 'Approve'}
                </button>
              </div>
            ))}
            {data.bloodBanks.map((b: any) => (
              <div key={`b-${b.id}`} className="flex items-center justify-between text-xs border-b border-slate-100 pb-2">
                <span>Blood Bank: {b.name}</span>
                <button
                  type="button"
                  onClick={() => verifyEntity('blood_bank', b.id, !b.isVerified)}
                  className="rounded px-2.5 py-1 font-semibold bg-slate-100 text-[#172554]"
                >
                  {b.isVerified ? 'Verified' : 'Approve'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'sos' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          {data.requests.map((r: any) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-2.5 text-xs">
              <div>
                <span className="font-mono font-bold">{r.requestCode}</span> · {r.hospitalName} ·{' '}
                {r.requiredBloodGroup} ({r.status})
              </div>
              <button
                type="button"
                onClick={() => toggleSuspicious(r.id, r.isFlaggedSuspicious)}
                className={`rounded px-3 py-1 font-semibold ${
                  r.isFlaggedSuspicious
                    ? 'bg-red-100 text-red-800'
                    : 'border border-slate-300 text-slate-700'
                }`}
              >
                {r.isFlaggedSuspicious ? 'Flagged Suspicious (Clear)' : 'Flag for Review'}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2.5">
          {data.users.map((u: any) => (
            <div key={u.id} className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs">
              <div>
                <strong>{u.fullName}</strong> ({u.email}) · <span className="uppercase">{u.role}</span>
              </div>
              <button
                type="button"
                onClick={() => toggleUserActive(u.id, u.isActive)}
                className={`rounded px-2.5 py-1 font-semibold ${
                  u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                }`}
              >
                {u.isActive ? 'Active' : 'Suspended'}
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 text-xs">
          {data.auditLogs.map((log: any) => (
            <div key={log.id} className="flex flex-wrap justify-between border-b border-slate-100 pb-1.5">
              <span>
                <span className="font-mono font-bold text-[#172554]">{log.action}</span> ·{' '}
                {log.entityType} ({log.entityId}) · {log.actorEmail}
              </span>
              <span className="font-mono text-slate-400">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
