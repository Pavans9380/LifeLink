import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Droplets,
  MapPin,
  Phone,
  QrCode,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { LanguageCode, useI18n } from '../i18n/translations';
import { useAuth } from '../context/AuthContext';

export type AppPageRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'search'
  | 'map'
  | 'sos'
  | 'inventory'
  | 'camps'
  | 'rare'
  | 'analytics'
  | 'assistant'
  | 'notifications'
  | 'profile'
  | 'about'
  | 'contact'
  | 'verify-qr'
  | 'dashboard-donor'
  | 'dashboard-patient'
  | 'dashboard-hospital'
  | 'dashboard-blood-bank'
  | 'dashboard-admin';

interface LandingPageProps {
  onNavigate: (route: AppPageRoute) => void;
  onOpenSos: () => void;
}

const FAQS = [
  {
    q: 'How does LifeLink verify blood donor medical eligibility?',
    a: 'LifeLink tracks self-reported donation dates and sends interval reminders, but never declares a donor medically eligible automatically. Final hemoglobin, vitals, and infectious disease screening are always performed by qualified blood bank medical personnel.',
  },
  {
    q: 'Is my residential address or phone number exposed publicly?',
    a: 'No. Public donor search and map views only display approximate city/zone circles and anonymized donor handles. Contact coordination happens exclusively through verified SOS and blood bank escalation workflows.',
  },
  {
    q: 'Why does component type matter when searching for blood?',
    a: 'Red Blood Cells, Whole Blood, Plasma (FFP), Platelets, and Cryoprecipitate follow distinct clinical ABO compatibility rules. For instance, AB is the universal plasma donor while O- is the universal red cell donor.',
  },
  {
    q: 'What happens immediately after submitting an Emergency SOS?',
    a: 'The system validates against duplicate requests, issues a unique SOS tracking ID, notifies compatible available donors within range, alerts the nearest participating blood banks, and tracks responses across seven live stages.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, onOpenSos }) => {
  const { t, lang, setLang } = useI18n();
  const { user } = useAuth();
  const [summary, setSummary] = useState<any>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [qrInput, setQrInput] = useState('');

  useEffect(() => {
    fetch('/api/public/summary')
      .then((r) => r.json())
      .then((data) => setSummary(data))
      .catch(() => {});
  }, []);

  const stats = summary?.stats || {
    verifiedDonors: 0,
    registeredBloodBanks: 0,
    totalUnitsAvailable: 0,
    activeEmergencyRequests: 0,
  };

  const roleRoute: AppPageRoute =
    user?.role === 'donor'
      ? 'dashboard-donor'
      : user?.role === 'hospital'
        ? 'dashboard-hospital'
        : user?.role === 'blood_bank'
          ? 'dashboard-blood-bank'
          : user?.role === 'admin'
            ? 'dashboard-admin'
            : 'dashboard-patient';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-xl font-extrabold tracking-tight text-[#172554] whitespace-nowrap shrink-0"
          >
            {t('brand')}
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => onNavigate('search')}
              className="hover:text-[#172554] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {t('navFindBlood')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sos')}
              className="hover:text-[#C62828] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {t('navEmergencySos')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="hover:text-[#172554] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {t('navBloodBanks')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('camps')}
              className="hover:text-[#172554] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {t('navCamps')}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(user ? roleRoute : 'login')}
              className="rounded-lg bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              {user ? t('navDashboard') : t('navSignIn')}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-6 pt-10 pb-12">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>Clinical Blood Coordination Network</span>
            <span aria-hidden="true">·</span>
            <span>Demonstration Dataset Active</span>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['en', 'kn', 'hi'] as LanguageCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  lang === code
                    ? 'bg-white text-[#172554] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {code === 'en' ? 'English' : code === 'kn' ? 'ಕನ್ನಡ' : 'हिन्दी'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <h1
              className="font-display font-extrabold tracking-tight text-[#172554]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', lineHeight: 1.08, textWrap: 'balance' }}
            >
              {t('heroTitle')}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              {t('heroSubtitle')}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenSos}
                className="flex items-center gap-2 rounded-lg bg-[#C62828] px-5 py-3 text-sm font-semibold text-white hover:bg-red-800 transition-colors whitespace-nowrap shrink-0"
              >
                <AlertTriangle className="h-4 w-4" />
                <span>{t('ctaEmergencySos')}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('search')}
                className="flex items-center gap-2 rounded-lg bg-[#172554] px-5 py-3 text-sm font-semibold text-white hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                <Search className="h-4 w-4" />
                <span>{t('ctaFindBlood')}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t('ctaBecomeDonor')}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-6 text-xs text-slate-500 max-w-lg">{t('clinicalNotice')}</p>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[280px] overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
              <img
                src="/src/assets/images/hero_lifelink_care_1796702636784.jpg"
                alt="LifeLink clinical blood coordination and emergency dispatch center"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-white">
                <p className="text-xs font-medium text-slate-200">
                  Real-time Blood Bank &amp; Hospital Coordination
                </p>
                <p className="mt-1 text-sm font-semibold">
                  Component-verified stock · Privacy-first donor matching · 24/7 SOS escalation
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Live Statistics Strip */}
        <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: t('statDonors'), value: stats.verifiedDonors, icon: ShieldCheck },
            { label: t('statBanks'), value: stats.registeredBloodBanks, icon: Building2 },
            { label: t('statUnits'), value: stats.totalUnitsAvailable, icon: Droplets },
            { label: t('statRequests'), value: stats.activeEmergencyRequests, icon: Activity },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 bg-white px-5 py-4 flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#172554] tabular-nums">
                  {stat.value}
                </p>
              </div>
              <stat.icon className="h-5 w-5 text-slate-400" />
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#172554] sm:text-3xl">
                {t('howItWorksTitle')}
              </h2>
              <p className="mt-2 text-sm text-slate-600 max-w-2xl">
                Built around clinical component compatibility, rapid hospital escalation, and verified blood bank fulfillment.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('rare')}
              className="text-sm font-semibold text-[#C62828] hover:underline whitespace-nowrap"
            >
              Explore Rare Blood Network &rarr;
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                num: '01. Component-Verified Search',
                desc: 'Filter by blood group, specific component (Whole Blood, PRBC, Plasma, Platelets, Cryoprecipitate), city, and distance radius with automated clinical compatibility.',
              },
              {
                num: '02. Multi-Channel Emergency SOS',
                desc: 'Dispatch critical requests with hospital verification, notify eligible nearby donors without exposing private home addresses, and track 7 live fulfillment stages.',
              },
              {
                num: '03. Verified Blood Bank Fulfillment',
                desc: 'Hospitals and blood banks coordinate live stock batches, monitor expiry thresholds, transfer units between facilities, and issue QR-verifiable donor certificates.',
              },
            ].map((step) => (
              <div key={step.num} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6">
                <h3 className="font-display text-lg font-bold text-[#172554]">{step.num}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Blood Group Availability */}
      <section className="mx-auto max-w-7xl px-6 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#172554] sm:text-3xl">
              {t('availabilityTitle')}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Aggregated live units across verified blood banks (non-expired inventory)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="text-sm font-semibold text-[#172554] hover:underline whitespace-nowrap"
          >
            View Detailed Component Inventory &rarr;
          </button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
          {(summary?.unitsByGroup || []).map((g: any) => (
            <button
              key={g.bloodGroup}
              type="button"
              onClick={() => onNavigate('search')}
              className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-[#172554] transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-xl font-extrabold text-[#C62828]">
                  {g.bloodGroup}
                </span>
                <span
                  className={`text-[11px] font-semibold ${
                    g.status === 'Available'
                      ? 'text-emerald-700'
                      : g.status === 'Low'
                        ? 'text-amber-700'
                        : 'text-red-700'
                  }`}
                >
                  {g.status}
                </span>
              </div>
              <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {g.totalUnits}
              </p>
              <p className="text-xs text-slate-500">units · {g.batches} batches</p>
            </button>
          ))}
        </div>
      </section>

      {/* Nearby Blood Banks & Featured Donation Camps */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-6 grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#172554]">
                {t('banksTitle')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="text-xs font-semibold text-[#C62828] hover:underline"
              >
                Open Interactive Map &rarr;
              </button>
            </div>
            <div className="mt-5 space-y-3">
              {(summary?.featuredBanks || []).map((b: any) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{b.city}, {b.state}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 font-semibold">Verified Facility</span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-bold text-slate-900">
                      {b.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">{b.address}</p>
                  </div>
                  <div className="text-xs text-slate-600 sm:text-right shrink-0">
                    <p className="font-mono font-semibold text-slate-800">{b.phone}</p>
                    <p className="mt-0.5 text-slate-500">{b.operatingHours}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#172554]">
                {t('campsTitle')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('camps')}
                className="text-xs font-semibold text-[#172554] hover:underline"
              >
                All Camps &rarr;
              </button>
            </div>
            <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC]">
              <img
                src="/src/assets/images/camp_community_drive_1796702637185.jpg"
                alt="Community voluntary blood donation camp"
                referrerPolicy="no-referrer"
                className="h-44 w-full object-cover"
              />
              <div className="p-5 space-y-4">
                {(summary?.featuredCamps || []).map((camp: any) => (
                  <div
                    key={camp.id}
                    className="border-b border-slate-200 pb-3 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>{new Date(camp.startTime).toLocaleDateString()}</span>
                      <span aria-hidden="true">·</span>
                      <span>{camp.city}</span>
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-slate-900">{camp.title}</h3>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600">
                      <span className="font-mono">
                        {camp.totalSlots - camp.bookedSlots} / {camp.totalSlots} slots open
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('camps')}
                        className="font-semibold text-[#C62828] hover:underline"
                      >
                        Book Slot
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials & QR Donor Check */}
      <section className="mx-auto max-w-7xl px-6 py-14 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-xl font-bold text-[#172554]">
            {t('testimonialsTitle')}
          </h2>
          <div className="mt-5 flex flex-col sm:flex-row gap-5 items-start">
            <img
              src="/src/assets/images/donor_avatar_portrait_1796702637937.jpg"
              alt="Priya S., verified voluntary blood donor"
              referrerPolicy="no-referrer"
              className="h-20 w-20 rounded-xl object-cover shrink-0 border border-slate-200"
            />
            <div>
              <p className="text-sm leading-relaxed text-slate-700">
                "Previously, hospital emergency coordinators spent hours calling separate blood banks during trauma admissions. With LifeLink's component search and verified SOS escalation, our team identified compatible O- units and verified responders in under 15 minutes."
              </p>
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-900">Dr. Kavitha Hegde</span>
                <span aria-hidden="true">·</span>
                <span>Transfusion Coordinator, Bengaluru</span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2.5">
            <QrCode className="h-5 w-5 text-[#172554]" />
            <h2 className="font-display text-xl font-bold text-[#172554]">
              Verify Donor QR Identity
            </h2>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Authorized blood banks and hospitals can inspect a donor's verification status without exposing private contact details.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (qrInput.trim()) {
                window.history.replaceState({}, '', `/?verify=${encodeURIComponent(qrInput.trim())}`);
                onNavigate('verify-qr');
              }
            }}
            className="mt-4 flex gap-2"
          >
            <input
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="Enter QR token (e.g. LLQR-1-...)"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-[#172554] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-900 whitespace-nowrap"
            >
              Verify
            </button>
          </form>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-4xl px-6">
          <h2 className="font-display text-2xl font-bold text-[#172554] text-center">
            {t('faqTitle')}
          </h2>
          <div className="mt-6 space-y-3">
            {FAQS.map((item, i) => (
              <div key={item.q} className="rounded-xl border border-slate-200 bg-[#F8FAFC]">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-slate-900"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 transition-transform ${
                      openFaq === i ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === i && (
                  <div className="border-t border-slate-200 px-5 py-3 text-sm leading-relaxed text-slate-600">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-[#172554] text-slate-200 py-10">
        <div className="mx-auto max-w-7xl px-6 grid grid-cols-1 gap-8 md:grid-cols-4 text-xs">
          <div>
            <p className="font-display text-lg font-extrabold text-white">LifeLink</p>
            <p className="mt-2 leading-relaxed text-slate-300">
              Smart Blood Donor &amp; Emergency Blood Availability Portal. Designed with Indian blood banking and data privacy alignment in mind.
            </p>
          </div>
          <div>
            <p className="font-semibold text-white mb-2">Platform</p>
            <ul className="space-y-1.5">
              <li>
                <button type="button" onClick={() => onNavigate('search')} className="hover:underline">
                  Blood Availability Search
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('sos')} className="hover:underline">
                  Emergency SOS Dispatch
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('rare')} className="hover:underline">
                  Rare Blood Group Network
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('analytics')} className="hover:underline">
                  Demand Analytics
                </button>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-white mb-2">Organization</p>
            <ul className="space-y-1.5">
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:underline">
                  About Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('contact')} className="hover:underline">
                  Contact &amp; Escalation Desk
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('camps')} className="hover:underline">
                  Donation Camps
                </button>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-white mb-2">Emergency Coordination Desk</p>
            <p className="flex items-center gap-1.5 text-slate-300">
              <Phone className="h-3.5 w-3.5" />
              <span className="font-mono">+91-80-4100-9911</span>
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 text-slate-300">
              <MapPin className="h-3.5 w-3.5" />
              <span>Bengaluru, Karnataka, India</span>
            </p>
            <p className="mt-3 text-[11px] text-slate-400">
              Requires formal medical and regulatory review prior to clinical production deployment.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};
