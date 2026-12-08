import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, FileUp, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '../lib/compatibility';

interface SosModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (requestCode: string) => void;
}

export const SosModal: React.FC<SosModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { token, user } = useAuth();
  const [patientName, setPatientName] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [requiredBloodGroup, setRequiredBloodGroup] = useState('O-');
  const [componentRequired, setComponentRequired] = useState('Red Blood Cells');
  const [unitsRequired, setUnitsRequired] = useState(2);
  const [hospitalCity, setHospitalCity] = useState('Bengaluru');
  const [hospitalState, setHospitalState] = useState('Karnataka');
  const [hospitalAddress, setHospitalAddress] = useState('');
  const [requiredBy, setRequiredBy] = useState(
    new Date(Date.now() + 4 * 3600_000).toISOString().slice(0, 16)
  );
  const [emergencyLevel, setEmergencyLevel] = useState<'Critical' | 'High' | 'Normal'>('Critical');
  const [contactName, setContactName] = useState(user?.fullName || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    requestCode: string;
    notifiedDonorsCount: number;
    notifiedBanksCount: number;
  } | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!patientName.trim() || !hospitalName.trim() || !contactName.trim() || !contactPhone.trim()) {
      setError('Please complete all required patient, hospital, and contact fields.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('patientName', patientName.trim());
      formData.append('hospitalName', hospitalName.trim());
      formData.append('requiredBloodGroup', requiredBloodGroup);
      formData.append('componentRequired', componentRequired);
      formData.append('unitsRequired', String(unitsRequired));
      formData.append('hospitalCity', hospitalCity.trim());
      formData.append('hospitalState', hospitalState.trim());
      formData.append('hospitalAddress', hospitalAddress.trim() || hospitalCity.trim());
      formData.append('requiredBy', requiredBy);
      formData.append('emergencyLevel', emergencyLevel);
      formData.append('contactName', contactName.trim());
      formData.append('contactPhone', contactPhone.trim());
      if (file) {
        formData.append('medicalDocument', file);
      }

      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/sos', { method: 'POST', headers, body: formData });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit SOS request.');
      }

      setResult({
        requestCode: data.request.requestCode,
        notifiedDonorsCount: data.notifiedDonorsCount,
        notifiedBanksCount: data.notifiedBanksCount,
      });
      if (onSuccess) onSuccess(data.request.requestCode);
    } catch (err: any) {
      setError(err.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-modal-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl my-8">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#C62828] text-white">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 id="sos-modal-title" className="text-lg font-bold text-slate-900">
                Emergency SOS Blood Dispatch
              </h2>
              <p className="text-xs text-slate-500">
                Alerts compatible nearby donors &amp; escalates to verified blood banks
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close Emergency SOS dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {result ? (
          <div className="p-6 space-y-5">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-bold text-emerald-950">
                    Emergency Request Dispatched
                  </h3>
                  <p className="mt-1 text-sm text-emerald-900">
                    Unique Request ID:{' '}
                    <span className="font-mono font-semibold">{result.requestCode}</span>
                  </p>
                  <p className="mt-2 text-sm text-emerald-800">
                    Notified {result.notifiedDonorsCount} eligible compatible donor(s) and{' '}
                    {result.notifiedBanksCount} nearby verified blood bank(s).
                  </p>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  onClose();
                }}
                className="rounded-lg bg-[#172554] px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-900"
              >
                Track on Emergency Board
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                <ShieldAlert className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Patient Name *
                </label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Full patient name"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#C62828] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hospital Name *
                </label>
                <input
                  type="text"
                  required
                  value={hospitalName}
                  onChange={(e) => setHospitalName(e.target.value)}
                  placeholder="e.g. St. Johns Medical College"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#C62828] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Blood Group *
                </label>
                <select
                  value={requiredBloodGroup}
                  onChange={(e) => setRequiredBloodGroup(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-[#C62828] focus:outline-none"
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
                  Component Required *
                </label>
                <select
                  value={componentRequired}
                  onChange={(e) => setComponentRequired(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#C62828] focus:outline-none"
                >
                  {BLOOD_COMPONENTS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Units Needed *
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={unitsRequired}
                  onChange={(e) => setUnitsRequired(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#C62828] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={hospitalCity}
                  onChange={(e) => setHospitalCity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#C62828] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">State *</label>
                <input
                  type="text"
                  required
                  value={hospitalState}
                  onChange={(e) => setHospitalState(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#C62828] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Required By *
                </label>
                <input
                  type="datetime-local"
                  value={requiredBy}
                  onChange={(e) => setRequiredBy(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#C62828] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hospital Address / Ward Details
              </label>
              <input
                type="text"
                value={hospitalAddress}
                onChange={(e) => setHospitalAddress(e.target.value)}
                placeholder="Street, ward, or transfusion desk location"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#C62828] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Urgency Level *
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['Critical', 'High', 'Normal'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setEmergencyLevel(lvl)}
                      className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                        emergencyLevel === lvl
                          ? lvl === 'Critical'
                            ? 'border-[#C62828] bg-[#C62828] text-white'
                            : lvl === 'High'
                              ? 'border-amber-600 bg-amber-600 text-white'
                              : 'border-[#172554] bg-[#172554] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Person *
                </label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#C62828] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91-98..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#C62828] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Medical Requisition Upload (Optional — PDF, PNG, JPG max 5MB)
              </label>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-600 hover:border-slate-400">
                <FileUp className="h-4 w-4 text-slate-500" />
                <span className="truncate">
                  {file ? file.name : 'Attach hospital requisition slip (optional)'}
                </span>
                <input
                  type="file"
                  accept=".pdf,image/png,image/jpeg,image/webp"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-4">
              <p className="text-xs text-slate-500">
                Protected by rate limiting and clinical verification workflows.
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#C62828] px-5 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                >
                  {submitting ? 'Dispatching SOS...' : 'Dispatch SOS Request'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
