import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Compass, MapPin, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { LeafletMap, MapMarkerPoint } from '../components/LeafletMap';
import { useAuth } from '../context/AuthContext';
import { BLOOD_COMPONENTS, BLOOD_GROUPS, getCompatibleDonorGroups } from '../lib/compatibility';

export const SearchAndMapPage: React.FC<{ onOpenSos: () => void }> = ({ onOpenSos }) => {
  const { token } = useAuth();
  const [bloodGroup, setBloodGroup] = useState('O-');
  const [component, setComponent] = useState('Red Blood Cells');
  const [city, setCity] = useState('');
  const [radiusKm, setRadiusKm] = useState(50);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(true);
  const [center, setCenter] = useState<[number, number]>([12.9716, 77.5946]);

  const [results, setResults] = useState<{ donors: any[]; bloodBanks: any[] }>({
    donors: [],
    bloodBanks: [],
  });
  const [aiAdvice, setAiAdvice] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        bloodGroup,
        component,
        city,
        radiusKm: String(radiusKm),
        verifiedOnly: String(verifiedOnly),
        availableOnly: String(availableOnly),
        lat: String(center[0]),
        lng: String(center[1]),
      });
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const [searchRes, aiRes] = await Promise.all([
        fetch(`/api/search?${params.toString()}`, { headers }),
        fetch('/api/ai/match', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...headers },
          body: JSON.stringify({
            bloodGroup,
            component,
            city: city || 'Bengaluru',
            radiusKm,
            lat: center[0],
            lng: center[1],
          }),
        }),
      ]);

      const searchData = await searchRes.json();
      const aiData = await aiRes.json();
      if (!searchRes.ok) throw new Error(searchData.error || 'Search failed.');
      setResults({ donors: searchData.donors || [], bloodBanks: searchData.bloodBanks || [] });
      setAiAdvice(aiData.advice || null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [bloodGroup, component, city, radiusKm, verifiedOnly, availableOnly, center, token]);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  const useBrowserLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setCenter([pos.coords.latitude, pos.coords.longitude]),
      () => setError('Browser location denied; showing Bengaluru metro coordinates.')
    );
  };

  const compatibleGroups = getCompatibleDonorGroups(bloodGroup, component);

  const mapMarkers: MapMarkerPoint[] = [
    ...results.bloodBanks.map((b) => ({
      id: `bank-${b.id}`,
      lat: b.latitude,
      lng: b.longitude,
      title: b.name,
      subtitle: `${b.city} · ${b.phone}`,
      detail: `${b.compatibleUnits} compatible unit(s) of ${component}`,
      kind: 'bank' as const,
    })),
    ...results.donors
      .filter((d) => d.approximateLat && d.approximateLng)
      .map((d) => ({
        id: `donor-${d.id}`,
        lat: d.approximateLat,
        lng: d.approximateLng,
        title: `${d.donorHandle} (${d.bloodGroup})`,
        subtitle: `${d.city} · ${d.distanceKm ?? '?'} km away`,
        kind: 'donor' as const,
      })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">
            Smart Blood Search &amp; Compatibility Map
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Component-aware clinical compatibility rules · Privacy-preserving donor proximity zones
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSos}
          className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
        >
          Trigger Emergency SOS
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Recipient Blood Group
            </label>
            <select
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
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
              Blood Component
            </label>
            <select
              value={component}
              onChange={(e) => setComponent(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {BLOOD_COMPONENTS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">City Filter</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Bengaluru, Mysuru"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Radius ({radiusKm} km)
            </label>
            <input
              type="range"
              min={5}
              max={200}
              step={5}
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full mt-2 accent-[#C62828]"
            />
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={runSearch}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-[#172554] px-4 py-2 text-sm font-semibold text-white hover:bg-slate-900"
            >
              <Search className="h-4 w-4" />
              Search
            </button>
            <button
              type="button"
              onClick={useBrowserLocation}
              className="rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50"
              title="Use my current location"
            >
              <Compass className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <div>
            Clinically compatible donor groups for <strong>{bloodGroup} {component}</strong>:{' '}
            <span className="font-mono font-semibold text-[#172554]">
              {compatibleGroups.join(', ')}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
              />
              Verified Donors Only
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
              />
              Available Only
            </label>
          </div>
        </div>
      </div>

      {/* AI Smart Donor Match Advisory Card */}
      {aiAdvice && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-[#172554] shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h2 className="font-display text-base font-bold text-[#172554]">
                {aiAdvice.headline}
              </h2>
              <p className="text-sm text-slate-600">{aiAdvice.summary}</p>
              <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                {(aiAdvice.nextSteps || []).map((s: string, idx: number) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
              <p className="text-[11px] text-slate-500 pt-1">{aiAdvice.clinicalDisclaimer}</p>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Map + Results Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <LeafletMap center={center} radiusKm={radiusKm} markers={mapMarkers} heightClass="h-[480px]" />
          <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
            <span>Map Legend:</span>
            <span className="font-semibold text-[#172554]">BB = Verified Blood Bank</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-emerald-700">
              Green Zone = Approximate Donor Area (Residential Privacy Protected)
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5 max-h-[520px] overflow-y-auto pr-1">
          <div>
            <h3 className="font-display text-sm font-bold text-[#172554] mb-2">
              Participating Blood Banks ({results.bloodBanks.length})
            </h3>
            {loading ? (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
                Searching facilities...
              </div>
            ) : results.bloodBanks.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
                No blood banks matched this radius. Try expanding search radius.
              </div>
            ) : (
              <div className="space-y-2.5">
                {results.bloodBanks.map((bank) => (
                  <div key={bank.id} className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <Building2 className="h-3.5 w-3.5" />
                          <span>{bank.city}</span>
                          {bank.distanceKm !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{bank.distanceKm} km</span>
                            </>
                          )}
                        </div>
                        <h4 className="mt-1 text-sm font-bold text-slate-900">{bank.name}</h4>
                        <p className="text-xs text-slate-600">{bank.address}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono text-lg font-bold text-[#C62828] tabular-nums">
                          {bank.compatibleUnits}
                        </span>
                        <p className="text-[11px] text-slate-500">units</p>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                      <span className="font-mono text-slate-700">{bank.phone}</span>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${bank.latitude},${bank.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#172554] hover:underline"
                      >
                        Directions &rarr;
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="font-display text-sm font-bold text-[#172554] mb-2">
              Compatible Donors ({results.donors.length})
            </h3>
            {results.donors.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
                No available donors matched within {radiusKm} km. Contact listed blood banks or trigger Emergency SOS.
              </div>
            ) : (
              <div className="space-y-2.5">
                {results.donors.map((d) => (
                  <div key={d.id} className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-bold text-[#C62828]">{d.bloodGroup}</span>
                          <span aria-hidden="true">·</span>
                          <span>{d.city}</span>
                          {d.distanceKm !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{d.distanceKm} km</span>
                            </>
                          )}
                        </div>
                        <p className="mt-1 text-sm font-bold text-slate-900">{d.displayName}</p>
                        <p className="text-[11px] text-slate-500">
                          {d.donorHandle} · {d.isVerified ? 'Verified Profile' : 'Unverified'} ·{' '}
                          {d.intervalReady ? 'Standard interval met' : 'Recent donation interval'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenSos}
                        className="rounded-lg border border-[#C62828] px-3 py-1.5 text-xs font-semibold text-[#C62828] hover:bg-red-50 whitespace-nowrap"
                      >
                        Request via SOS
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
