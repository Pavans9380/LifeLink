import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Droplets,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/translations';
import { BLOOD_GROUPS, getCompatibleDonorGroups } from '../lib/compatibility';
import type { BloodGroup, DonationCamp, PortalSummary } from '../types';

export type AppRoute =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'search'
  | 'sos'
  | 'inventory'
  | 'camps'
  | 'analytics';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenSosModal: () => void;
  onOpenHelper: () => void;
}

export function LandingPage({ onNavigate, onOpenSosModal, onOpenHelper }: LandingPageProps) {
  const { apiFetch, dataVersion } = useAuth();
  const { t } = useI18n();
  const [summary, setSummary] = useState<PortalSummary | null>(null);
  const [camps, setCamps] = useState<DonationCamp[]>([]);
  const [selectedRecipient, setSelectedRecipient] = useState<BloodGroup>('A+');
  const [heroImgError, setHeroImgError] = useState(false);
  const [campImgError, setCampImgError] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<PortalSummary>('/api/summary'),
      apiFetch<{ camps: DonationCamp[] }>('/api/camps'),
    ])
      .then(([sumRes, campRes]) => {
        if (!active) return;
        setSummary(sumRes);
        setCamps(campRes.camps.slice(0, 2));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [apiFetch, dataVersion]);

  const compatibleDonors = getCompatibleDonorGroups(selectedRecipient);
  const unitsLookup = new Map((summary?.unitsByGroup ?? []).map((u) => [u.bloodGroup, u.units]));

  return (
    <div className="space-y-12 pb-12">
      {/* Hero Split */}
      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 lg:col-span-7">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#172554]">
                Local-First Coordination · ABO/Rh Verified · Privacy Masked
              </p>
              <h1
                className="mt-3 font-display font-bold tracking-tight text-[#172554]"
                style={{ fontSize: 'clamp(2.1rem, 3.6vw, 3.25rem)', lineHeight: 1.12, textWrap: 'balance' }}
              >
                {t('heroTitle')}
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
                {t('heroSubtitle')}
              </p>
            </div>

            <div className="mt-8 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenSosModal}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#C62828] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-800 whitespace-nowrap"
                >
                  <AlertTriangle className="h-4 w-4" />
                  <span>{t('triggerSos')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('search')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#172554] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-900 whitespace-nowrap"
                >
                  <Search className="h-4 w-4" />
                  <span>{t('findDonorsCta')}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenHelper}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:border-[#172554] hover:text-[#172554] whitespace-nowrap"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{t('offlineHelper')}</span>
                </button>
              </div>
              <p className="text-xs text-slate-500">{t('privacyNote')}</p>
            </div>
          </div>

          <div className="relative min-h-[260px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 lg:col-span-5">
            {!heroImgError ? (
              <img
                src="/src/assets/images/hero_lifelink_care_1796702636784.jpg"
                alt="Hospital blood bank clinical coordination center"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgError(true)}
                className="h-full w-full object-cover lg:h-full"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center bg-slate-100 p-8 text-center">
                <Droplets className="h-10 w-10 text-[#C62828]" />
                <p className="mt-3 text-sm font-semibold text-[#172554]">LifeLink Clinical Blood Coordination</p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-6 text-white">
              <p className="text-xs font-semibold text-slate-200">Verified Regional Network</p>
              <p className="mt-1 text-sm font-medium leading-snug text-white">
                Real-time inventory tracking across Bengaluru, Mysuru, and Mangaluru blood centers.
              </p>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column KPI Strip */}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">{t('liveUnitsLabel')}</div>
            <div className="mt-2 font-mono text-3xl font-bold text-[#172554] tabular-nums">
              {summary ? summary.totalUnits : '--'}
            </div>
            <div className="mt-1 text-xs text-[#16A34A]">Ready across 8 ABO/Rh groups</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">{t('activeDonorsLabel')}</div>
            <div className="mt-2 font-mono text-3xl font-bold text-[#172554] tabular-nums">
              {summary ? summary.activeDonors : '--'}
            </div>
            <div className="mt-1 text-xs text-slate-500">Privacy-masked until SOS acceptance</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">{t('hospitalsLabel')}</div>
            <div className="mt-2 font-mono text-3xl font-bold text-[#172554] tabular-nums">
              {summary ? summary.verifiedHospitals : '--'}
            </div>
            <div className="mt-1 text-xs text-slate-500">Licensed component banks</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">{t('openSosLabel')}</div>
            <div className="mt-2 font-mono text-3xl font-bold text-[#C62828] tabular-nums">
              {summary ? summary.openSosCount : '--'}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {summary ? `${summary.fulfilledSosCount} SOS fulfilled in registry` : 'Live emergency board'}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Blood Type Compatibility Matrix */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
            <div>
              <h2 className="text-xl font-bold text-[#172554] sm:text-2xl">{t('compatTitle')}</h2>
              <p className="mt-1 text-sm text-slate-600">{t('compatSubtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('search')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C62828] hover:underline whitespace-nowrap"
            >
              <span>Search {selectedRecipient} compatible stock</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6">
            <div className="text-xs font-semibold text-slate-500">Select Patient / Recipient Blood Group</div>
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
              {BLOOD_GROUPS.map((bg) => {
                const active = selectedRecipient === bg;
                return (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setSelectedRecipient(bg)}
                    className={`rounded-lg border px-3 py-2.5 font-mono text-sm font-bold transition-colors ${
                      active
                        ? 'border-[#C62828] bg-[#C62828] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#172554]'
                    }`}
                  >
                    {bg}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {BLOOD_GROUPS.map((donorBg) => {
              const isMatch = compatibleDonors.includes(donorBg);
              const stock = unitsLookup.get(donorBg) ?? 0;
              return (
                <div
                  key={donorBg}
                  className={`rounded-xl border p-4 transition-colors ${
                    isMatch ? 'border-emerald-300 bg-emerald-50/70' : 'border-slate-200 bg-slate-50/60 opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-base font-bold text-slate-900">{donorBg}</span>
                    {isMatch && <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />}
                  </div>
                  <div className="mt-2 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                    {stock} units
                  </div>
                  <div className={`mt-1 text-xs font-medium ${isMatch ? 'text-[#16A34A]' : 'text-slate-500'}`}>
                    {isMatch ? `Safe for ${selectedRecipient}` : 'Incompatible'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Camps & Rare Network Highlights */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#172554]">Upcoming Blood Donation Camps</h2>
                <p className="mt-0.5 text-xs text-slate-500">Reserve a slot in 1 click from your account</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('camps')}
                className="text-xs font-semibold text-[#172554] hover:underline whitespace-nowrap"
              >
                All Camps & Rare Network
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {camps.map((camp, idx) => (
                <div key={camp.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    {!campImgError ? (
                      <img
                        src={
                          idx === 0
                            ? '/src/assets/images/camp_community_drive_1796702637185.jpg'
                            : '/src/assets/images/rare_blood_network_1796702637303.jpg'
                        }
                        alt={camp.title}
                        referrerPolicy="no-referrer"
                        onError={() => setCampImgError(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-500">
                        Community Blood Drive
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="text-xs text-slate-500">
                      <span>{camp.city}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{camp.campDate}</span>
                    </div>
                    <h3 className="mt-1 line-clamp-1 text-sm font-bold text-slate-900">{camp.title}</h3>
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{camp.venue}</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <span className="font-mono text-slate-600 tabular-nums">
                        {camp.bookedSlots}/{camp.totalSlots} booked
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('camps')}
                        className="font-semibold text-[#C62828] hover:underline"
                      >
                        Reserve Slot
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <div>
              <h2 className="text-lg font-bold text-[#172554]">Four-Role Portal & Instant Demo Access</h2>
              <p className="mt-1 text-sm text-slate-600">
                Test every workflow locally on SQLite with 1-click demo accounts or create your own profile.
              </p>

              <div className="mt-5 divide-y divide-slate-200 border-y border-slate-200">
                <div className="py-3">
                  <div className="text-sm font-semibold text-slate-900">{t('donorRole')}</div>
                  <div className="text-xs text-slate-500">
                    Toggle availability, accept SOS alerts, and control contact visibility.
                  </div>
                </div>
                <div className="py-3">
                  <div className="text-sm font-semibold text-slate-900">{t('patientRole')}</div>
                  <div className="text-xs text-slate-500">
                    Search compatible blood banks, broadcast SOS requests, and track responses.
                  </div>
                </div>
                <div className="py-3">
                  <div className="text-sm font-semibold text-slate-900">{t('hospitalRole')}</div>
                  <div className="text-xs text-slate-500">
                    Update blood stock units, track expirations, and fulfill SOS dispatches.
                  </div>
                </div>
                <div className="py-3">
                  <div className="text-sm font-semibold text-slate-900">{t('adminRole')}</div>
                  <div className="text-xs text-slate-500">
                    Verify blood banks & donors and inspect supply-demand analytics.
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#172554] px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-900 whitespace-nowrap"
              >
                <Calendar className="h-4 w-4" />
                <span>Open 1-Click Role Login</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('sos')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-[#172554] hover:text-[#172554] whitespace-nowrap"
              >
                <span>View SOS Board</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
