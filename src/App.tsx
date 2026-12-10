import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  BellRing,
  Calendar,
  Settings,
  Sparkles,
  UserCircle2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AgendaTab } from './components/AgendaTab';
import { CaixaTab } from './components/CaixaTab';
import { ClientsTab } from './components/ClientsTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReportsTab } from './components/ReportsTab';
import { ServicesTab } from './components/ServicesTab';
import { SettingsModal } from './components/SettingsModal';
import { useStudioData } from './hooks/useStudioData';
import { APP_ICON_PATH, resolveAccent, type TabKey } from './types';
import {
  daysBetweenIso,
  formatCurrency,
  getBirthdayProximityDays,
  parseTimeToMinutes,
  resolveCoverPhotoSrc,
  todayIso,
} from './utils/format';

const TABS: Array<{
  key: TabKey;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'agenda', label: 'Agenda', Icon: Calendar },
  { key: 'caixa', label: 'Caixa', Icon: Wallet },
  { key: 'clientes', label: 'Clientes', Icon: Users },
  { key: 'servicos', label: 'Serviços', Icon: Sparkles },
  { key: 'relatorios', label: 'Relatórios', Icon: BarChart3 },
];

function StudioWorkspace() {
  const {
    loadingData,
    syncError,
    profile,
    professionals,
    scheduleBlocks,
    clients,
    services,
    appointments,
    cashEntries,
    saveProfile,
    saveProfessional,
    deleteProfessional,
    saveScheduleBlock,
    deleteScheduleBlock,
    saveClient,
    deleteClient,
    saveService,
    deleteService,
    saveAppointment,
    createRecurringAppointments,
    updateAppointmentStatus,
    completeAppointmentWithCash,
    settlePendingAppointment,
    markAppointmentReminded,
    deleteAppointment,
    saveCashEntry,
    createRecurringCashEntries,
    deleteCashEntry,
    exportBackupJson,
    importBackupJson,
  } = useStudioData();

  const [activeTab, setActiveTab] = useState<TabKey>('agenda');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? window.Notification.permission : 'unsupported',
  );
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const accent = useMemo(() => resolveAccent(profile.accentKey), [profile.accentKey]);
  const coverSrc = useMemo(() => resolveCoverPhotoSrc(profile.coverPhotoBase64), [profile.coverPhotoBase64]);
  const logoSrc = useMemo(() => resolveCoverPhotoSrc(profile.logoPhotoBase64), [profile.logoPhotoBase64]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('dark');
    root.style.setProperty('--accent-primary', accent.primary);
    root.style.setProperty('--accent-primary-hover', accent.hover);
    root.style.setProperty('--accent-soft', accent.soft);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', '#120F0E');
    }
  }, [accent]);

  // Optional local browser reminders for today's upcoming appointments
  useEffect(() => {
    if (notifPermission !== 'granted' || typeof window === 'undefined' || !('Notification' in window)) {
      return;
    }

    const checkReminders = () => {
      const today = todayIso();
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const lead = Math.max(15, Number(profile.reminderMinutes) || 60);

      appointments.forEach((a) => {
        if (
          a.dateIso !== today ||
          a.status === 'cancelled' ||
          a.status === 'completed' ||
          a.status === 'no_show' ||
          notifiedIdsRef.current.has(a.id)
        ) {
          return;
        }
        const diff = parseTimeToMinutes(a.timeStr) - nowMin;
        if (diff >= 0 && diff <= lead) {
          notifiedIdsRef.current.add(a.id);
          try {
            new window.Notification(`${a.timeStr} — ${a.clientName}`, {
              body: a.serviceName || 'Atendimento agendado em breve',
              icon: APP_ICON_PATH,
            });
          } catch {
            // Ignore environments blocking Notification constructor
          }
        }
      });
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 60_000);
    return () => window.clearInterval(timer);
  }, [appointments, notifPermission, profile.reminderMinutes]);

  const requestBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await window.Notification.requestPermission();
      setNotifPermission(result);
    } catch {
      setNotifPermission('denied');
    }
  };

  // Real notifications: today's upcoming appointments, birthdays, fiado & return radar
  const notifications = useMemo(() => {
    const today = todayIso();
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const cycleDays = Math.max(7, Number(profile.returnCycleDays) || 21);

    const todayAppts = appointments
      .filter(
        (a) =>
          a.dateIso === today &&
          a.status !== 'cancelled' &&
          a.status !== 'completed' &&
          a.status !== 'no_show' &&
          parseTimeToMinutes(a.timeStr) >= nowMin - 15,
      )
      .map((a) => ({
        id: `appt-${a.id}`,
        title: `${a.timeStr} — ${a.clientName}`,
        subtitle: a.serviceName || 'Atendimento agendado',
        tab: 'agenda' as TabKey,
      }));

    const bdays = clients
      .map((c) => ({ c, days: getBirthdayProximityDays(c.birthday) }))
      .filter((x): x is { c: typeof clients[number]; days: number } => x.days !== null && x.days <= 3)
      .map(({ c, days }) => ({
        id: `bday-${c.id}`,
        title: `Aniversário: ${c.name}`,
        subtitle: days === 0 ? 'Hoje!' : days === 1 ? 'Amanhã' : `Em ${days} dias`,
        tab: 'clientes' as TabKey,
      }));

    const fiadoAppts = appointments.filter((a) => a.status === 'completed' && a.paymentPending);
    const fiadoTotal = fiadoAppts.reduce(
      (sum, a) => sum + Math.max(0, Number(a.price || 0) - Number(a.depositAmount || 0)),
      0,
    );
    const fiadoAlert =
      fiadoAppts.length > 0
        ? [
            {
              id: 'fiado-summary',
              title: `${fiadoAppts.length} pagamento(s) em aberto (Fiado)`,
              subtitle: `Total a receber: ${formatCurrency(fiadoTotal)}`,
              tab: 'caixa' as TabKey,
            },
          ]
        : [];

    const dueForReturnCount = clients.filter((c) => {
      const hasFuture = appointments.some(
        (a) =>
          (a.clientId === c.id ||
            a.clientName.trim().toLowerCase() === c.name.trim().toLowerCase()) &&
          a.dateIso >= today &&
          a.status !== 'cancelled' &&
          a.status !== 'no_show',
      );
      if (hasFuture) return false;
      const pastDone = appointments
        .filter(
          (a) =>
            (a.clientId === c.id ||
              a.clientName.trim().toLowerCase() === c.name.trim().toLowerCase()) &&
            a.dateIso < today &&
            a.status === 'completed',
        )
        .sort((a, b) => b.dateIso.localeCompare(a.dateIso));
      if (pastDone.length === 0) return false;
      return daysBetweenIso(pastDone[0].dateIso, today) >= cycleDays;
    }).length;

    const returnAlert =
      dueForReturnCount > 0
        ? [
            {
              id: 'return-radar-summary',
              title: `${dueForReturnCount} cliente(s) no Radar de Retorno`,
              subtitle: `Sem agendamento há ${cycleDays}+ dias — chame para manutenção`,
              tab: 'clientes' as TabKey,
            },
          ]
        : [];

    return [...todayAppts, ...bdays, ...fiadoAlert, ...returnAlert];
  }, [appointments, clients, profile.returnCycleDays]);

  const currentTabTitle = TABS.find((t) => t.key === activeTab)?.label || 'Agenda';

  return (
    <div className="min-h-screen bg-[#120F0E] text-[#F8F5F2] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-[#5C3D2E]/60 bg-[#181412] no-print">
        <div className="p-5 border-b border-[#5C3D2E]/50 flex items-center gap-3">
          <img
            src={APP_ICON_PATH}
            alt="Agenda & Caixa Pro"
            className="w-10 h-10 rounded-xl border border-[#5C3D2E] object-cover shrink-0"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0">
            <p className="font-display text-xs font-extrabold tracking-wide text-[#F8F5F2] truncate">
              AGENDA &amp; CAIXA PRO
            </p>
            <p className="text-[11px] text-[#B5A89F] truncate">{profile.title}</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {TABS.map(({ key, label, Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition cursor-pointer min-h-[44px] border ${
                  active
                    ? 'border-[#D88C63]/50 bg-[#D88C63]/15 text-[#F3C3A3] font-semibold'
                    : 'border-transparent text-[#B5A89F] hover:bg-[#1E1916] hover:text-[#F8F5F2] font-medium'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#D88C63]' : 'text-[#8C583E]'}`} />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#5C3D2E]/50 space-y-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full flex items-center gap-3 rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3.5 py-2.5 text-xs font-medium text-[#F3C3A3] hover:border-[#D88C63] transition cursor-pointer min-h-[40px]"
          >
            <Settings className="w-4 h-4 shrink-0 text-[#D88C63]" />
            <span>Perfil &amp; Equipe</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Top Header Bar (Mobile + Desktop unified contract) */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-[#5C3D2E]/60 bg-[#181412]/90 backdrop-blur-md flex items-center justify-between gap-3 pt-safe no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={APP_ICON_PATH}
              alt="Agenda & Caixa Pro"
              className="w-8 h-8 rounded-lg border border-[#5C3D2E] object-cover shrink-0 md:hidden"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-xs sm:text-sm font-extrabold tracking-wide text-[#F8F5F2] truncate md:hidden">
              AGENDA &amp; CAIXA PRO
            </span>
            <span className="hidden md:inline-block font-display text-sm font-bold text-[#F3C3A3]">
              {currentTabTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="md:hidden">
              <PWAInstallButton compact />
            </div>

            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              className="relative p-2 rounded-xl border border-[#5C3D2E] bg-[#1E1916] text-[#F3C3A3] hover:border-[#D88C63] min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
              aria-label="Notificações e lembretes"
            >
              <Bell className="w-4 h-4 text-[#D88C63]" />
              {notifications.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D88C63] text-[#120F0E] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {notifications.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-xl border border-[#5C3D2E] bg-[#1E1916] text-[#F3C3A3] hover:border-[#D88C63] min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
              aria-label="Perfil e configurações"
            >
              <UserCircle2 className="w-4 h-4 text-[#D88C63]" />
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 md:pb-8 space-y-6">
          {/* Studio Banner (respects coverPhotoBase64 with warm charcoal scrim) */}
          <section className="relative rounded-[20px] border border-[#5C3D2E] overflow-hidden bg-[#1E1916] no-print">
            {coverSrc ? (
              <>
                <img
                  src={coverSrc}
                  alt={profile.title}
                  className="w-full h-36 sm:h-44 object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#120F0E]/95 via-[#120F0E]/55 to-[#120F0E]/20" />
              </>
            ) : (
              <div
                className="w-full h-24 sm:h-28"
                style={{
                  background:
                    'linear-gradient(135deg, #1E1916 0%, #2B1F19 55%, rgba(216,140,99,0.22) 100%)',
                }}
              />
            )}

            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex items-end justify-between gap-4">
              <div className="flex items-end gap-3.5 min-w-0">
                {logoSrc && (
                  <img
                    src={logoSrc}
                    alt={`Logo ${profile.title}`}
                    className="w-14 h-14 sm:w-16 sm:h-16 aspect-square rounded-2xl border border-[#D88C63]/50 bg-[#120F0E]/90 object-cover shrink-0 shadow-lg"
                    referrerPolicy="no-referrer"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#D88C63]">{currentTabTitle}</p>
                  <h1 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-[#F8F5F2] truncate">
                    {profile.title}
                  </h1>
                  {profile.slogan && (
                    <p className="text-xs text-[#B5A89F] truncate">{profile.slogan}</p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#120F0E]/80 backdrop-blur-md border border-[#5C3D2E] px-3 py-1.5 text-xs font-medium text-[#F3C3A3] hover:border-[#D88C63] transition cursor-pointer shrink-0"
              >
                <Settings className="w-3.5 h-3.5 text-[#D88C63]" />
                <span>Personalizar</span>
              </button>
            </div>
          </section>

          {syncError && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
              {syncError}
            </div>
          )}

          {loadingData ? (
            <div className="space-y-4">
              <div className="h-14 rounded-2xl bg-[#1E1916] border border-[#5C3D2E]/40 animate-pulse" />
              <div className="h-64 rounded-2xl bg-[#1E1916] border border-[#5C3D2E]/40 animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'agenda' && (
                <AgendaTab
                  profile={profile}
                  accent={accent}
                  professionals={professionals}
                  scheduleBlocks={scheduleBlocks}
                  clients={clients}
                  services={services}
                  appointments={appointments}
                  onSaveAppointment={saveAppointment}
                  onCreateRecurringAppointments={createRecurringAppointments}
                  onUpdateStatus={updateAppointmentStatus}
                  onCompleteWithCash={completeAppointmentWithCash}
                  onSettlePending={settlePendingAppointment}
                  onMarkReminded={markAppointmentReminded}
                  onDeleteAppointment={deleteAppointment}
                  onSaveBlock={saveScheduleBlock}
                  onDeleteBlock={deleteScheduleBlock}
                  onQuickCreateClient={saveClient}
                />
              )}
              {activeTab === 'caixa' && (
                <CaixaTab
                  profile={profile}
                  accent={accent}
                  cashEntries={cashEntries}
                  appointments={appointments}
                  professionals={professionals}
                  onSaveCashEntry={saveCashEntry}
                  onCreateRecurring={createRecurringCashEntries}
                  onDeleteCashEntry={deleteCashEntry}
                  onSettlePending={settlePendingAppointment}
                />
              )}
              {activeTab === 'clientes' && (
                <ClientsTab
                  profile={profile}
                  accent={accent}
                  clients={clients}
                  appointments={appointments}
                  onSaveClient={saveClient}
                  onDeleteClient={deleteClient}
                />
              )}
              {activeTab === 'servicos' && (
                <ServicesTab
                  accent={accent}
                  services={services}
                  onSaveService={saveService}
                  onDeleteService={deleteService}
                />
              )}
              {activeTab === 'relatorios' && (
                <ReportsTab
                  profile={profile}
                  accent={accent}
                  appointments={appointments}
                  cashEntries={cashEntries}
                  clients={clients}
                  services={services}
                  professionals={professionals}
                  onExportBackupJson={exportBackupJson}
                  onImportBackupJson={importBackupJson}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Fixed Bottom Navigation Bar (5 Tabs: Agenda, Caixa, Clientes, Serviços, Relatórios) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#181412]/95 backdrop-blur-md border-t border-[#5C3D2E]/70 pb-safe no-print">
        <div className="grid grid-cols-5 h-16 items-center">
          {TABS.map(({ key, label, Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`flex flex-col items-center justify-center h-full gap-1 cursor-pointer transition ${
                  active ? 'text-[#F3C3A3] font-bold' : 'text-[#8C583E] font-medium'
                }`}
              >
                <Icon
                  className={`w-5 h-5 transition ${
                    active
                      ? 'text-[#D88C63] drop-shadow-[0_0_8px_rgba(243,195,163,0.45)]'
                      : 'text-[#8C583E]'
                  }`}
                />
                <span className="text-[10px] sm:text-[11px] tracking-tight whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Notifications / Reminders Modal */}
      {notificationsOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 no-print">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl copper-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F8F5F2]">
                Lembretes e Alertas
              </h3>
              <button
                type="button"
                onClick={() => setNotificationsOpen(false)}
                className="p-2 rounded-lg text-[#B5A89F] hover:bg-[#261F1B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {notifPermission !== 'unsupported' && (
              <div className="rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#B5A89F]">
                  <BellRing className="w-4 h-4 text-[#D88C63] shrink-0" />
                  <span>
                    {notifPermission === 'granted'
                      ? 'Alertas locais no navegador ativados'
                      : notifPermission === 'denied'
                        ? 'Alertas bloqueados nas permissões do navegador'
                        : 'Receba alertas antes dos atendimentos'}
                  </span>
                </div>
                {notifPermission === 'default' && (
                  <button
                    type="button"
                    onClick={() => void requestBrowserNotifications()}
                    className="copper-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    Ativar
                  </button>
                )}
              </div>
            )}

            {notifications.length === 0 ? (
              <p className="text-xs text-[#B5A89F] py-6 text-center">
                Sem atendimentos próximos, retornos pendentes ou aniversários nos próximos dias.
              </p>
            ) : (
              <div className="divide-y divide-[#5C3D2E]/40 max-h-80 overflow-y-auto">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(n.tab);
                      setNotificationsOpen(false);
                    }}
                    className="w-full text-left py-3 hover:bg-[#261F1B]/60 px-2 rounded-lg transition cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#F8F5F2]">{n.title}</p>
                    <p className="text-[11px] text-[#B5A89F]">{n.subtitle}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={profile}
        accent={accent}
        professionals={professionals}
        onSaveProfile={saveProfile}
        onSaveProfessional={saveProfessional}
        onDeleteProfessional={deleteProfessional}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioWorkspace />
    </ErrorBoundary>
  );
}
