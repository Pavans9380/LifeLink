import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, FileText, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const PIPELINE_STAGES = [
  'Submitted',
  'Under Verification',
  'Searching for Blood',
  'Donor Responded',
  'Blood Bank Contacted',
  'Fulfilled',
];

export const EmergencySosPage: React.FC<{ onOpenSos: () => void }> = ({ onOpenSos }) => {
  const { user, token, apiFetch } = useAuth();
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [trackCode, setTrackCode] = useState('');
  const [tracked, setTracked] = useState<any>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSos = useCallback(async () => {
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch('/api/sos', { headers });
      const data = await res.json();
      setRequests(data.requests || []);
    } catch {
      setError('Unable to load emergency requests.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadSos();
  }, [loadSos]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setTracked(null);
    if (!trackCode.trim()) return;
    try {
      const res = await fetch(`/api/sos/track/${encodeURIComponent(trackCode.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request ID not found.');
      setTracked(data.request);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDonorRespond = async (requestId: number, responseStatus: 'accepted' | 'declined') => {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/api/sos/${requestId}/respond`, {
        method: 'POST',
        body: JSON.stringify({
          responseStatus,
          etaMinutes: 25,
          notes:
            responseStatus === 'accepted'
              ? 'Donor confirmed readiness for hospital clinical screening.'
              : 'Unavailable at this time.',
        }),
      });
      setFeedback(`Response (${responseStatus}) recorded and requester notified.`);
      loadSos();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleStatusUpdate = async (requestId: number, status: string) => {
    setError(null);
    try {
      await apiFetch(`/api/sos/${requestId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback(`Request updated to "${status}".`);
      loadSos();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">
            Emergency SOS Operations Board
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live multi-stage emergency dispatch tracking, donor response coordination, and blood bank escalation
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSos}
          className="flex items-center gap-2 rounded-lg bg-[#C62828] px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800 whitespace-nowrap"
        >
          <AlertTriangle className="h-4 w-4" />
          New Emergency SOS
        </button>
      </div>

      {/* Request Code Tracker */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <form onSubmit={handleTrack} className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px]">
            <input
              type="text"
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value)}
              placeholder="Track Request ID (e.g. SOS-2026-1042)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#172554] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-lg bg-[#172554] px-4 py-2 text-sm font-semibold text-white hover:bg-slate-900"
          >
            <Search className="h-4 w-4" />
            Track Status
          </button>
        </form>

        {tracked && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-[#F8FAFC] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-mono font-bold text-[#172554]">{tracked.requestCode}</span>
              <span className="font-semibold text-[#C62828]">{tracked.status}</span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {tracked.hospitalName} ({tracked.hospitalCity}) · {tracked.unitsRequired} units of{' '}
              <strong>{tracked.requiredBloodGroup}</strong> {tracked.componentRequired} ·{' '}
              {tracked.donorResponseCount} accepted donor(s)
            </p>
          </div>
        )}
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* SOS Queue */}
      <div className="space-y-4">
        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            Loading emergency requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No active emergency requests in the queue.
          </div>
        ) : (
          requests.map((req) => {
            const stageIdx = PIPELINE_STAGES.indexOf(req.status);
            const isStaff = user && ['hospital', 'blood_bank', 'admin'].includes(user.role);
            const isDonor = user?.role === 'donor';
            const isOwner = user && user.id === req.requesterUserId;

            return (
              <div key={req.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-[#172554]">{req.requestCode}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          req.emergencyLevel === 'Critical'
                            ? 'text-[#C62828]'
                            : req.emergencyLevel === 'High'
                              ? 'text-amber-700'
                              : 'text-slate-700'
                        }`}
                      >
                        {req.emergencyLevel} Priority
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{req.hospitalCity}</span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                      {req.requiredBloodGroup} · {req.componentRequired} ({req.unitsRequired}{' '}
                      unit{req.unitsRequired > 1 ? 's' : ''})
                    </h3>
                    <p className="text-xs text-slate-600">
                      Hospital: <strong>{req.hospitalName}</strong> · Patient: {req.patientName} ·
                      Contact: {req.contactName} ({req.contactPhone})
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="text-xs font-bold text-[#172554]">{req.status}</span>
                    <p className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-slate-500 font-mono">
                      <Clock className="h-3 w-3" />
                      Required by {new Date(req.requiredBy).toLocaleString()}
                    </p>
                    {req.medicalDocPath && isStaff && (
                      <a
                        href={req.medicalDocPath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#172554] hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        View Requisition
                      </a>
                    )}
                  </div>
                </div>

                {/* 6/7-Stage Timeline */}
                {req.status !== 'Cancelled' ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-6 pt-1">
                    {PIPELINE_STAGES.map((stage, idx) => {
                      const done = stageIdx >= idx;
                      return (
                        <div
                          key={stage}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                            done
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                              : 'border-slate-200 bg-slate-50 text-slate-400'
                          }`}
                        >
                          {stage}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    Request Cancelled
                  </div>
                )}

                {/* Donor Responses */}
                {req.responses && req.responses.length > 0 && (
                  <div className="border-t border-slate-100 pt-3 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-700">Donor Responses:</p>
                    {req.responses.map((resp: any) => (
                      <div
                        key={resp.id}
                        className="flex flex-wrap items-center justify-between text-xs text-slate-600"
                      >
                        <span>
                          <CheckCircle2 className="inline h-3.5 w-3.5 text-emerald-600 mr-1" />
                          {resp.donorHandle} ({resp.bloodGroup}, {resp.city}) —{' '}
                          <strong className="capitalize">{resp.responseStatus}</strong>
                          {resp.etaMinutes ? ` · ETA ${resp.etaMinutes} mins` : ''}
                        </span>
                        <span className="text-slate-400">{resp.notes}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Role Actions */}
                {!['Fulfilled', 'Cancelled'].includes(req.status) && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap gap-2">
                      {isDonor && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDonorRespond(req.id, 'accepted')}
                            className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            Accept &amp; Respond
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDonorRespond(req.id, 'declined')}
                            className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Decline
                          </button>
                        </>
                      )}
                      {isStaff && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStatusUpdate(req.id, 'Blood Bank Contacted')}
                            className="rounded-lg border border-[#172554] px-3 py-1.5 text-xs font-semibold text-[#172554] hover:bg-slate-50"
                          >
                            Escalate to Blood Bank
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusUpdate(req.id, 'Fulfilled')}
                            className="rounded-lg bg-[#172554] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
                          >
                            Mark Fulfilled
                          </button>
                        </>
                      )}
                    </div>

                    {(isOwner || isStaff) && (
                      <button
                        type="button"
                        onClick={() => handleStatusUpdate(req.id, 'Cancelled')}
                        className="text-xs font-semibold text-red-700 hover:underline"
                      >
                        Cancel Request
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
