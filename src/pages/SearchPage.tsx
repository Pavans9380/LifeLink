import React, { useEffect, useState } from 'react';
import { Building2, List, Lock, Map as MapIcon, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { LeafletMap } from '../components/LeafletMap';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS } from '../lib/compatibility';
import type { BloodGroup, DonorRecord, HospitalRecord } from '../types';

const CITY_CENTERS: Record<string, { lat: number; lng: number }> = {
  All: { lat: 12.9716, lng: 77.5946 },
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mysuru: { lat: 12.2958, lng: 76.6394 },
  Mangaluru: { lat: 12.9141, lng: 74.856 },
};

export function SearchPage({ onOpenSosModal }: { onOpenSosModal: () => void }) {
  const { apiFetch, dataVersion } = useAuth();
  const [bloodGroup, setBloodGroup] = useState<string>('A+');
  const [city, setCity] = useState<string>('All');
  const [radiusKm, setRadiusKm] = useState<number>(0);
  const [availableOnly, setAvailableOnly] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'cards' | 'map'>('cards');

  const [compatibleGroups, setCompatibleGroups] = useState<BloodGroup[]>([]);
  const [donors, setDonors] = useState<DonorRecord[]>([]);
  const [hospitals, setHospitals] = useState<HospitalRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const center = CITY_CENTERS[city] ?? CITY_CENTERS.All;
    const params = new URLSearchParams({
      bloodGroup,
      city,
      availableOnly: String(availableOnly),
      radiusKm: String(radiusKm),
      lat: String(center.lat),
      lng: String(center.lng),
    });

    apiFetch<{
      compatibleDonorGroups: BloodGroup[];
      donors: DonorRecord[];
      hospitals: HospitalRecord[];
    }>(`/api/search?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setCompatibleGroups(res.compatibleDonorGroups);
        setDonors(res.donors);
        setHospitals(res.hospitals);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [apiFetch, bloodGroup, city, availableOnly, radiusKm, dataVersion]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-[#172554]">Compatible Blood & Donor Search</h1>
          <p className="mt-1 text-sm text-slate-600">
            Filter verified blood banks and voluntary donors by ABO/Rh compatibility, city, and radius.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                viewMode === 'cards' ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>Card List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                viewMode === 'map' ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>Map View</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSosModal}
            className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
          >
            Trigger SOS
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Recipient Blood Group</label>
            <select
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-semibold text-slate-900"
            >
              <option value="All">All Groups</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">City</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="All">All Cities (Karnataka)</option>
              <option value="Bengaluru">Bengaluru</option>
              <option value="Mysuru">Mysuru</option>
              <option value="Mangaluru">Mangaluru</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Distance Radius</label>
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value={0}>Any distance</option>
              <option value={10}>Within 10 km</option>
              <option value={25}>Within 25 km</option>
              <option value={150}>Within 150 km</option>
            </select>
          </div>

          <div className="flex items-end pb-1">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#172554]"
              />
              <span>Available donors only</span>
            </label>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <div>
            Compatible donor groups for <strong className="font-mono text-[#172554]">{bloodGroup}</strong>:{' '}
            <span className="font-mono font-semibold text-slate-900">{compatibleGroups.join(', ')}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-500">
            <Lock className="h-3.5 w-3.5" />
            <span>Donor phone & street address remain masked until an SOS is accepted</span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : viewMode === 'map' ? (
        <LeafletMap donors={donors} hospitals={hospitals} heightClass="h-[520px]" />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Verified Blood Banks */}
          <div className="space-y-4 lg:col-span-6">
            <h2 className="text-base font-bold text-[#172554]">
              Blood Banks ({hospitals.length})
            </h2>
            {hospitals.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                No blood banks match your current filter.
              </div>
            ) : (
              hospitals.map((h) => (
                <div key={h.id} className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-[#172554]" />
                        <h3 className="text-sm font-bold text-slate-900">{h.name}</h3>
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        <span>{h.city}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{h.isVerified ? 'Verified Bank' : 'Pending Verification'}</span>
                        {typeof h.distanceKm === 'number' && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{h.distanceKm} km</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-lg font-bold text-[#172554] tabular-nums">
                        {h.totalUnits ?? 0} units
                      </div>
                      <div className="text-xs text-slate-500">matching stock</div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      <span>{h.address}</span>
                    </span>
                    <span className="flex items-center gap-1 font-mono font-medium text-[#172554]">
                      <Phone className="h-3.5 w-3.5" />
                      <span>{h.phone}</span>
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Privacy-Protected Compatible Donors */}
          <div className="space-y-4 lg:col-span-6">
            <h2 className="text-base font-bold text-[#172554]">
              Compatible Voluntary Donors ({donors.length})
            </h2>
            {donors.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                No donors match your selected filter. Try expanding the radius or broadcasting an Emergency SOS.
              </div>
            ) : (
              donors.map((d) => (
                <div key={d.id} className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-500">
                        <span>{d.isAvailable ? 'Available' : 'Resting'}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{d.isVerified ? 'Verified' : 'Unverified'}</span>
                        {d.rarePhenotype && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-semibold text-[#C62828]">{d.rarePhenotype}</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 text-sm font-bold text-slate-900">
                        {d.contactRevealed && d.fullName ? `${d.fullName} (${d.maskedHandle})` : d.maskedHandle}
                      </h3>
                      <div className="mt-1 text-xs text-slate-600">
                        <span>{d.area}, {d.city}</span>
                        {typeof d.distanceKm === 'number' && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{d.distanceKm} km away</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-lg font-bold text-[#C62828]">{d.bloodGroup}</div>
                      <div className="font-mono text-xs text-slate-500 tabular-nums">
                        {d.totalDonations} donations
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                    {d.contactRevealed ? (
                      <div className="flex items-center gap-2 font-medium text-[#16A34A]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>
                          {d.phone} · {d.streetAddress}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-slate-500">
                        <Lock className="h-3.5 w-3.5" />
                        <span>Contact masked until donor accepts SOS</span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={onOpenSosModal}
                      className="font-semibold text-[#C62828] hover:underline"
                    >
                      Notify via SOS
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
