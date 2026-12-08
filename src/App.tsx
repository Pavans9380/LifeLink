import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  CalendarHeart,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { OfflineHelperDrawer } from './components/OfflineHelperDrawer';
import { SosModal } from './components/SosModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { I18nProvider, useI18n } from './i18n/translations';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AuthPages } from './pages/AuthPages';
import { CampsAndRarePage } from './pages/CampsAndRarePage';
import { EmergencySosPage } from './pages/EmergencySosPage';
import { InventoryPage } from './pages/InventoryPage';
import { LandingPage, type AppRoute } from './pages/LandingPage';
import { RoleDashboards } from './pages/RoleDashboards';
import { SearchPage } from './pages/SearchPage';
import type { Language } from './types';

function AppShell() {
  const {
    user,
    logout,
    resetDemoData,
    notifications,
    unreadCount,
    markAllNotificationsRead,
    markNotificationRead,
  } = useAuth();
  const { lang, setLang, t } = useI18n();

  const [route, setRoute] = useState<AppRoute>('landing');
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [helperOpen, setHelperOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [resetNotice, setResetNotice] = useState('');

  const handleResetDemo = async () => {
    await resetDemoData();
    setResetNotice('SQLite demo data restored.');
    setTimeout(() => setResetNotice(''), 3000);
  };

  const renderPage = () => {
    switch (route) {
      case 'landing':
        return (
          <LandingPage
            onNavigate={setRoute}
            onOpenSosModal={() => setSosModalOpen(true)}
            onOpenHelper={() => setHelperOpen(true)}
          />
        );
      case 'auth':
        return <AuthPages onSuccess={() => setRoute('dashboard')} />;
      case 'dashboard':
        return (
          <RoleDashboards
            onNavigate={setRoute}
            onOpenSosModal={() => setSosModalOpen(true)}
            onOpenHelper={() => setHelperOpen(true)}
          />
        );
      case 'search':
        return <SearchPage onOpenSosModal={() => setSosModalOpen(true)} />;
      case 'sos':
        return (
          <EmergencySosPage
            onOpenSosModal={() => setSosModalOpen(true)}
            onGoAuth={() => setRoute('auth')}
          />
        );
      case 'inventory':
        return <InventoryPage onGoAuth={() => setRoute('auth')} />;
      case 'camps':
        return (
          <CampsAndRarePage
            onOpenSosModal={() => setSosModalOpen(true)}
            onGoAuth={() => setRoute('auth')}
          />
        );
      case 'analytics':
        return <AnalyticsPage />;
      default:
        return null;
    }
  };

  const navItems: Array<{
    id: AppRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: t('navPortal'), icon: LayoutDashboard },
    { id: 'search', label: t('navSearch'), icon: Search },
    { id: 'sos', label: t('navSos'), icon: AlertTriangle },
    { id: 'inventory', label: 'Blood Inventory', icon: Building2 },
    { id: 'camps', label: t('navCamps'), icon: CalendarHeart },
    { id: 'analytics', label: t('navAnalytics'), icon: BarChart3 },
  ];

  // Unauthenticated / Public Landing View uses strict 3-zone Top Bar + clean utility strip below header
  if (!user && route === 'landing') {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
        {/* Strict 3-Zone Top Bar */}
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setRoute('landing')}
              className="font-display text-xl font-extrabold tracking-tight text-[#172554] whitespace-nowrap shrink-0"
            >
              {t('brand')}
            </button>

            <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
              <button
                type="button"
                onClick={() => setRoute('search')}
                className="hover:text-[#172554] hover:underline whitespace-nowrap shrink-0"
              >
                {t('navSearch')}
              </button>
              <button
                type="button"
                onClick={() => setRoute('sos')}
                className="hover:text-[#172554] hover:underline whitespace-nowrap shrink-0"
              >
                {t('navSos')}
              </button>
              <button
                type="button"
                onClick={() => setRoute('camps')}
                className="hover:text-[#172554] hover:underline whitespace-nowrap shrink-0"
              >
                {t('navCamps')}
              </button>
              <button
                type="button"
                onClick={() => setRoute('analytics')}
                className="hover:text-[#172554] hover:underline whitespace-nowrap shrink-0"
              >
                {t('navAnalytics')}
              </button>
              <button
                type="button"
                onClick={() => setRoute('auth')}
                className="hover:text-[#172554] hover:underline whitespace-nowrap shrink-0"
              >
                {t('signIn')}
              </button>
            </nav>

            <div className="shrink-0">
              <button
                type="button"
                onClick={() => setSosModalOpen(true)}
                className="rounded-lg bg-[#C62828] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-800 whitespace-nowrap shrink-0"
              >
                {t('triggerSos')}
              </button>
            </div>
          </div>
        </header>

        {/* Utility Toolbar below fold / below header */}
        <div className="border-b border-slate-200 bg-slate-50">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 text-slate-600">
              <span>Language:</span>
              <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
                {(
                  [
                    { code: 'en', label: 'English' },
                    { code: 'kn', label: 'ಕನ್ನಡ' },
                    { code: 'hi', label: 'हिन्दी' },
                  ] as Array<{ code: Language; label: string }>
                ).map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLang(item.code)}
                    className={`rounded px-2 py-0.5 font-medium whitespace-nowrap ${
                      lang === item.code ? 'bg-[#172554] text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {resetNotice && <span className="font-semibold text-[#16A34A]">{resetNotice}</span>}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setRoute('inventory')}
                className="font-medium text-slate-600 hover:text-[#172554] whitespace-nowrap"
              >
                Blood Inventory
              </button>
              <button
                type="button"
                onClick={() => setHelperOpen(true)}
                className="font-medium text-[#172554] hover:underline whitespace-nowrap"
              >
                {t('offlineHelper')}
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-[#C62828] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('resetDemo')}</span>
              </button>
            </div>
          </div>
        </div>

        <main>{renderPage()}</main>

        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:px-6 lg:px-8">
            <span>LifeLink · Local SQLite Blood Donor & Emergency Coordination Portal</span>
            <span>English · ಕನ್ನಡ · हिन्दी · Privacy-First Donor Masking</span>
          </div>
        </footer>

        <SosModal
          open={sosModalOpen}
          onClose={() => setSosModalOpen(false)}
          onCreated={() => setRoute('sos')}
        />
        <OfflineHelperDrawer open={helperOpen} onClose={() => setHelperOpen(false)} />
      </div>
    );
  }

  // Workspace Shell (Authenticated or navigating internal app views)
  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* 260px Desktop Sidebar */}
      <aside className="hidden w-[260px] shrink-0 flex-col justify-between border-r border-slate-200 bg-white lg:flex">
        <div>
          <div className="border-b border-slate-200 px-6 py-4">
            <button
              type="button"
              onClick={() => setRoute('landing')}
              className="font-display text-xl font-extrabold tracking-tight text-[#172554]"
            >
              {t('brand')}
            </button>
            <div className="mt-1 text-xs text-slate-500">
              {user ? `${user.fullName} · ${user.role}` : 'Guest Explorer'}
            </div>
          </div>

          <nav className="space-y-1 p-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRoute(item.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                    active ? 'bg-[#172554] text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 p-3 space-y-1">
            <button
              type="button"
              onClick={() => setHelperOpen(true)}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#172554] hover:bg-slate-100"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>{t('offlineHelper')}</span>
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-[#C62828]"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>{t('resetDemo')}</span>
            </button>
          </div>
        </div>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Language</span>
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
              {(
                [
                  { code: 'en', label: 'EN' },
                  { code: 'kn', label: 'KN' },
                  { code: 'hi', label: 'HI' },
                ] as Array<{ code: Language; label: string }>
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setLang(item.code)}
                  className={`rounded px-2 py-0.5 font-semibold ${
                    lang === item.code ? 'bg-[#172554] text-white' : 'text-slate-600'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => {
                logout();
                setRoute('landing');
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t('signOut')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setRoute('auth')}
              className="w-full rounded-lg bg-[#172554] px-3 py-2 text-xs font-semibold text-white hover:bg-slate-900"
            >
              {t('signIn')} / Demo Roles
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setRoute('landing')}
                className="font-display text-lg font-extrabold text-[#172554] lg:hidden"
              >
                {t('brand')}
              </button>
              <span className="hidden text-xs font-medium text-slate-500 sm:inline">
                LifeLink / {navItems.find((n) => n.id === route)?.label ?? 'Portal'}
              </span>
              {resetNotice && <span className="text-xs font-semibold text-[#16A34A]">{resetNotice}</span>}
            </div>

            <div className="flex items-center gap-2.5">
              {/* Notification Bell */}
              {user && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((o) => !o)}
                    aria-label="Open notifications"
                    className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C62828] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-lg">
                      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                        <span className="text-xs font-bold text-[#172554]">Notifications ({unreadCount} unread)</span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllNotificationsRead}
                            className="text-xs font-semibold text-[#C62828] hover:underline"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <div className="p-4 text-xs text-slate-500">No alerts yet.</div>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => markNotificationRead(n.id)}
                              className={`block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                                n.isRead ? 'opacity-65' : 'bg-slate-50/60'
                              }`}
                            >
                              <div className="text-xs font-bold text-slate-900">{n.title}</div>
                              <div className="mt-0.5 text-xs text-slate-600">{n.message}</div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!user && route !== 'auth' && (
                <button
                  type="button"
                  onClick={() => setRoute('auth')}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  {t('signIn')}
                </button>
              )}

              <button
                type="button"
                onClick={() => setSosModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
              >
                <Activity className="h-3.5 w-3.5" />
                <span>{t('triggerSos')}</span>
              </button>
            </div>
          </div>

          {/* Mobile Compact Nav */}
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1 lg:hidden">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                  route === item.id ? 'bg-[#172554] text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={handleResetDemo}
              className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 whitespace-nowrap"
            >
              Reset Demo
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{renderPage()}</main>
      </div>

      <SosModal
        open={sosModalOpen}
        onClose={() => setSosModalOpen(false)}
        onCreated={() => setRoute('sos')}
      />
      <OfflineHelperDrawer open={helperOpen} onClose={() => setHelperOpen(false)} />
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
