import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Lock, MapPin, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { DonationCamp, DonorRecord } from '../types';

export function CampsAndRarePage({
  onOpenSosModal,
  onGoAuth,
}: {
  onOpenSosModal: () => void;
  onGoAuth: () => void;
}) {
  const { user, apiFetch, dataVersion, bumpDataVersion } = useAuth();
  const [tab, setTab] = useState<'camps' | 'rare'>('camps');
  const [camps, setCamps] = useState<DonationCamp[]>([]);
  const [rareDonors, setRareDonors] = useState<DonorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [rareImgError, setRareImgError] = useState(false);

  // Publish camp form (hospital/admin)
  const [showNewCamp, setShowNewCamp] = useState(false);
  const [title, setTitle] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [venue, setVenue] = useState('');
  const [campDate, setCampDate] = useState(() => {
    const d = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [totalSlots, setTotalSlots] = useState(80);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      apiFetch<{ camps: DonationCamp[] }>('/api/camps'),
      apiFetch<{ donors: DonorRecord[] }>('/api/rare-donors'),
    ])
      .then(([campRes, rareRes]) => {
        if (!active) return;
        setCamps(campRes.camps);
        setRareDonors(rareRes.donors);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiFetch, dataVersion]);

  const handleRsvp = async (campId: number) => {
    setError('');
    setFeedback('');
    if (!user) {
      onGoAuth();
      return;
    }
    try {
      const res = await apiFetch<{ hasRsvped: boolean }>(`/api/camps/${campId}/rsvp`, {
        method: 'POST',
      });
      setFeedback(res.hasRsvped ? 'Camp slot reserved in your schedule.' : 'Camp reservation cancelled.');
      bumpDataVersion();
    } catch (err: any) {
      setError(err?.message || 'Unable to update RSVP.');
    }
  };

  const handleCreateCamp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await apiFetch('/api/camps', {
        method: 'POST',
        body: JSON.stringify({ title, city, venue, campDate, totalSlots }),
      });
      setTitle('');
      setVenue('');
      setShowNewCamp(false);
      setFeedback('New blood donation camp published.');
      bumpDataVersion();
    } catch (err: any) {
      setError(err?.message || 'Unable to publish camp.');
    }
  };

  const canPublishCamp = user && ['hospital', 'admin'].includes(user.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">Donation Camps & Rare Blood Network</h1>
          <p className="mt-1 text-sm text-slate-600">
            Reserve slots at upcoming local blood drives or coordinate Bombay (Oh), Rh-null, O-, and AB- registries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab('camps')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'camps' ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Donation Camps ({camps.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('rare')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'rare' ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rare Blood Network ({rareDonors.length})
            </button>
          </div>

          {canPublishCamp && tab === 'camps' && (
            <button
              type="button"
              onClick={() => setShowNewCamp((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#172554] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-900 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Publish Camp</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#C62828]">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-[#16A34A]">
          {feedback}
        </div>
      )}

      {showNewCamp && canPublishCamp && (
        <form onSubmit={handleCreateCamp} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-sm font-bold text-[#172554]">Publish New Blood Donation Camp</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Camp Title"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="Bengaluru">Bengaluru</option>
              <option value="Mysuru">Mysuru</option>
              <option value="Mangaluru">Mangaluru</option>
            </select>
            <input
              type="text"
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Venue address"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <input
                type="date"
                required
                value={campDate}
                onChange={(e) => setCampDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
              />
              <input
                type="number"
                min={10}
                max={400}
                value={totalSlots}
                onChange={(e) => setTotalSlots(Number(e.target.value) || 60)}
                className="w-20 rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewCamp(false)}
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
            >
              Save Camp
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : tab === 'camps' ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {camps.map((c) => {
            const pct = Math.min(100, Math.round((c.bookedSlots / Math.max(1, c.totalSlots)) * 100));
            return (
              <div key={c.id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <img
                    src={c.imageUrl}
                    alt={c.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="text-xs text-slate-500">
                      <span>{c.city}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{c.campDate}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">
                        {c.startTime}–{c.endTime}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-base font-bold text-slate-900">{c.title}</h2>
                    <p className="mt-1 text-xs font-medium text-[#172554]">{c.organizer}</p>
                    <div className="mt-2 flex items-start gap-1.5 text-xs text-slate-600">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>{c.venue}</span>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                    <div>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-500">Capacity</span>
                        <span className="font-mono font-semibold text-slate-800 tabular-nums">
                          {c.bookedSlots} / {c.totalSlots} slots ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full bg-[#172554]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRsvp(c.id)}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                        c.hasRsvped
                          ? 'border border-emerald-300 bg-emerald-50 text-[#16A34A] hover:bg-emerald-100'
                          : 'bg-[#172554] text-white hover:bg-slate-900'
                      }`}
                    >
                      {c.hasRsvped ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Reserved (Click to Cancel)</span>
                        </>
                      ) : (
                        <>
                          <Calendar className="h-4 w-4" />
                          <span>{user ? '1-Click Reserve Slot' : 'Sign In to RSVP'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 items-stretch gap-6 rounded-2xl border border-slate-200 bg-white p-6 lg:grid-cols-12">
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                <p className="text-xs font-semibold text-[#C62828]">Rare Blood Registry · Karnataka Network</p>
                <h2 className="mt-2 text-xl font-bold text-[#172554]">
                  Bombay (Oh), Rh-null, O- & AB- Rare Phenotype Coordination
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Patients with Bombay phenotype (hh / Oh) cannot receive standard Group O red cells because of anti-H
                  antibodies. LifeLink maintains a privacy-masked registry of verified rare donors ready for hospital-coordinated mobilization.
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onOpenSosModal}
                  className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
                >
                  Broadcast Rare Blood SOS
                </button>
              </div>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 lg:col-span-5">
              {!rareImgError ? (
                <img
                  src="/src/assets/images/rare_blood_network_1796702637303.jpg"
                  alt="Hematology rare blood typing laboratory"
                  referrerPolicy="no-referrer"
                  onError={() => setRareImgError(true)}
                  className="h-full w-full object-cover lg:h-full"
                />
              ) : (
                <div className="flex h-48 items-center justify-center text-xs text-slate-500">
                  Hematology Reference Lab
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {rareDonors.map((d) => (
              <div key={d.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs font-semibold text-[#C62828]">
                      {d.rarePhenotype || `Rare Group ${d.bloodGroup}`}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900">
                      {d.contactRevealed && d.fullName ? d.fullName : d.maskedHandle}
                    </h3>
                    <div className="mt-1 text-xs text-slate-500">
                      {d.area}, {d.city} · {d.isAvailable ? 'Available' : 'Resting'}
                    </div>
                  </div>
                  <div className="font-mono text-xl font-bold text-[#172554]">{d.bloodGroup}</div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  {d.contactRevealed ? (
                    <span className="font-mono font-semibold text-[#16A34A]">{d.phone}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <Lock className="h-3.5 w-3.5" />
                      <span>Identity & phone masked until SOS acceptance</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={onOpenSosModal}
                    className="font-semibold text-[#C62828] hover:underline"
                  >
                    Alert Donor
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
