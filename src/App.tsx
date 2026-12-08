import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  Droplets,
  Home,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquareHeart,
  QrCode,
  Search,
  Shield,
  User,
  X,
} from 'lucide-react';
import { AiChatbotWidget } from './components/AiChatbotDrawer';
import { SosModal } from './components/SosModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { I18nProvider, LanguageCode, useI18n } from './i18n/translations';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AuthPages } from './pages/AuthPages';
import { DonationCampsView, RareBloodNetworkView } from './pages/CampsAndRarePage';
import { EmergencySosPage } from './pages/EmergencySosPage';
import { InventoryPage } from './pages/InventoryPage';
import { AppPageRoute, LandingPage } from './pages/LandingPage';
import {
  AdminDashboard,
  BloodBankDashboard,
  DonorDashboard,
  HospitalDashboard,
  PatientDashboard,
} from './pages/RoleDashboards';
import { SearchAndMapPage } from './pages/SearchAndMapPage';
import {
  AboutPage,
  ContactPage,
  NotificationsView,
  ProfileView,
  QrVerifyPage,
} from './pages/UtilityPages';

function AppShell() {
  const { user, logout, loading } = useAuth();
  const { lang, setLang, t } = useI18n();
  const [route, setRoute] = useState<AppPageRoute>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('verify')) return 'verify-qr';
    return 'landing';
  });
  const [sosOpen, setSosOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigate = (next: AppPageRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    // Enforce role-aware dashboard routing when signed in
    if (user && (route === 'login' || route === 'register')) {
      const map: Record<string, AppPageRoute> = {
        donor: 'dashboard-donor',
        patient: 'dashboard-patient',
        hospital: 'dashboard-hospital',
        blood_bank: 'dashboard-blood-bank',
        admin: 'dashboard-admin',
      };
      setRoute(map[user.role] || 'dashboard-patient');
    }
  }, [user, route]);

  if (route === 'landing') {
    return (
      <>
        <LandingPage onNavigate={navigate} onOpenSos={() => setSosOpen(true)} />
        <SosModal
          isOpen={sosOpen}
          onClose={() => setSosOpen(false)}
          onSuccess={() => navigate('sos')}
        />
        <AiChatbotWidget />
      </>
    );
  }

  if (route === 'login' || route === 'register') {
    return (
      <>
        <AuthPages mode={route} onNavigate={navigate} />
        <AiChatbotWidget />
      </>
    );
  }

  const protectedRoutes: AppPageRoute[] = [
    'dashboard-donor',
    'dashboard-patient',
    'dashboard-hospital',
    'dashboard-blood-bank',
    'dashboard-admin',
    'notifications',
    'profile',
  ];

  const needsAuth = protectedRoutes.includes(route) && !user && !loading;

  const roleDashboardRoute: AppPageRoute =
    user?.role === 'donor'
      ? 'dashboard-donor'
      : user?.role === 'hospital'
        ? 'dashboard-hospital'
        : user?.role === 'blood_bank'
          ? 'dashboard-blood-bank'
          : user?.role === 'admin'
            ? 'dashboard-admin'
            : 'dashboard-patient';

  const navItems: Array<{ id: AppPageRoute; label: string; icon: React.ComponentType<any> }> = [
    ...(user
      ? [{ id: roleDashboardRoute, label: 'My Dashboard', icon: LayoutDashboard }]
      : []),
    { id: 'search', label: t('navFindBlood'), icon: Search },
    { id: 'map', label: 'Nearby Map', icon: Map },
    { id: 'sos', label: t('navEmergencySos'), icon: AlertTriangle },
    { id: 'inventory', label: 'Blood Inventory', icon: Droplets },
    { id: 'camps', label: t('navCamps'), icon: Calendar },
    { id: 'rare', label: 'Rare Network', icon: Activity },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'assistant', label: t('assistantTitle'), icon: MessageSquareHeart },
    { id: 'verify-qr', label: 'QR Verify', icon: QrCode },
    ...(user
      ? [
          { id: 'notifications' as AppPageRoute, label: 'Notifications', icon: Bell },
          { id: 'profile' as AppPageRoute, label: 'Profile', icon: User },
        ]
      : []),
  ];

  const renderWorkspaceContent = () => {
    if (needsAuth) {
      return <AuthPages mode="login" onNavigate={navigate} />;
    }

    switch (route) {
      case 'search':
      case 'map':
        return <SearchAndMapPage onOpenSos={() => setSosOpen(true)} />;
      case 'sos':
        return <EmergencySosPage onOpenSos={() => setSosOpen(true)} />;
      case 'inventory':
        return <InventoryPage />;
      case 'camps':
        return <DonationCampsView />;
      case 'rare':
        return <RareBloodNetworkView onOpenSos={() => setSosOpen(true)} />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'assistant':
        return (
          <div className="max-w-4xl space-y-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#172554]">
                LifeLink AI Assistant
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Ask about live blood stock, SOS workflow steps, nearby blood banks, or general donation preparation.
              </p>
            </div>
            <AiChatbotWidget embedded />
          </div>
        );
      case 'notifications':
        return <NotificationsView />;
      case 'profile':
        return <ProfileView />;
      case 'verify-qr':
        return <QrVerifyPage />;
      case 'about':
        return <AboutPage />;
      case 'contact':
        return <ContactPage />;
      case 'dashboard-donor':
        return <DonorDashboard onNavigate={navigate} />;
      case 'dashboard-patient':
        return <PatientDashboard onNavigate={navigate} onOpenSos={() => setSosOpen(true)} />;
      case 'dashboard-hospital':
        return user?.role === 'hospital' || user?.role === 'admin' ? (
          <HospitalDashboard onNavigate={navigate} onOpenSos={() => setSosOpen(true)} />
        ) : (
          <PatientDashboard onNavigate={navigate} onOpenSos={() => setSosOpen(true)} />
        );
      case 'dashboard-blood-bank':
        return user?.role === 'blood_bank' || user?.role === 'admin' ? (
          <BloodBankDashboard onNavigate={navigate} />
        ) : (
          <PatientDashboard onNavigate={navigate} onOpenSos={() => setSosOpen(true)} />
        );
      case 'dashboard-admin':
        return user?.role === 'admin' ? (
          <AdminDashboard />
        ) : (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 flex items-center gap-2">
            <Shield className="h-5 w-5" />
            <span>Administrator privileges are required to view this console.</span>
          </div>
        );
      default:
        return <SearchAndMapPage onOpenSos={() => setSosOpen(true)} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop 260px Sidebar */}
      <aside className="hidden lg:flex lg:w-[260px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="font-display text-xl font-extrabold text-[#172554]"
          >
            LifeLink
          </button>
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
            title="Home"
          >
            <Home className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#172554] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          {user ? (
            <div className="space-y-2">
              <div className="text-xs">
                <p className="font-bold text-slate-900 truncate">{user.fullName}</p>
                <p className="text-[11px] text-slate-500 capitalize">
                  {user.role.replace('_', ' ')} Account
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('landing');
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('login')}
              className="w-full rounded-lg bg-[#172554] py-2 text-xs font-semibold text-white hover:bg-slate-900"
            >
              Sign In / Register
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-64 bg-white h-full flex flex-col border-r border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5">
              <span className="font-display text-lg font-extrabold text-[#172554]">LifeLink</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold ${
                    route === item.id ? 'bg-[#172554] text-white' : 'text-slate-700'
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[260px] flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-xs text-slate-500 truncate">
              <button type="button" onClick={() => navigate('landing')} className="hover:underline">
                LifeLink
              </button>
              <span className="mx-2">/</span>
              <span className="font-semibold text-slate-900 capitalize">
                {route.replace('-', ' ')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-[11px]">
              {(['en', 'kn', 'hi'] as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`rounded-md px-2 py-1 font-semibold ${
                    lang === code ? 'bg-white text-[#172554] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSosOpen(true)}
              className="flex items-center gap-1.5 rounded-lg bg-[#C62828] px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Emergency SOS</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">
          {renderWorkspaceContent()}
        </main>
      </div>

      <SosModal
        isOpen={sosOpen}
        onClose={() => setSosOpen(false)}
        onSuccess={() => navigate('sos')}
      />
      {route !== 'assistant' && <AiChatbotWidget />}
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </I18nProvider>
  );
}
