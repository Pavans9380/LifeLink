import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, Phone, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { SosRequestRecord, SosStatus } from '../types';

interface EmergencySosPageProps {
  onOpenSosModal: () => void;
  onGoAuth: () => void;
}

export function EmergencySosPage({ onOpenSosModal, onGoAuth }: EmergencySosPageProps) {
  const { user, apiFetch, dataVersion, bumpDataVersion, demoLogin } = useAuth();
  const [requests, setRequests] = useState<SosRequestRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<'All' | SosStatus>('All');
  const [loading, setLoading] = useState(true);
  const [actionMessage, setActionMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<{ requests: SosRequestRecord[] }>('/api/sos')
      .then((res) => {
        if (active) setRequests(res.requests);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load SOS requests.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiFetch, dataVersion]);

  const handleDonorRespond = async (sosId: number, status: 'accepted' | 'declined') => {
    setError('');
    setActionMessage('');
    try {
      await apiFetch(`/api/sos/${sosId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ status, shareContact: status === 'accepted' }),
      });
      setActionMessage(
        status === 'accepted'
          ? 'SOS accepted. Your contact details have been securely shared with the requesting hospital & patient.'
          : 'Response recorded as declined.',
      );
      bumpDataVersion();
    } catch (err: any) {
      setError(err?.message || 'Unable to submit SOS response.');
    }
  };

  const handleStatusChange = async (sosId: number, nextStatus: SosStatus) => {
    setError('');
    setActionMessage('');
    try {
      await apiFetch(`/api/sos/${sosId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setActionMessage(`SOS updated to ${nextStatus}.`);
      bumpDataVersion();
    } catch (err: any) {
      setError(err?.message || 'Unable to update SOS status.');
    }
  };

  const filtered = requests.filter((r) => (statusFilter === 'All' ? true : r.status === statusFilter));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">Emergency SOS Dispatch Board</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track emergency requests across the 3-stage pipeline: Open → Donor Responding → Fulfilled.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!user && (
            <button
              type="button"
              onClick={() => demoLogin('donor')}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#172554] hover:bg-slate-50 whitespace-nowrap"
            >
              Demo Login as Donor to Respond
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSosModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>New Emergency SOS</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {(['All', 'Open', 'Donor Responding', 'Fulfilled'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                statusFilter === tab ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <span className="font-mono text-xs text-slate-500 tabular-nums">{filtered.length} active records</span>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#C62828]">
          {error}
        </div>
      )}
      {actionMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#16A34A]">
          {actionMessage}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">No SOS requests in this status filter.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((sos) => {
            const canManage =
              user &&
              (['hospital', 'admin'].includes(user.role) || user.id === sos.requesterUserId);
            const isDonor = user?.role === 'donor';
            const myResponse = isDonor
              ? sos.responses.find((resp) => resp.donorId === user?.donor?.id)
              : undefined;

            const stageIdx = sos.status === 'Open' ? 1 : sos.status === 'Donor Responding' ? 2 : 3;

            return (
              <div key={sos.id} className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 md:flex-row md:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#172554]">{sos.requestCode}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          sos.urgency === 'Critical'
                            ? 'text-[#C62828]'
                            : sos.urgency === 'High'
                              ? 'text-[#D97706]'
                              : 'text-slate-600'
                        }`}
                      >
                        {sos.urgency} Urgency
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-500">{sos.city}</span>
                    </div>
                    <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                      {sos.patientName} — <span className="font-mono text-[#C62828]">{sos.bloodGroup}</span> ({sos.unitsRequired}{' '}
                      {sos.unitsRequired === 1 ? 'unit' : 'units'})
                    </h2>
                    <p className="mt-1 text-xs font-medium text-slate-600">{sos.hospitalName}</p>
                    {sos.notes && <p className="mt-2 text-sm text-slate-600">{sos.notes}</p>}
                  </div>

                  {/* 3-Stage Pipeline Indicator */}
                  <div className="shrink-0">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span className={stageIdx >= 1 ? 'text-[#C62828]' : 'text-slate-400'}>1. Open</span>
                      <span className="text-slate-300">→</span>
                      <span className={stageIdx >= 2 ? 'text-[#D97706]' : 'text-slate-400'}>
                        2. Donor Responding
                      </span>
                      <span className="text-slate-300">→</span>
                      <span className={stageIdx >= 3 ? 'text-[#16A34A]' : 'text-slate-400'}>3. Fulfilled</span>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-1">
                      <div className={`h-1.5 rounded-full ${stageIdx >= 1 ? 'bg-[#C62828]' : 'bg-slate-200'}`} />
                      <div className={`h-1.5 rounded-full ${stageIdx >= 2 ? 'bg-[#D97706]' : 'bg-slate-200'}`} />
                      <div className={`h-1.5 rounded-full ${stageIdx >= 3 ? 'bg-[#16A34A]' : 'bg-slate-200'}`} />
                    </div>
                  </div>
                </div>

                {/* Responses & Actions */}
                <div className="mt-4 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="space-y-1.5">
                    {sos.responses.length === 0 ? (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <AlertTriangle className="h-3.5 w-3.5 text-[#D97706]" />
                        <span>Awaiting compatible donor acceptance.</span>
                      </div>
                    ) : (
                      sos.responses.map((resp) => (
                        <div key={resp.id} className="flex flex-wrap items-center gap-2 text-xs">
                          <CheckCircle2
                            className={`h-3.5 w-3.5 ${
                              resp.status === 'accepted' ? 'text-[#16A34A]' : 'text-slate-400'
                            }`}
                          />
                          <span className="font-semibold text-slate-900">{resp.donorHandle}</span>
                          <span className="font-mono text-slate-600">({resp.donorBloodGroup})</span>
                          <span className="text-slate-500">· {resp.donorArea}</span>
                          <span className="font-medium text-slate-700">· {resp.status}</span>
                          {resp.donorPhone ? (
                            <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#16A34A]">
                              <Phone className="h-3 w-3" />
                              <span>
                                {resp.donorName} ({resp.donorPhone})
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <Lock className="h-3 w-3" />
                              <span>Contact visible to requester/hospital</span>
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isDonor && sos.status !== 'Fulfilled' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDonorRespond(sos.id, 'accepted')}
                          className="rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                        >
                          {myResponse?.status === 'accepted'
                            ? 'Accepted & Contact Shared'
                            : 'Accept SOS & Share Contact'}
                        </button>
                        {myResponse?.status !== 'declined' && (
                          <button
                            type="button"
                            onClick={() => handleDonorRespond(sos.id, 'declined')}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            Decline
                          </button>
                        )}
                      </>
                    )}

                    {canManage && sos.status !== 'Fulfilled' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(sos.id, 'Fulfilled')}
                        className="rounded-lg bg-[#172554] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-900 whitespace-nowrap"
                      >
                        Mark Fulfilled
                      </button>
                    )}

                    {!user && (
                      <button
                        type="button"
                        onClick={onGoAuth}
                        className="text-xs font-semibold text-[#172554] hover:underline whitespace-nowrap"
                      >
                        Sign in to respond or manage →
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
