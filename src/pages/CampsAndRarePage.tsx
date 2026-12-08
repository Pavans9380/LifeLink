import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Droplets, MapPin, Plus, ShieldCheck, Users } from 'lucide-react';
import { LeafletMap } from '../components/LeafletMap';
import { useAuth } from '../context/AuthContext';

export const DonationCampsView: React.FC = () => {
  const { user, apiFetch } = useAuth();
  const [camps, setCamps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [venueAddress, setVenueAddress] = useState('');
  const [startTime, setStartTime] = useState(
    new Date(Date.now() + 72 * 3600_000).toISOString().slice(0, 16)
  );
  const [endTime, setEndTime] = useState(
    new Date(Date.now() + 80 * 3600_000).toISOString().slice(0, 16)
  );
  const [totalSlots, setTotalSlots] = useState(60);

  const canCreate = user && ['blood_bank', 'hospital', 'admin'].includes(user.role);

  const loadCamps = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/camps');
      const data = await res.json();
      setCamps(data.camps || []);
    } catch {
      setError('Unable to load donation camps.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCamps();
  }, [loadCamps]);

  const handleCreateCamp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiFetch('/api/camps', {
        method: 'POST',
        body: JSON.stringify({ title, city, venueAddress, startTime, endTime, totalSlots }),
      });
      setTitle('');
      setVenueAddress('');
      setFeedback('Donation camp published.');
      loadCamps();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleBook = async (campId: number, appointmentType: 'donation_slot' | 'volunteer') => {
    setError(null);
    setFeedback(null);
    if (!user) {
      setError('Please sign in to book a donation slot or volunteer shift.');
      return;
    }
    try {
      await apiFetch(`/api/camps/${campId}/book`, {
        method: 'POST',
        body: JSON.stringify({ appointmentType }),
      });
      setFeedback(
        appointmentType === 'volunteer'
          ? 'Volunteer registration confirmed!'
          : 'Donation slot booked! Check your dashboard appointments.'
      );
      loadCamps();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172554]">
          Blood Donation Camps &amp; Volunteer Drives
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Reserve voluntary donor slots, register camp volunteers, and inspect verified venue maps
        </p>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          {loading ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
              Loading camps...
            </div>
          ) : (
            camps.map((camp) => (
              <div key={camp.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {new Date(camp.startTime).toLocaleString()}
                  </span>
                  <span className="font-mono font-semibold text-[#172554]">
                    {camp.bookedSlots} / {camp.totalSlots} booked
                  </span>
                </div>
                <h2 className="font-display text-lg font-bold text-slate-900">{camp.title}</h2>
                <p className="text-xs text-slate-600">{camp.description}</p>
                <p className="flex items-center gap-1.5 text-xs text-slate-700">
                  <MapPin className="h-3.5 w-3.5 text-[#C62828]" />
                  {camp.venueAddress} ({camp.city})
                </p>
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleBook(camp.id, 'donation_slot')}
                    className="rounded-lg bg-[#C62828] px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
                  >
                    Book Donation Slot
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBook(camp.id, 'volunteer')}
                    className="rounded-lg border border-[#172554] px-4 py-1.5 text-xs font-semibold text-[#172554] hover:bg-slate-50"
                  >
                    Register as Volunteer
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-5 space-y-5">
          <LeafletMap
            center={[12.96, 77.62]}
            zoom={11}
            heightClass="h-[320px]"
            markers={camps.map((c) => ({
              id: `camp-${c.id}`,
              lat: c.latitude,
              lng: c.longitude,
              title: c.title,
              subtitle: c.venueAddress,
              detail: `${c.totalSlots - c.bookedSlots} slots available`,
              kind: 'camp',
            }))}
          />

          {canCreate && (
            <form
              onSubmit={handleCreateCamp}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <h3 className="font-display text-base font-bold text-[#172554]">
                Organize New Donation Camp
              </h3>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Camp Title"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={10}
                  value={totalSlots}
                  onChange={(e) => setTotalSlots(Number(e.target.value))}
                  placeholder="Slots"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <input
                type="text"
                required
                value={venueAddress}
                onChange={(e) => setVenueAddress(e.target.value)}
                placeholder="Venue Street Address"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono"
                />
                <input
                  type="datetime-local"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#172554] py-2 text-xs font-semibold text-white hover:bg-slate-900"
              >
                <Plus className="h-4 w-4" />
                Publish Donation Camp
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const RareBloodNetworkView: React.FC<{ onOpenSos: () => void }> = ({ onOpenSos }) => {
  const { user, apiFetch } = useAuth();
  const [rareDonors, setRareDonors] = useState<any[]>([]);
  const [phenotype, setPhenotype] = useState('Bombay (Oh)');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await fetch('/api/rare-donors');
      const data = await res.json();
      setRareDonors(data.rareDonors || []);
    } catch {
      setError('Failed to load rare blood directory.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setError(null);
    try {
      await apiFetch('/api/rare-donors/register', {
        method: 'POST',
        body: JSON.stringify({ rarePhenotype: phenotype, registryNotes: notes, emergencyOptIn: true }),
      });
      setMsg('Rare blood profile submitted for administrator verification.');
      load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="lg:col-span-7 p-6 flex flex-col justify-center">
          <h1 className="font-display text-2xl font-bold text-[#172554]">
            Rare Blood Group Network
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Dedicated coordination registry for rare phenotypes including Bombay (Oh), Rh-null, O-, AB-, and Kell-negative profiles. Contact details are shielded and only released through verified hospital or blood bank escalation.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onOpenSos}
              className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
            >
              Escalate Rare Emergency Request
            </button>
          </div>
        </div>
        <div className="lg:col-span-5">
          <img
            src="/src/assets/images/rare_blood_network_1796702637303.jpg"
            alt="Precision hematology blood typing laboratory"
            referrerPolicy="no-referrer"
            className="h-56 w-full object-cover lg:h-full"
          />
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-3">
          {rareDonors.map((rd) => (
            <div
              key={rd.id}
              className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-bold text-[#C62828]">{rd.bloodGroup}</span>
                  <span aria-hidden="true">·</span>
                  <span>{rd.rarePhenotype}</span>
                  <span aria-hidden="true">·</span>
                  <span>{rd.city}, {rd.state}</span>
                </div>
                <p className="mt-1 text-sm font-bold text-slate-900">{rd.displayName}</p>
                <p className="text-xs text-slate-600">{rd.registryNotes}</p>
              </div>
              <div className="text-right text-xs">
                <span className={rd.verifiedByAdmin ? 'font-semibold text-emerald-700' : 'text-amber-700'}>
                  {rd.verifiedByAdmin ? 'Admin Verified' : 'Pending Review'}
                </span>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {rd.isAvailable ? 'Emergency Alert Active' : 'Paused'}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-4">
          {user?.role === 'donor' ? (
            <form
              onSubmit={handleEnroll}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <Droplets className="h-4 w-4 text-[#C62828]" />
                <h2 className="font-display text-base font-bold text-[#172554]">
                  Join Rare Donor Registry
                </h2>
              </div>
              <input
                type="text"
                value={phenotype}
                onChange={(e) => setPhenotype(e.target.value)}
                placeholder="Phenotype (e.g. Bombay Oh, AB-)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Screening facility / typing notes"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-[#172554] py-2 text-xs font-semibold text-white hover:bg-slate-900"
              >
                Register Rare Profile
              </button>
            </form>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-slate-600 space-y-2">
              <ShieldCheck className="h-5 w-5 text-[#172554]" />
              <p className="font-semibold text-slate-900">Protected Workflow</p>
              <p>
                Signed-in Donors can enroll rare phenotype records. Hospitals and Blood Banks trigger direct escalation via Emergency SOS.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
