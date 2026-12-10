import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_PROFILE,
  normalizeCashType,
  normalizeStatus,
  type Appointment,
  type AppointmentStatus,
  type CashEntry,
  type Client,
  type Professional,
  type ScheduleBlock,
  type ServiceItem,
  type StudioProfile,
} from '../types';
import { addDaysIso, formatBirthdayInput, formatBrazilPhone, todayIso } from '../utils/format';

const LOCAL_STORE_KEY = 'agenda_caixa_pro_local_v1';
const LEGACY_CACHE_PREFIX = 'agenda_caixa_pro_backup_v1_';

export interface StudioBackupPayload {
  version: number;
  exportedAt: string;
  profile: StudioProfile;
  professionals: Professional[];
  scheduleBlocks: ScheduleBlock[];
  clients: Client[];
  services: ServiceItem[];
  appointments: Appointment[];
  cashEntries: CashEntry[];
}

interface LocalStudioState {
  profile: StudioProfile;
  professionals: Professional[];
  scheduleBlocks: ScheduleBlock[];
  clients: Client[];
  services: ServiceItem[];
  appointments: Appointment[];
  cashEntries: CashEntry[];
}

function createLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `loc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function normalizeProfile(raw?: Partial<StudioProfile>): StudioProfile {
  return {
    title: String(raw?.title || DEFAULT_PROFILE.title),
    slogan: String(raw?.slogan ?? DEFAULT_PROFILE.slogan),
    themeKey: String(raw?.themeKey || DEFAULT_PROFILE.themeKey),
    accentKey: String(raw?.accentKey || DEFAULT_PROFILE.accentKey),
    logoEmoji: String(raw?.logoEmoji || DEFAULT_PROFILE.logoEmoji),
    logoPhotoBase64: String(raw?.logoPhotoBase64 || ''),
    coverPhotoBase64: String(raw?.coverPhotoBase64 || ''),
    reminderMinutes: Number(raw?.reminderMinutes ?? DEFAULT_PROFILE.reminderMinutes),
    workStartTime: String(raw?.workStartTime || DEFAULT_PROFILE.workStartTime),
    workEndTime: String(raw?.workEndTime || DEFAULT_PROFILE.workEndTime),
    breakStartTime: String(raw?.breakStartTime ?? DEFAULT_PROFILE.breakStartTime),
    breakEndTime: String(raw?.breakEndTime ?? DEFAULT_PROFILE.breakEndTime),
    slotIntervalMinutes: Number(raw?.slotIntervalMinutes || DEFAULT_PROFILE.slotIntervalMinutes),
    closedWeekdays: Array.isArray(raw?.closedWeekdays)
      ? raw.closedWeekdays
      : DEFAULT_PROFILE.closedWeekdays,
    address: String(raw?.address || ''),
    pixKey: String(raw?.pixKey || ''),
    cancellationPolicy: String(raw?.cancellationPolicy || ''),
    monthlyGoal: Number(raw?.monthlyGoal ?? 0),
    returnCycleDays: Number(raw?.returnCycleDays ?? DEFAULT_PROFILE.returnCycleDays),
  };
}

function normalizeState(raw?: Partial<StudioBackupPayload>): LocalStudioState {
  const professionals: Professional[] = Array.isArray(raw?.professionals)
    ? raw.professionals
        .map((p) => ({
          id: String(p.id || createLocalId()),
          name: String(p.name || ''),
          specialty: String(p.specialty || ''),
          commissionPercent: Number(p.commissionPercent ?? 0),
          colorKey: String(p.colorKey || 'copper'),
          active: p.active !== false,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    : [];

  const scheduleBlocks: ScheduleBlock[] = Array.isArray(raw?.scheduleBlocks)
    ? raw.scheduleBlocks
        .map((b) => ({
          id: String(b.id || createLocalId()),
          dateIso: String(b.dateIso || ''),
          allDay: Boolean(b.allDay),
          startTime: String(b.startTime || '08:00'),
          endTime: String(b.endTime || '18:00'),
          reason: String(b.reason || ''),
        }))
        .sort((a, b) => `${a.dateIso}${a.startTime}`.localeCompare(`${b.dateIso}${b.startTime}`))
    : [];

  const clients: Client[] = Array.isArray(raw?.clients)
    ? raw.clients
        .map((c) => ({
          id: String(c.id || createLocalId()),
          name: String(c.name || ''),
          whatsapp: formatBrazilPhone(String(c.whatsapp || '')),
          birthday: formatBirthdayInput(String(c.birthday || '')),
          notes: String(c.notes || ''),
          vip: Boolean(c.vip),
          nailShape: String(c.nailShape || ''),
          favoriteColors: String(c.favoriteColors || ''),
          allergies: String(c.allergies || ''),
          packageCredits: Number(c.packageCredits ?? 0),
          packageLabel: String(c.packageLabel || ''),
          loyaltyCount: Number(c.loyaltyCount ?? 0),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    : [];

  const services: ServiceItem[] = Array.isArray(raw?.services)
    ? raw.services
        .map((s) => ({
          id: String(s.id || createLocalId()),
          name: String(s.name || ''),
          price: Number(s.price ?? 0),
          durationMinutes: Number(s.durationMinutes ?? 30),
          category: String(s.category || 'Geral'),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    : [];

  const appointments: Appointment[] = Array.isArray(raw?.appointments)
    ? raw.appointments
        .map((a) => {
          const serviceIds = Array.isArray(a.serviceIds)
            ? a.serviceIds.map(String)
            : a.serviceId
              ? [String(a.serviceId)]
              : [];
          return {
            id: String(a.id || createLocalId()),
            dateIso: String(a.dateIso || ''),
            timeStr: String(a.timeStr || '09:00'),
            durationMinutes: Number(a.durationMinutes ?? 30),
            clientId: String(a.clientId || ''),
            clientName: String(a.clientName || ''),
            clientWhatsapp: formatBrazilPhone(String(a.clientWhatsapp || '')),
            serviceId: String(a.serviceId || serviceIds[0] || ''),
            serviceIds,
            serviceName: String(a.serviceName || ''),
            professionalId: String(a.professionalId || ''),
            professionalName: String(a.professionalName || ''),
            price: Number(a.price ?? 0),
            status: normalizeStatus(a.status),
            rawStatus: a.rawStatus ? String(a.rawStatus) : undefined,
            paymentMethod: String(a.paymentMethod || ''),
            reminded: Boolean(a.reminded),
            notes: String(a.notes || ''),
            depositAmount: Number(a.depositAmount ?? 0),
            paymentPending: Boolean(a.paymentPending),
            usedPackageCredit: Boolean(a.usedPackageCredit),
          };
        })
        .sort((a, b) => `${a.dateIso}${a.timeStr}`.localeCompare(`${b.dateIso}${b.timeStr}`))
    : [];

  const cashEntries: CashEntry[] = Array.isArray(raw?.cashEntries)
    ? raw.cashEntries
        .map((c) => ({
          id: String(c.id || createLocalId()),
          type: normalizeCashType(c.type),
          description: String(c.description || ''),
          amount: Number(c.amount ?? 0),
          dateIso: String(c.dateIso || ''),
          paymentMethod: String(c.paymentMethod || ''),
          category: String(c.category || ''),
          appointmentId: String(c.appointmentId || ''),
          professionalId: String(c.professionalId || ''),
          professionalName: String(c.professionalName || ''),
          commissionAmount: Number(c.commissionAmount ?? 0),
        }))
        .sort((a, b) => b.dateIso.localeCompare(a.dateIso))
    : [];

  return {
    profile: normalizeProfile(raw?.profile),
    professionals,
    scheduleBlocks,
    clients,
    services,
    appointments,
    cashEntries,
  };
}

function loadInitialStudioState(): LocalStudioState {
  if (typeof window === 'undefined') {
    return normalizeState();
  }

  try {
    const raw = window.localStorage.getItem(LOCAL_STORE_KEY);
    if (raw) {
      return normalizeState(JSON.parse(raw) as Partial<StudioBackupPayload>);
    }

    // One-time migration from previous cached snapshot if present on this device
    let bestSnapshot: Partial<StudioBackupPayload> | null = null;
    let bestTime = '';
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(LEGACY_CACHE_PREFIX)) {
        const val = window.localStorage.getItem(k);
        if (!val) continue;
        const parsed = JSON.parse(val) as Partial<StudioBackupPayload>;
        if (!bestSnapshot || String(parsed.exportedAt || '') > bestTime) {
          bestSnapshot = parsed;
          bestTime = String(parsed.exportedAt || '');
        }
      }
    }
    if (bestSnapshot) {
      const migrated = normalizeState(bestSnapshot);
      persistStudioState(migrated);
      return migrated;
    }
  } catch {
    // Fallback cleanly to empty default state
  }

  return normalizeState();
}

function persistStudioState(state: LocalStudioState): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const payload: StudioBackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      ...state,
    };
    window.localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function useStudioData() {
  const [store, setStore] = useState<LocalStudioState>(() => loadInitialStudioState());
  const [syncError, setSyncError] = useState<string | null>(null);

  const commitStore = useCallback((updater: (prev: LocalStudioState) => LocalStudioState) => {
    setStore((prev) => {
      const next = updater(prev);
      const ok = persistStudioState(next);
      setSyncError(
        ok
          ? null
          : 'Espaço de armazenamento do navegador cheio. Exporte um backup em Relatórios e reduza o tamanho das imagens.',
      );
      return next;
    });
  }, []);

  // Keep multiple open tabs in the same browser synced
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_STORE_KEY && e.newValue) {
        try {
          setStore(normalizeState(JSON.parse(e.newValue) as Partial<StudioBackupPayload>));
        } catch {
          // Ignore malformed external writes
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const saveProfile = useCallback(
    async (next: StudioProfile) => {
      commitStore((prev) => ({
        ...prev,
        profile: normalizeProfile({
          ...next,
          title: next.title.trim() || 'Agenda & Caixa Pro',
          slogan: next.slogan.trim(),
          logoEmoji: next.logoEmoji || '💅',
          logoPhotoBase64: next.logoPhotoBase64 || '',
          coverPhotoBase64: next.coverPhotoBase64 || '',
          reminderMinutes: Number(next.reminderMinutes) || 60,
          workStartTime: next.workStartTime || '08:00',
          workEndTime: next.workEndTime || '20:00',
          breakStartTime: next.breakStartTime || '',
          breakEndTime: next.breakEndTime || '',
          slotIntervalMinutes: Number(next.slotIntervalMinutes) || 30,
          closedWeekdays: next.closedWeekdays || [],
          address: (next.address || '').trim(),
          pixKey: (next.pixKey || '').trim(),
          cancellationPolicy: (next.cancellationPolicy || '').trim(),
          monthlyGoal: Math.max(0, Number(next.monthlyGoal) || 0),
          returnCycleDays: Math.max(1, Number(next.returnCycleDays) || 21),
        }),
      }));
    },
    [commitStore],
  );

  const saveProfessional = useCallback(
    async (prof: Omit<Professional, 'id'> & { id?: string }) => {
      const nextProf: Professional = {
        id: prof.id || createLocalId(),
        name: prof.name.trim(),
        specialty: prof.specialty.trim(),
        commissionPercent: Math.max(0, Math.min(100, Number(prof.commissionPercent) || 0)),
        colorKey: prof.colorKey || 'copper',
        active: prof.active !== false,
      };
      commitStore((prev) => {
        const exists = prev.professionals.some((p) => p.id === nextProf.id);
        const list = exists
          ? prev.professionals.map((p) => (p.id === nextProf.id ? nextProf : p))
          : [...prev.professionals, nextProf];
        list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        return { ...prev, professionals: list };
      });
    },
    [commitStore],
  );

  const deleteProfessional = useCallback(
    async (id: string) => {
      commitStore((prev) => ({
        ...prev,
        professionals: prev.professionals.filter((p) => p.id !== id),
      }));
    },
    [commitStore],
  );

  const saveScheduleBlock = useCallback(
    async (block: Omit<ScheduleBlock, 'id'> & { id?: string }) => {
      const nextBlock: ScheduleBlock = {
        id: block.id || createLocalId(),
        dateIso: block.dateIso,
        allDay: Boolean(block.allDay),
        startTime: block.allDay ? '' : block.startTime,
        endTime: block.allDay ? '' : block.endTime,
        reason: block.reason.trim(),
      };
      commitStore((prev) => {
        const exists = prev.scheduleBlocks.some((b) => b.id === nextBlock.id);
        const list = exists
          ? prev.scheduleBlocks.map((b) => (b.id === nextBlock.id ? nextBlock : b))
          : [...prev.scheduleBlocks, nextBlock];
        list.sort((a, b) => `${a.dateIso}${a.startTime}`.localeCompare(`${b.dateIso}${b.startTime}`));
        return { ...prev, scheduleBlocks: list };
      });
    },
    [commitStore],
  );

  const deleteScheduleBlock = useCallback(
    async (id: string) => {
      commitStore((prev) => ({
        ...prev,
        scheduleBlocks: prev.scheduleBlocks.filter((b) => b.id !== id),
      }));
    },
    [commitStore],
  );

  const saveClient = useCallback(
    async (client: Omit<Client, 'id'> & { id?: string }): Promise<string | undefined> => {
      const id = client.id || createLocalId();
      const nextClient: Client = {
        id,
        name: client.name.trim(),
        whatsapp: formatBrazilPhone(client.whatsapp),
        birthday: formatBirthdayInput(client.birthday),
        notes: client.notes.trim(),
        vip: Boolean(client.vip),
        nailShape: (client.nailShape || '').trim(),
        favoriteColors: (client.favoriteColors || '').trim(),
        allergies: (client.allergies || '').trim(),
        packageCredits: Math.max(0, Number(client.packageCredits) || 0),
        packageLabel: (client.packageLabel || '').trim(),
        loyaltyCount: Math.max(0, Number(client.loyaltyCount) || 0),
      };
      commitStore((prev) => {
        const exists = prev.clients.some((c) => c.id === id);
        const list = exists
          ? prev.clients.map((c) => (c.id === id ? nextClient : c))
          : [...prev.clients, nextClient];
        list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        return { ...prev, clients: list };
      });
      return id;
    },
    [commitStore],
  );

  const deleteClient = useCallback(
    async (id: string) => {
      commitStore((prev) => ({
        ...prev,
        clients: prev.clients.filter((c) => c.id !== id),
      }));
    },
    [commitStore],
  );

  const saveService = useCallback(
    async (service: Omit<ServiceItem, 'id'> & { id?: string }) => {
      const nextService: ServiceItem = {
        id: service.id || createLocalId(),
        name: service.name.trim(),
        price: Math.max(0, Number(service.price) || 0),
        durationMinutes: Math.max(5, Number(service.durationMinutes) || 30),
        category: service.category.trim() || 'Geral',
      };
      commitStore((prev) => {
        const exists = prev.services.some((s) => s.id === nextService.id);
        const list = exists
          ? prev.services.map((s) => (s.id === nextService.id ? nextService : s))
          : [...prev.services, nextService];
        list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        return { ...prev, services: list };
      });
    },
    [commitStore],
  );

  const deleteService = useCallback(
    async (id: string) => {
      commitStore((prev) => ({
        ...prev,
        services: prev.services.filter((s) => s.id !== id),
      }));
    },
    [commitStore],
  );

  const saveAppointment = useCallback(
    async (appt: Omit<Appointment, 'id'> & { id?: string }) => {
      const id = appt.id || createLocalId();
      const deposit = Math.max(0, Number(appt.depositAmount) || 0);
      const nextAppt: Appointment = {
        id,
        dateIso: appt.dateIso,
        timeStr: appt.timeStr,
        durationMinutes: Math.max(5, Number(appt.durationMinutes) || 30),
        clientId: appt.clientId || '',
        clientName: appt.clientName.trim(),
        clientWhatsapp: formatBrazilPhone(appt.clientWhatsapp),
        serviceId: appt.serviceIds[0] || appt.serviceId || '',
        serviceIds: appt.serviceIds,
        serviceName: appt.serviceName.trim(),
        professionalId: appt.professionalId || '',
        professionalName: appt.professionalName || '',
        price: Math.max(0, Number(appt.price) || 0),
        status: appt.status,
        paymentMethod: appt.paymentMethod || '',
        reminded: Boolean(appt.reminded),
        notes: appt.notes.trim(),
        depositAmount: deposit,
        paymentPending: Boolean(appt.paymentPending),
        usedPackageCredit: Boolean(appt.usedPackageCredit),
      };

      commitStore((prev) => {
        const exists = prev.appointments.some((a) => a.id === id);
        const nextAppts = exists
          ? prev.appointments.map((a) => (a.id === id ? nextAppt : a))
          : [...prev.appointments, nextAppt];
        nextAppts.sort((a, b) => `${a.dateIso}${a.timeStr}`.localeCompare(`${b.dateIso}${b.timeStr}`));

        let nextCash = prev.cashEntries;
        if (deposit > 0) {
          const depositKey = `${id}_deposit`;
          const alreadyHasDeposit = prev.cashEntries.some((c) => c.appointmentId === depositKey);
          if (!alreadyHasDeposit) {
            nextCash = [
              {
                id: createLocalId(),
                type: 'income' as const,
                category: 'Sinal / Reserva',
                description: `Sinal — ${nextAppt.serviceName || 'Atendimento'} — ${nextAppt.clientName}`,
                amount: deposit,
                dateIso: todayIso(),
                paymentMethod: nextAppt.paymentMethod || 'Pix',
                appointmentId: depositKey,
                professionalId: nextAppt.professionalId,
                professionalName: nextAppt.professionalName,
                commissionAmount: 0,
              },
              ...prev.cashEntries,
            ].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
          }
        }

        return { ...prev, appointments: nextAppts, cashEntries: nextCash };
      });
    },
    [commitStore],
  );

  const createRecurringAppointments = useCallback(
    async (
      baseAppt: Omit<Appointment, 'id'>,
      frequency: 'weekly' | 'biweekly' | 'monthly',
      occurrences: number,
    ) => {
      const count = Math.max(1, Math.min(12, occurrences));
      const [startYear, startMonth, startDay] = baseAppt.dateIso.split('-').map(Number);
      const created: Appointment[] = [];

      for (let i = 0; i < count; i++) {
        let targetIso = baseAppt.dateIso;
        if (frequency === 'weekly') {
          targetIso = addDaysIso(baseAppt.dateIso, i * 7);
        } else if (frequency === 'biweekly') {
          targetIso = addDaysIso(baseAppt.dateIso, i * 14);
        } else {
          const dt = new Date(startYear, (startMonth || 1) - 1 + i, startDay || 1);
          const y = dt.getFullYear();
          const m = String(dt.getMonth() + 1).padStart(2, '0');
          const d = String(dt.getDate()).padStart(2, '0');
          targetIso = `${y}-${m}-${d}`;
        }

        created.push({
          id: createLocalId(),
          dateIso: targetIso,
          timeStr: baseAppt.timeStr,
          durationMinutes: Math.max(5, Number(baseAppt.durationMinutes) || 30),
          clientId: baseAppt.clientId || '',
          clientName: baseAppt.clientName.trim(),
          clientWhatsapp: formatBrazilPhone(baseAppt.clientWhatsapp),
          serviceId: baseAppt.serviceIds[0] || baseAppt.serviceId || '',
          serviceIds: baseAppt.serviceIds,
          serviceName: baseAppt.serviceName.trim(),
          professionalId: baseAppt.professionalId || '',
          professionalName: baseAppt.professionalName || '',
          price: Math.max(0, Number(baseAppt.price) || 0),
          status: i === 0 ? baseAppt.status : 'scheduled',
          paymentMethod: baseAppt.paymentMethod || 'Pix',
          reminded: false,
          notes: baseAppt.notes.trim(),
          depositAmount: i === 0 ? Math.max(0, Number(baseAppt.depositAmount) || 0) : 0,
          paymentPending: false,
          usedPackageCredit: false,
        });
      }

      commitStore((prev) => {
        const nextAppts = [...prev.appointments, ...created].sort((a, b) =>
          `${a.dateIso}${a.timeStr}`.localeCompare(`${b.dateIso}${b.timeStr}`),
        );
        return { ...prev, appointments: nextAppts };
      });
    },
    [commitStore],
  );

  const updateAppointmentStatus = useCallback(
    async (id: string, status: AppointmentStatus, extra?: Partial<Appointment>) => {
      commitStore((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === id ? { ...a, status, ...extra } : a,
        ),
      }));
    },
    [commitStore],
  );

  const completeAppointmentWithCash = useCallback(
    async (
      appt: Appointment,
      paymentMethod: string,
      mode: 'paid' | 'pending' | 'package' = 'paid',
    ) => {
      commitStore((prev) => {
        const nextAppts = prev.appointments.map((a) =>
          a.id === appt.id
            ? {
                ...a,
                status: 'completed' as const,
                paymentMethod: mode === 'package' ? 'Pacote' : paymentMethod,
                paymentPending: mode === 'pending',
                usedPackageCredit: mode === 'package',
              }
            : a,
        );

        const nextClients = appt.clientId
          ? prev.clients.map((c) => {
              if (c.id !== appt.clientId) return c;
              const nextLoyalty =
                appt.status !== 'completed' ? (c.loyaltyCount || 0) + 1 : c.loyaltyCount || 0;
              const nextCredits =
                mode === 'package'
                  ? Math.max(0, (c.packageCredits || 0) - 1)
                  : c.packageCredits || 0;
              return { ...c, loyaltyCount: nextLoyalty, packageCredits: nextCredits };
            })
          : prev.clients;

        let nextCash = prev.cashEntries;
        if (mode === 'paid') {
          const remaining = Math.max(0, Number(appt.price || 0) - Number(appt.depositAmount || 0));
          const alreadyRecorded = prev.cashEntries.some((c) => c.appointmentId === appt.id);
          if (!alreadyRecorded && remaining > 0) {
            const prof = prev.professionals.find((p) => p.id === appt.professionalId);
            const commissionPct = prof ? prof.commissionPercent : 0;
            const commissionAmount = Number(((appt.price * commissionPct) / 100).toFixed(2));
            nextCash = [
              {
                id: createLocalId(),
                type: 'income' as const,
                category: 'Atendimento',
                description: `${appt.serviceName || 'Atendimento'} — ${appt.clientName}`,
                amount: remaining,
                dateIso: appt.dateIso,
                paymentMethod,
                appointmentId: appt.id,
                professionalId: appt.professionalId || '',
                professionalName: appt.professionalName || prof?.name || '',
                commissionAmount,
              },
              ...prev.cashEntries,
            ].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
          }
        }

        return {
          ...prev,
          appointments: nextAppts,
          clients: nextClients,
          cashEntries: nextCash,
        };
      });
    },
    [commitStore],
  );

  const settlePendingAppointment = useCallback(
    async (appt: Appointment, paymentMethod: string) => {
      commitStore((prev) => {
        const nextAppts = prev.appointments.map((a) =>
          a.id === appt.id ? { ...a, paymentPending: false, paymentMethod } : a,
        );
        const remaining = Math.max(0, Number(appt.price || 0) - Number(appt.depositAmount || 0));
        const alreadyRecorded = prev.cashEntries.some((c) => c.appointmentId === appt.id);
        let nextCash = prev.cashEntries;

        if (!alreadyRecorded && remaining > 0) {
          const prof = prev.professionals.find((p) => p.id === appt.professionalId);
          const commissionPct = prof ? prof.commissionPercent : 0;
          const commissionAmount = Number(((appt.price * commissionPct) / 100).toFixed(2));
          nextCash = [
            {
              id: createLocalId(),
              type: 'income' as const,
              category: 'Atendimento',
              description: `${appt.serviceName || 'Atendimento'} — ${appt.clientName} (Quitado)`,
              amount: remaining,
              dateIso: todayIso(),
              paymentMethod,
              appointmentId: appt.id,
              professionalId: appt.professionalId || '',
              professionalName: appt.professionalName || prof?.name || '',
              commissionAmount,
            },
            ...prev.cashEntries,
          ].sort((a, b) => b.dateIso.localeCompare(a.dateIso));
        }

        return { ...prev, appointments: nextAppts, cashEntries: nextCash };
      });
    },
    [commitStore],
  );

  const markAppointmentReminded = useCallback(
    async (id: string) => {
      commitStore((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === id ? { ...a, reminded: true } : a,
        ),
      }));
    },
    [commitStore],
  );

  const deleteAppointment = useCallback(
    async (id: string) => {
      commitStore((prev) => ({
        ...prev,
        appointments: prev.appointments.filter((a) => a.id !== id),
      }));
    },
    [commitStore],
  );

  const saveCashEntry = useCallback(
    async (entry: Omit<CashEntry, 'id'> & { id?: string }) => {
      const nextEntry: CashEntry = {
        id: entry.id || createLocalId(),
        type: entry.type,
        category: (entry.category || '').trim(),
        description: entry.description.trim(),
        amount: Math.max(0, Number(entry.amount) || 0),
        dateIso: entry.dateIso,
        paymentMethod: entry.paymentMethod || 'Pix',
        appointmentId: entry.appointmentId || '',
        professionalId: entry.professionalId || '',
        professionalName: entry.professionalName || '',
        commissionAmount: Math.max(0, Number(entry.commissionAmount) || 0),
      };
      commitStore((prev) => {
        const exists = prev.cashEntries.some((c) => c.id === nextEntry.id);
        const list = exists
          ? prev.cashEntries.map((c) => (c.id === nextEntry.id ? nextEntry : c))
          : [nextEntry, ...prev.cashEntries];
        list.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
        return { ...prev, cashEntries: list };
      });
    },
    [commitStore],
  );

  const createRecurringCashEntries = useCallback(
    async (
      baseEntry: Omit<CashEntry, 'id'>,
      frequency: 'weekly' | 'monthly',
      occurrences: number,
    ) => {
      const count = Math.max(1, Math.min(24, occurrences));
      const [startYear, startMonth, startDay] = baseEntry.dateIso.split('-').map(Number);
      const created: CashEntry[] = [];

      for (let i = 0; i < count; i++) {
        let targetIso = baseEntry.dateIso;
        if (frequency === 'weekly') {
          targetIso = addDaysIso(baseEntry.dateIso, i * 7);
        } else {
          const dt = new Date(startYear, (startMonth || 1) - 1 + i, startDay || 1);
          const y = dt.getFullYear();
          const m = String(dt.getMonth() + 1).padStart(2, '0');
          const d = String(dt.getDate()).padStart(2, '0');
          targetIso = `${y}-${m}-${d}`;
        }

        created.push({
          id: createLocalId(),
          type: baseEntry.type,
          category: (baseEntry.category || '').trim(),
          description:
            count > 1
              ? `${baseEntry.description.trim()} (${i + 1}/${count})`
              : baseEntry.description.trim(),
          amount: Math.max(0, Number(baseEntry.amount) || 0),
          dateIso: targetIso,
          paymentMethod: baseEntry.paymentMethod || 'Pix',
          appointmentId: '',
          professionalId: baseEntry.professionalId || '',
          professionalName: baseEntry.professionalName || '',
          commissionAmount: Math.max(0, Number(baseEntry.commissionAmount) || 0),
        });
      }

      commitStore((prev) => {
        const list = [...created, ...prev.cashEntries].sort((a, b) =>
          b.dateIso.localeCompare(a.dateIso),
        );
        return { ...prev, cashEntries: list };
      });
    },
    [commitStore],
  );

  const deleteCashEntry = useCallback(
    async (id: string) => {
      commitStore((prev) => ({
        ...prev,
        cashEntries: prev.cashEntries.filter((c) => c.id !== id),
      }));
    },
    [commitStore],
  );

  const exportBackupJson = useCallback(() => {
    const payload: StudioBackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      ...store,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agenda-caixa-pro-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [store]);

  const importBackupJson = useCallback(
    async (rawJson: string): Promise<{ imported: number }> => {
      const parsed = JSON.parse(rawJson) as Partial<StudioBackupPayload>;
      const normalized = normalizeState(parsed);
      const mergeById = <T extends { id: string }>(current: T[], incoming: T[]): T[] => {
        const map = new Map<string, T>();
        for (const item of current) map.set(item.id, item);
        for (const item of incoming) map.set(item.id, item);
        return Array.from(map.values());
      };

      const count =
        (parsed.profile ? 1 : 0) +
        normalized.professionals.length +
        normalized.scheduleBlocks.length +
        normalized.clients.length +
        normalized.services.length +
        normalized.appointments.length +
        normalized.cashEntries.length;

      commitStore((prev) => ({
        profile: parsed.profile ? normalized.profile : prev.profile,
        professionals: mergeById(prev.professionals, normalized.professionals).sort((a, b) =>
          a.name.localeCompare(b.name, 'pt-BR'),
        ),
        scheduleBlocks: mergeById(prev.scheduleBlocks, normalized.scheduleBlocks).sort((a, b) =>
          `${a.dateIso}${a.startTime}`.localeCompare(`${b.dateIso}${b.startTime}`),
        ),
        clients: mergeById(prev.clients, normalized.clients).sort((a, b) =>
          a.name.localeCompare(b.name, 'pt-BR'),
        ),
        services: mergeById(prev.services, normalized.services).sort((a, b) =>
          a.name.localeCompare(b.name, 'pt-BR'),
        ),
        appointments: mergeById(prev.appointments, normalized.appointments).sort((a, b) =>
          `${a.dateIso}${a.timeStr}`.localeCompare(`${b.dateIso}${b.timeStr}`),
        ),
        cashEntries: mergeById(prev.cashEntries, normalized.cashEntries).sort((a, b) =>
          b.dateIso.localeCompare(a.dateIso),
        ),
      }));

      return { imported: count };
    },
    [commitStore],
  );

  return {
    loadingData: false,
    syncError,
    profile: store.profile,
    professionals: store.professionals,
    scheduleBlocks: store.scheduleBlocks,
    clients: store.clients,
    services: store.services,
    appointments: store.appointments,
    cashEntries: store.cashEntries,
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
  };
}
