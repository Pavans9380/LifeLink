import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS } from '../lib/compatibility';
import type { BloodGroup, UrgencyLevel } from '../types';

interface SosModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (requestCode: string) => void;
}

export function SosModal({ open, onClose, onCreated }: SosModalProps) {
  const { apiFetch, bumpDataVersion } = useAuth();
  const [patientName, setPatientName] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O-');
  const [unitsRequired, setUnitsRequired] = useState(2);
  const [hospitalName, setHospitalName] = useState("St. Martha's Regional Blood Bank");
  const [city, setCity] = useState('Bengaluru');
  const [urgency, setUrgency] = useState<UrgencyLevel>('Critical');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ok: boolean; requestCode: string }>('/api/sos', {
        method: 'POST',
        body: JSON.stringify({
          patientName,
          bloodGroup,
          unitsRequired,
          hospitalName,
          city,
          urgency,
          notes,
        }),
      });
      setCreatedCode(res.requestCode);
      bumpDataVersion();
    } catch (err: any) {
      setError(err?.message || 'Unable to broadcast SOS.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setCreatedCode(null);
    setPatientName('');
    setNotes('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div
        role="dialog"
        aria-label="Trigger Emergency SOS"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-[#C62828]" />
            <h2 className="text-base font-bold text-slate-900">Broadcast Emergency Blood SOS</h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close SOS modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {createdCode ? (
          <div className="space-y-4 p-6">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" />
              <div>
                <div className="text-sm font-bold text-slate-900">
                  SOS Broadcast Active · <span className="font-mono">{createdCode}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Matching compatible donors and verified blood banks in {city} have received an in-app alert. Donor
                  contact details will unlock automatically as soon as a donor accepts.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={resetAndClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              {onCreated && (
                <button
                  type="button"
                  onClick={() => {
                    const code = createdCode;
                    resetAndClose();
                    onCreated(code);
                  }}
                  className="rounded-lg bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-900"
                >
                  View Live SOS Board
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-6">
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#C62828]">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Patient / Ward Name</label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g. Rajesh Verma (ICU-2)"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#172554] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Required Blood Group</label>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-semibold text-slate-900 focus:border-[#172554] focus:outline-none"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Units Needed</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={unitsRequired}
                  onChange={(e) => setUnitsRequired(Number(e.target.value) || 1)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-[#172554] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#172554] focus:outline-none"
                >
                  <option value="Bengaluru">Bengaluru</option>
                  <option value="Mysuru">Mysuru</option>
                  <option value="Mangaluru">Mangaluru</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Urgency</label>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#172554] focus:outline-none"
                >
                  <option value="Critical">Critical (Immediate)</option>
                  <option value="High">High (Within 4h)</option>
                  <option value="Normal">Normal (Scheduled)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Hospital / Blood Bank</label>
              <input
                type="text"
                required
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#172554] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Clinical Notes</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Cross-match counter, component preference (Packed RBC / Platelets)..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#172554] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={resetAndClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[#C62828] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-800 disabled:opacity-60"
              >
                {submitting ? 'Broadcasting...' : 'Broadcast Emergency SOS'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
