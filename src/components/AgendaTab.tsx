import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  MessageCircle,
  Package,
  Plus,
  Receipt,
  Repeat,
  Search,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  PAYMENT_METHODS,
  type AccentPalette,
  type Appointment,
  type AppointmentStatus,
  type Client,
  type Professional,
  type ScheduleBlock,
  type ServiceItem,
  type StudioProfile,
} from '../types';
import {
  addDaysIso,
  buildBirthdayMessage,
  buildFreeSlotsShareText,
  buildPendingChargeMessage,
  buildReceiptMessage,
  buildReminderMessage,
  buildWhatsAppLink,
  findAppointmentConflicts,
  formatBrazilPhone,
  formatCurrency,
  formatDateBr,
  formatDateLongBr,
  formatMoneyInput,
  formatMoneyTyping,
  generateDaySlots,
  getBirthdayProximityDays,
  getWeekDates,
  parseMoneyInput,
  parseTimeToMinutes,
  todayIso,
} from '../utils/format';

interface Props {
  profile: StudioProfile;
  accent: AccentPalette;
  professionals: Professional[];
  scheduleBlocks: ScheduleBlock[];
  clients: Client[];
  services: ServiceItem[];
  appointments: Appointment[];
  onSaveAppointment: (appt: Omit<Appointment, 'id'> & { id?: string }) => Promise<void>;
  onCreateRecurringAppointments: (
    base: Omit<Appointment, 'id'>,
    frequency: 'weekly' | 'biweekly' | 'monthly',
    occurrences: number,
  ) => Promise<void>;
  onUpdateStatus: (id: string, status: AppointmentStatus, extra?: Partial<Appointment>) => Promise<void>;
  onCompleteWithCash: (
    appt: Appointment,
    paymentMethod: string,
    mode?: 'paid' | 'pending' | 'package',
  ) => Promise<void>;
  onSettlePending: (appt: Appointment, paymentMethod: string) => Promise<void>;
  onMarkReminded: (id: string) => Promise<void>;
  onDeleteAppointment: (id: string) => Promise<void>;
  onSaveBlock: (block: Omit<ScheduleBlock, 'id'> & { id?: string }) => Promise<void>;
  onDeleteBlock: (id: string) => Promise<void>;
  onQuickCreateClient: (client: Omit<Client, 'id'>) => Promise<string | undefined>;
}

const STATUS_META: Record<
  AppointmentStatus,
  { label: string; colorClass: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  scheduled: {
    label: 'Aguardando',
    colorClass: 'text-[#F3C3A3]',
    Icon: Clock,
  },
  confirmed: {
    label: 'Confirmado',
    colorClass: 'text-[#D88C63]',
    Icon: UserCheck,
  },
  completed: {
    label: 'Pago',
    colorClass: 'text-emerald-400',
    Icon: CheckCircle2,
  },
  cancelled: {
    label: 'Cancelado',
    colorClass: 'text-rose-400',
    Icon: XCircle,
  },
  no_show: {
    label: 'Falta',
    colorClass: 'text-amber-400',
    Icon: Ban,
  },
};

export const AgendaTab: React.FC<Props> = ({
  profile,
  accent,
  professionals,
  scheduleBlocks,
  clients,
  services,
  appointments,
  onSaveAppointment,
  onCreateRecurringAppointments,
  onUpdateStatus,
  onCompleteWithCash,
  onSettlePending,
  onMarkReminded,
  onDeleteAppointment,
  onSaveBlock,
  onDeleteBlock,
  onQuickCreateClient,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(todayIso());
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [professionalFilter, setProfessionalFilter] = useState<string>('all');
  const [agendaSearch, setAgendaSearch] = useState('');
  const [copiedSlots, setCopiedSlots] = useState(false);

  const [apptModalOpen, setApptModalOpen] = useState(false);
  const [editingApptId, setEditingApptId] = useState<string | undefined>(undefined);
  const [formDate, setFormDate] = useState(todayIso());
  const [formTime, setFormTime] = useState('09:00');
  const [formClientId, setFormClientId] = useState('');
  const [formClientName, setFormClientName] = useState('');
  const [formClientWhatsapp, setFormClientWhatsapp] = useState('');
  const [formServiceIds, setFormServiceIds] = useState<string[]>([]);
  const [formCustomServiceName, setFormCustomServiceName] = useState('');
  const [formPrice, setFormPrice] = useState('0');
  const [formDeposit, setFormDeposit] = useState('0');
  const [formDuration, setFormDuration] = useState('60');
  const [formProfId, setFormProfId] = useState('');
  const [formStatus, setFormStatus] = useState<AppointmentStatus>('scheduled');
  const [formPaymentMethod, setFormPaymentMethod] = useState('Pix');
  const [formNotes, setFormNotes] = useState('');
  const [allowConflictOverride, setAllowConflictOverride] = useState(false);
  const [isRecurringAppt, setIsRecurringAppt] = useState(false);
  const [recurApptFreq, setRecurApptFreq] = useState<'weekly' | 'biweekly' | 'monthly'>('biweekly');
  const [recurApptCount, setRecurApptCount] = useState('3');
  const [savingAppt, setSavingAppt] = useState(false);

  const [addingQuickClient, setAddingQuickClient] = useState(false);
  const [quickClientName, setQuickClientName] = useState('');
  const [quickClientWhatsapp, setQuickClientWhatsapp] = useState('');

  const [completingAppt, setCompletingAppt] = useState<Appointment | null>(null);
  const [completePaymentMethod, setCompletePaymentMethod] = useState('Pix');
  const [completeMode, setCompleteMode] = useState<'paid' | 'pending' | 'package'>('paid');
  const [settlingAppt, setSettlingAppt] = useState<Appointment | null>(null);
  const [settleMethod, setSettleMethod] = useState('Pix');

  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [blockDate, setBlockDate] = useState(todayIso());
  const [blockAllDay, setBlockAllDay] = useState(false);
  const [blockStart, setBlockStart] = useState('12:00');
  const [blockEnd, setBlockEnd] = useState('14:00');
  const [blockReason, setBlockReason] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeProfessionals = useMemo(
    () => professionals.filter((p) => p.active),
    [professionals],
  );

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const daySchedule = useMemo(
    () => generateDaySlots(selectedDate, profile, scheduleBlocks, appointments, professionalFilter),
    [selectedDate, profile, scheduleBlocks, appointments, professionalFilter],
  );

  const dayAppointments = useMemo(() => {
    return appointments
      .filter((a) => {
        if (a.dateIso !== selectedDate) return false;
        if (professionalFilter !== 'all' && a.professionalId !== professionalFilter) return false;
        return true;
      })
      .sort((a, b) => a.timeStr.localeCompare(b.timeStr));
  }, [appointments, selectedDate, professionalFilter]);

  const dayBlocks = useMemo(
    () => scheduleBlocks.filter((b) => b.dateIso === selectedDate),
    [scheduleBlocks, selectedDate],
  );

  const upcomingReminders = useMemo(() => {
    const today = todayIso();
    if (selectedDate !== today) return [];
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const windowMin = Math.max(15, Number(profile.reminderMinutes) || 60);
    return appointments.filter((a) => {
      if (a.dateIso !== today) return false;
      if (a.status === 'cancelled' || a.status === 'completed' || a.status === 'no_show') return false;
      const diff = parseTimeToMinutes(a.timeStr) - nowMin;
      return diff >= 0 && diff <= windowMin;
    });
  }, [appointments, selectedDate, profile.reminderMinutes]);

  const birthdayRadar = useMemo(() => {
    return clients
      .map((c) => ({ client: c, days: getBirthdayProximityDays(c.birthday) }))
      .filter((item): item is { client: Client; days: number } => item.days !== null && item.days <= 3)
      .sort((a, b) => a.days - b.days);
  }, [clients]);

  const searchMatches = useMemo(() => {
    const q = agendaSearch.trim().toLowerCase();
    if (!q) return [];
    return appointments
      .filter((a) => {
        if (professionalFilter !== 'all' && a.professionalId !== professionalFilter) return false;
        return (
          a.clientName.toLowerCase().includes(q) ||
          a.serviceName.toLowerCase().includes(q) ||
          a.notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => `${b.dateIso}${b.timeStr}`.localeCompare(`${a.dateIso}${a.timeStr}`))
      .slice(0, 12);
  }, [agendaSearch, appointments, professionalFilter]);

  const modalConflicts = useMemo(() => {
    if (!apptModalOpen || formStatus === 'cancelled' || formStatus === 'no_show') return [];
    return findAppointmentConflicts({
      dateIso: formDate,
      timeStr: formTime,
      durationMinutes: Number(formDuration) || 30,
      professionalId: formProfId,
      editingId: editingApptId,
      appointments,
      blocks: scheduleBlocks,
      profile,
    });
  }, [
    apptModalOpen,
    formDate,
    formTime,
    formDuration,
    formProfId,
    formStatus,
    editingApptId,
    appointments,
    scheduleBlocks,
    profile,
  ]);

  const selectedFormClient = useMemo(() => {
    if (formClientId) {
      const byId = clients.find((c) => c.id === formClientId);
      if (byId) return byId;
    }
    if (formClientName.trim()) {
      return clients.find((c) => c.name.toLowerCase() === formClientName.trim().toLowerCase());
    }
    return undefined;
  }, [clients, formClientId, formClientName]);

  const findClientForAppt = (appt: Appointment): Client | undefined => {
    if (appt.clientId) {
      const byId = clients.find((c) => c.id === appt.clientId);
      if (byId) return byId;
    }
    if (appt.clientName) {
      return clients.find((c) => c.name.toLowerCase() === appt.clientName.toLowerCase());
    }
    return undefined;
  };

  const openNewAppointment = (prefillTime?: string, prefillDate?: string) => {
    setEditingApptId(undefined);
    setFormDate(prefillDate || selectedDate);
    setFormTime(prefillTime || '09:00');
    setFormClientId('');
    setFormClientName('');
    setFormClientWhatsapp('');
    setFormServiceIds([]);
    setFormCustomServiceName('');
    setFormPrice('');
    setFormDeposit('');
    setFormDuration(String(profile.slotIntervalMinutes || 60));
    setFormProfId(
      professionalFilter !== 'all'
        ? professionalFilter
        : activeProfessionals[0]?.id || '',
    );
    setFormStatus('scheduled');
    setFormPaymentMethod('Pix');
    setFormNotes('');
    setAllowConflictOverride(false);
    setIsRecurringAppt(false);
    setRecurApptFreq('biweekly');
    setRecurApptCount('3');
    setAddingQuickClient(false);
    setApptModalOpen(true);
  };

  const openReturnAppointment = (appt: Appointment, daysAhead: number) => {
    const nextDate = addDaysIso(appt.dateIso, daysAhead);
    setEditingApptId(undefined);
    setFormDate(nextDate);
    setFormTime(appt.timeStr);
    setFormClientId(appt.clientId);
    setFormClientName(appt.clientName);
    setFormClientWhatsapp(formatBrazilPhone(appt.clientWhatsapp));
    setFormServiceIds(appt.serviceIds);
    setFormCustomServiceName(appt.serviceName);
    setFormPrice(formatMoneyInput(appt.price, true));
    setFormDeposit('');
    setFormDuration(String(appt.durationMinutes || 60));
    setFormProfId(appt.professionalId || activeProfessionals[0]?.id || '');
    setFormStatus('scheduled');
    setFormPaymentMethod(appt.paymentMethod || 'Pix');
    setFormNotes(`Retorno (${daysAhead} dias) de ${formatDateBr(appt.dateIso)}`);
    setAllowConflictOverride(false);
    setIsRecurringAppt(false);
    setAddingQuickClient(false);
    setApptModalOpen(true);
  };

  const openEditAppointment = (appt: Appointment) => {
    setEditingApptId(appt.id);
    setFormDate(appt.dateIso);
    setFormTime(appt.timeStr);
    setFormClientId(appt.clientId);
    setFormClientName(appt.clientName);
    setFormClientWhatsapp(formatBrazilPhone(appt.clientWhatsapp));
    setFormServiceIds(appt.serviceIds);
    setFormCustomServiceName(appt.serviceName);
    setFormPrice(formatMoneyInput(appt.price, true));
    setFormDeposit(formatMoneyInput(appt.depositAmount || 0, true));
    setFormDuration(String(appt.durationMinutes || 30));
    setFormProfId(appt.professionalId);
    setFormStatus(appt.status);
    setFormPaymentMethod(appt.paymentMethod || 'Pix');
    setFormNotes(appt.notes || '');
    setAllowConflictOverride(false);
    setIsRecurringAppt(false);
    setAddingQuickClient(false);
    setApptModalOpen(true);
  };

  const handleToggleService = (serviceId: string) => {
    const nextIds = formServiceIds.includes(serviceId)
      ? formServiceIds.filter((id) => id !== serviceId)
      : [...formServiceIds, serviceId];
    setFormServiceIds(nextIds);
    const chosen = services.filter((s) => nextIds.includes(s.id));
    if (chosen.length > 0) {
      const sumPrice = chosen.reduce((acc, s) => acc + s.price, 0);
      const sumDur = chosen.reduce((acc, s) => acc + (s.durationMinutes || 30), 0);
      setFormPrice(formatMoneyInput(sumPrice, true));
      setFormDuration(String(sumDur));
      setFormCustomServiceName(chosen.map((s) => s.name).join(' + '));
    }
  };

  const handleSelectClient = (clientId: string) => {
    setFormClientId(clientId);
    const found = clients.find((c) => c.id === clientId);
    if (found) {
      setFormClientName(found.name);
      setFormClientWhatsapp(formatBrazilPhone(found.whatsapp));
    }
  };

  const handleQuickSaveClient = async () => {
    if (!quickClientName.trim()) return;
    const formattedPhone = formatBrazilPhone(quickClientWhatsapp);
    const newId = await onQuickCreateClient({
      name: quickClientName.trim(),
      whatsapp: formattedPhone,
      birthday: '',
      notes: '',
      vip: false,
    });
    if (newId) {
      setFormClientId(newId);
    }
    setFormClientName(quickClientName.trim());
    setFormClientWhatsapp(formattedPhone);
    setQuickClientName('');
    setQuickClientWhatsapp('');
    setAddingQuickClient(false);
  };

  const handleSaveApptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formClientName.trim() || !formDate || !formTime) return;
    if (modalConflicts.length > 0 && !allowConflictOverride) return;
    setSavingAppt(true);
    try {
      const prof = professionals.find((p) => p.id === formProfId);
      const chosenServices = services.filter((s) => formServiceIds.includes(s.id));
      const serviceName =
        chosenServices.length > 0
          ? chosenServices.map((s) => s.name).join(' + ')
          : formCustomServiceName.trim() || 'Atendimento';

      const basePayload: Omit<Appointment, 'id'> = {
        dateIso: formDate,
        timeStr: formTime,
        durationMinutes: Math.max(5, Number(formDuration) || 30),
        clientId: formClientId,
        clientName: formClientName.trim(),
        clientWhatsapp: formatBrazilPhone(formClientWhatsapp),
        serviceId: formServiceIds[0] || '',
        serviceIds: formServiceIds,
        serviceName,
        professionalId: prof?.id || formProfId || '',
        professionalName: prof?.name || '',
        price: parseMoneyInput(formPrice),
        status: formStatus,
        paymentMethod: formPaymentMethod,
        reminded: false,
        notes: formNotes,
        depositAmount: parseMoneyInput(formDeposit),
        paymentPending: false,
        usedPackageCredit: false,
      };

      if (!editingApptId && isRecurringAppt) {
        await onCreateRecurringAppointments(
          basePayload,
          recurApptFreq,
          Number(recurApptCount) || 2,
        );
      } else {
        await onSaveAppointment({
          id: editingApptId,
          ...basePayload,
        });
      }
      setSelectedDate(formDate);
      setApptModalOpen(false);
    } finally {
      setSavingAppt(false);
    }
  };

  const handleCopyFreeSlots = async () => {
    const profName =
      professionalFilter !== 'all'
        ? professionals.find((p) => p.id === professionalFilter)?.name
        : undefined;
    const text = buildFreeSlotsShareText(selectedDate, daySchedule.slots, profile.title, profName);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSlots(true);
      setTimeout(() => setCopiedSlots(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleSaveBlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveBlock({
      dateIso: blockDate,
      allDay: blockAllDay,
      startTime: blockStart,
      endTime: blockEnd,
      reason: blockReason.trim() || 'Horário bloqueado',
    });
    setBlockModalOpen(false);
    setBlockReason('');
  };

  const openBlockModal = () => {
    setBlockDate(selectedDate);
    setBlockAllDay(false);
    setBlockStart('12:00');
    setBlockEnd('14:00');
    setBlockReason('');
    setBlockModalOpen(true);
  };

  const weekdayShort = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-[#5C3D2E] bg-[#1E1916] p-1">
            <button
              type="button"
              onClick={() => setSelectedDate(addDaysIso(selectedDate, viewMode === 'week' ? -7 : -1))}
              className="p-2 rounded-lg text-[#B5A89F] hover:text-[#F8F5F2] hover:bg-[#2A221E] cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
              aria-label="Anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(todayIso())}
              className="px-3 py-1.5 text-xs font-semibold text-[#F3C3A3] hover:bg-[#2A221E] rounded-lg cursor-pointer whitespace-nowrap"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(addDaysIso(selectedDate, viewMode === 'week' ? 7 : 1))}
              className="p-2 rounded-lg text-[#B5A89F] hover:text-[#F8F5F2] hover:bg-[#2A221E] cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
              aria-label="Próximo"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3 py-2 text-xs font-medium text-[#F8F5F2] tabular-nums min-h-[42px]"
          />

          <div className="inline-flex items-center rounded-xl border border-[#5C3D2E] bg-[#1E1916] p-1">
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
                viewMode === 'day'
                  ? 'bg-[#D88C63]/20 text-[#F3C3A3] border border-[#D88C63]/40'
                  : 'text-[#B5A89F] hover:text-[#F8F5F2]'
              }`}
            >
              Dia
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
                viewMode === 'week'
                  ? 'bg-[#D88C63]/20 text-[#F3C3A3] border border-[#D88C63]/40'
                  : 'text-[#B5A89F] hover:text-[#F8F5F2]'
              }`}
            >
              Semana
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {professionals.length > 0 && (
            <select
              value={professionalFilter}
              onChange={(e) => setProfessionalFilter(e.target.value)}
              className="rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3 py-2 text-xs font-medium text-[#F8F5F2] min-h-[42px]"
              aria-label="Filtrar por profissional"
            >
              <option value="all">Toda a equipe</option>
              {professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={openBlockModal}
            className="inline-flex items-center gap-2 rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3.5 py-2 text-xs font-medium text-[#F3C3A3] hover:bg-[#261F1B] transition cursor-pointer whitespace-nowrap min-h-[42px]"
          >
            <Ban className="w-4 h-4 text-[#B87350]" />
            <span>Bloquear</span>
          </button>

          <button
            type="button"
            onClick={() => openNewAppointment()}
            style={{ background: `linear-gradient(135deg, ${accent.primary} 0%, ${accent.hover} 100%)` }}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-[#120F0E] hover:brightness-105 transition cursor-pointer whitespace-nowrap min-h-[42px] shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Agendar</span>
          </button>
        </div>
      </div>

      {/* Quick Global Agenda Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#B5A89F] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Buscar agendamento por cliente, serviço ou observação..."
          value={agendaSearch}
          onChange={(e) => setAgendaSearch(e.target.value)}
          className="w-full rounded-xl border border-[#5C3D2E] bg-[#1E1916] pl-10 pr-9 py-2 text-xs sm:text-sm text-[#F8F5F2] placeholder:text-[#8C583E]"
        />
        {agendaSearch && (
          <button
            type="button"
            onClick={() => setAgendaSearch('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#B5A89F] hover:text-[#F8F5F2] cursor-pointer"
            aria-label="Limpar busca"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {agendaSearch.trim() && (
        <div className="copper-card rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#F3C3A3]">
              Resultados na agenda ({searchMatches.length})
            </p>
            <span className="text-[11px] text-[#B5A89F]">Toque para abrir o dia</span>
          </div>
          {searchMatches.length === 0 ? (
            <p className="text-xs text-[#8C583E] py-2">Nenhum agendamento encontrado.</p>
          ) : (
            <div className="divide-y divide-[#5C3D2E]/40 max-h-60 overflow-y-auto">
              {searchMatches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedDate(m.dateIso);
                    setViewMode('day');
                    setAgendaSearch('');
                  }}
                  className="w-full py-2 px-2 flex items-center justify-between gap-3 text-left text-xs hover:bg-[#261F1B] rounded-lg cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#F8F5F2] truncate">
                      {m.clientName} — <span className="text-[#B5A89F] font-normal">{m.serviceName}</span>
                    </p>
                    <p className="text-[11px] text-[#B5A89F] tabular-nums">
                      {formatDateBr(m.dateIso)} às {m.timeStr}
                      {m.professionalName ? ` · ${m.professionalName}` : ''}
                    </p>
                  </div>
                  <span className={`font-medium shrink-0 ${STATUS_META[m.status].colorClass}`}>
                    {m.paymentPending ? 'Em aberto' : STATUS_META[m.status].label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Horizontal Copper Week Date Strip */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {weekDates.map((iso) => {
          const dt = new Date(`${iso}T12:00:00`);
          const isSelected = iso === selectedDate;
          const isToday = iso === todayIso();
          const count = appointments.filter(
            (a) =>
              a.dateIso === iso &&
              a.status !== 'cancelled' &&
              (professionalFilter === 'all' || a.professionalId === professionalFilter),
          ).length;

          return (
            <button
              key={iso}
              type="button"
              onClick={() => setSelectedDate(iso)}
              style={
                isSelected
                  ? {
                      borderColor: accent.primary,
                      background: `linear-gradient(180deg, rgba(216,140,99,0.28) 0%, rgba(201,122,82,0.12) 100%)`,
                      boxShadow: 'inset 0 1px 0 rgba(243,195,163,0.35)',
                    }
                  : undefined
              }
              className={`flex flex-col items-center justify-center rounded-2xl border py-2.5 px-1 transition cursor-pointer min-h-[64px] ${
                isSelected
                  ? 'text-[#F8F5F2]'
                  : 'border-[#5C3D2E]/60 bg-[#1E1916] text-[#B5A89F] hover:border-[#8C583E] hover:text-[#F8F5F2]'
              }`}
            >
              <span className={`text-[11px] font-medium ${isSelected ? 'text-[#F3C3A3]' : 'text-[#B5A89F]'}`}>
                {weekdayShort[dt.getDay()]}
              </span>
              <span className="text-base font-bold tabular-nums mt-0.5">{iso.slice(8, 10)}</span>
              <span className={`text-[10px] tabular-nums mt-0.5 ${isSelected ? 'text-[#F3C3A3]' : 'text-[#8C583E]'}`}>
                {count > 0 ? `${count} atend.` : isToday ? 'Hoje' : '—'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Contextual Alerts */}
      {(upcomingReminders.length > 0 || birthdayRadar.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {upcomingReminders.length > 0 && (
            <div className="copper-card rounded-2xl p-4 space-y-2">
              <p className="text-xs font-semibold text-[#F3C3A3]">
                Próximos atendimentos ({profile.reminderMinutes} min)
              </p>
              <div className="space-y-2">
                {upcomingReminders.map((appt) => {
                  const waLink = buildWhatsAppLink(
                    appt.clientWhatsapp,
                    buildReminderMessage(appt, profile.title, profile),
                  );
                  return (
                    <div
                      key={appt.id}
                      className="flex items-center justify-between gap-3 text-xs border-t border-[#5C3D2E]/50 pt-2"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-semibold tabular-nums text-[#F8F5F2]">
                          {appt.timeStr}
                        </span>
                        <span className="mx-1.5 text-[#8C583E]">·</span>
                        <span className="font-medium text-[#F8F5F2] truncate">
                          {appt.clientName}
                        </span>
                        <span className="mx-1.5 text-[#8C583E]">·</span>
                        <span className="text-[#B5A89F]">{appt.serviceName}</span>
                      </div>
                      {waLink && (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => void onMarkReminded(appt.id)}
                          className="inline-flex items-center gap-1 text-[#D88C63] hover:text-[#F3C3A3] font-semibold whitespace-nowrap shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Lembrar</span>
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {birthdayRadar.length > 0 && (
            <div className="copper-card rounded-2xl p-4 space-y-2">
              <p className="text-xs font-semibold text-[#F3C3A3]">
                Aniversariantes próximos
              </p>
              <div className="space-y-2">
                {birthdayRadar.slice(0, 4).map(({ client, days }) => {
                  const waLink = buildWhatsAppLink(
                    client.whatsapp,
                    buildBirthdayMessage(client.name, profile.title),
                  );
                  return (
                    <div
                      key={client.id}
                      className="flex items-center justify-between gap-3 text-xs border-t border-[#5C3D2E]/50 pt-2"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-[#F8F5F2]">{client.name}</span>
                        <span className="mx-1.5 text-[#8C583E]">·</span>
                        <span className="text-[#B5A89F]">
                          {days === 0 ? 'Hoje' : days === 1 ? 'Amanhã' : `Em ${days} dias`}
                        </span>
                      </div>
                      {waLink && (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#D88C63] hover:text-[#F3C3A3] font-semibold whitespace-nowrap shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>Parabenizar</span>
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Day vs Week Content */}
      {viewMode === 'week' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {weekDates.map((iso) => {
            const list = appointments
              .filter(
                (a) =>
                  a.dateIso === iso &&
                  (professionalFilter === 'all' || a.professionalId === professionalFilter),
              )
              .sort((a, b) => a.timeStr.localeCompare(b.timeStr));
            const dt = new Date(`${iso}T12:00:00`);
            const label = new Intl.DateTimeFormat('pt-BR', {
              weekday: 'short',
              day: '2-digit',
              month: '2-digit',
            }).format(dt);

            return (
              <div
                key={iso}
                className="copper-card rounded-2xl p-3.5 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between border-b border-[#5C3D2E]/50 pb-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(iso);
                      setViewMode('day');
                    }}
                    className="text-xs font-semibold text-[#F8F5F2] capitalize hover:text-[#F3C3A3] cursor-pointer"
                  >
                    {label}
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewAppointment('09:00', iso)}
                    className="p-1.5 rounded-lg text-[#D88C63] hover:bg-[#2A221E] cursor-pointer"
                    title="Agendar neste dia"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {list.length === 0 ? (
                  <p className="text-xs text-[#8C583E] py-4 text-center">Sem atendimentos</p>
                ) : (
                  <div className="space-y-2">
                    {list.map((appt) => {
                      const meta = STATUS_META[appt.status];
                      return (
                        <button
                          key={appt.id}
                          type="button"
                          onClick={() => openEditAppointment(appt)}
                          className="w-full text-left rounded-xl border border-[#5C3D2E]/60 bg-[#15110F] p-2.5 hover:border-[#D88C63] transition cursor-pointer space-y-1"
                        >
                          <div className="flex items-center justify-between gap-1 text-xs">
                            <span className="font-mono font-semibold tabular-nums text-[#F3C3A3]">
                              {appt.timeStr}
                            </span>
                            <span className={`text-[11px] font-medium ${meta.colorClass}`}>
                              {meta.label}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#F8F5F2] truncate">
                            {appt.clientName}
                          </p>
                          <p className="text-[11px] text-[#B5A89F] truncate">
                            {appt.serviceName}
                            {appt.professionalName ? ` · ${appt.professionalName}` : ''}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Chronological Day List */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#F8F5F2] capitalize">
                {formatDateLongBr(selectedDate)}
              </h2>
              <span className="text-xs text-[#B5A89F] tabular-nums">
                {dayAppointments.length} {dayAppointments.length === 1 ? 'atendimento' : 'atendimentos'}
              </span>
            </div>

            {dayBlocks.length > 0 && (
              <div className="space-y-2">
                {dayBlocks.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-amber-600/40 bg-amber-950/30 px-4 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2 text-amber-200">
                      <Ban className="w-4 h-4 shrink-0 text-amber-400" />
                      <span className="font-medium">
                        {b.allDay ? 'Dia bloqueado' : `Bloqueio ${b.startTime} – ${b.endTime}`}
                      </span>
                      {b.reason && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-300/80">{b.reason}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteBlock(b.id)}
                      className="text-[#F3C3A3] hover:underline font-medium cursor-pointer"
                    >
                      Desbloquear
                    </button>
                  </div>
                ))}
              </div>
            )}

            {dayAppointments.length === 0 ? (
              <div className="copper-card rounded-[20px] p-8 text-center space-y-3">
                <Calendar className="w-8 h-8 text-[#D88C63] mx-auto" />
                <p className="text-sm font-semibold text-[#F8F5F2]">
                  Nenhum atendimento agendado para este dia
                </p>
                <p className="text-xs text-[#B5A89F]">
                  Toque em um horário livre na grade ao lado ou clique em + Agendar.
                </p>
                <button
                  type="button"
                  onClick={() => openNewAppointment()}
                  className="copper-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Agendar horário</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {dayAppointments.map((appt) => {
                  const meta = STATUS_META[appt.status];
                  const StatusIcon = meta.Icon;
                  const linkedClient = findClientForAppt(appt);
                  const deposit = Number(appt.depositAmount || 0);
                  const remaining = Math.max(0, Number(appt.price || 0) - deposit);

                  const waReminder = buildWhatsAppLink(
                    appt.clientWhatsapp,
                    buildReminderMessage(appt, profile.title, profile),
                  );
                  const waReceipt = buildWhatsAppLink(
                    appt.clientWhatsapp,
                    buildReceiptMessage(appt, profile.title, profile),
                  );
                  const waCharge = buildWhatsAppLink(
                    appt.clientWhatsapp,
                    buildPendingChargeMessage(
                      appt.clientName,
                      remaining,
                      profile.title,
                      appt.serviceName,
                      appt.dateIso,
                      profile.pixKey,
                    ),
                  );

                  return (
                    <div
                      key={appt.id}
                      className="copper-card rounded-[18px] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-sm tabular-nums text-[#F3C3A3]">
                              {appt.timeStr}
                            </span>
                            <span className="text-[#8C583E]">·</span>
                            <span className="text-[#B5A89F] tabular-nums">{appt.durationMinutes} min</span>
                            <span className="text-[#8C583E]">·</span>
                            <span className={`inline-flex items-center gap-1 font-semibold ${appt.paymentPending ? 'text-amber-400' : meta.colorClass}`}>
                              <StatusIcon className="w-3.5 h-3.5" />
                              {appt.paymentPending ? 'Em aberto (Fiado)' : appt.usedPackageCredit ? 'Concluído (Pacote)' : meta.label}
                            </span>
                            {appt.reminded && (
                              <>
                                <span className="text-[#8C583E]">·</span>
                                <span className="text-emerald-400">Lembrado</span>
                              </>
                            )}
                          </div>
                          <h3 className="text-base font-bold text-[#F8F5F2] truncate">
                            {appt.clientName}
                          </h3>
                          <p className="text-xs text-[#B5A89F]">
                            {appt.serviceName || 'Atendimento'}
                            {appt.professionalName ? ` · ${appt.professionalName}` : ''}
                            {appt.paymentMethod ? ` · ${appt.paymentMethod}` : ''}
                          </p>
                          {deposit > 0 && (
                            <p className="text-xs text-[#F3C3A3] tabular-nums">
                              Sinal: {formatCurrency(deposit)} · Restante: {formatCurrency(remaining)}
                            </p>
                          )}
                          {linkedClient?.allergies && (
                            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg px-2 py-0.5 mt-1">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                              <span>Alergia: {linkedClient.allergies}</span>
                            </p>
                          )}
                          {appt.notes && (
                            <p className="text-xs text-[#B5A89F]/80 pt-0.5">{appt.notes}</p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <p className="font-mono text-sm font-bold tabular-nums text-[#F8F5F2]">
                            {formatCurrency(appt.price)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#5C3D2E]/50 pt-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {appt.status === 'scheduled' && (
                            <button
                              type="button"
                              onClick={() => void onUpdateStatus(appt.id, 'confirmed')}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#5C3D2E] bg-[#15110F] px-2.5 py-1.5 text-xs font-medium text-[#F3C3A3] hover:border-[#D88C63] cursor-pointer min-h-[36px]"
                            >
                              <Check className="w-3.5 h-3.5 text-[#D88C63]" />
                              Confirmar
                            </button>
                          )}
                          {(appt.status === 'scheduled' || appt.status === 'confirmed') && (
                            <button
                              type="button"
                              onClick={() => {
                                setCompletingAppt(appt);
                                setCompletePaymentMethod(appt.paymentMethod || 'Pix');
                                setCompleteMode('paid');
                              }}
                              className="copper-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer min-h-[36px]"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Receber / Concluir
                            </button>
                          )}
                          {appt.status === 'completed' && appt.paymentPending && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setSettlingAppt(appt);
                                  setSettleMethod('Pix');
                                }}
                                className="copper-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer min-h-[36px]"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Dar Baixa
                              </button>
                              {waCharge && (
                                <a
                                  href={waCharge}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 px-2.5 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-950/30 min-h-[36px]"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  Cobrar
                                </a>
                              )}
                            </>
                          )}
                          {appt.status === 'completed' && (
                            <div className="inline-flex items-center gap-1 rounded-lg border border-[#5C3D2E]/70 bg-[#15110F] px-2 py-1 text-[11px] text-[#B5A89F]">
                              <CalendarPlus className="w-3.5 h-3.5 text-[#D88C63]" />
                              <span className="hidden sm:inline">Retorno:</span>
                              {[15, 21, 30].map((d) => (
                                <button
                                  key={d}
                                  type="button"
                                  onClick={() => openReturnAppointment(appt, d)}
                                  className="px-1.5 py-0.5 rounded hover:bg-[#D88C63]/20 text-[#F3C3A3] font-semibold cursor-pointer"
                                  title={`Agendar retorno em ${d} dias`}
                                >
                                  +{d}d
                                </button>
                              ))}
                            </div>
                          )}
                          {appt.status !== 'cancelled' && appt.status !== 'completed' && (
                            <>
                              <button
                                type="button"
                                onClick={() => void onUpdateStatus(appt.id, 'no_show')}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#5C3D2E]/70 px-2.5 py-1.5 text-xs text-[#B5A89F] hover:text-[#F8F5F2] cursor-pointer min-h-[36px]"
                              >
                                Falta
                              </button>
                              <button
                                type="button"
                                onClick={() => void onUpdateStatus(appt.id, 'cancelled')}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-950/40 cursor-pointer min-h-[36px]"
                              >
                                Cancelar
                              </button>
                            </>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {waReminder && appt.status !== 'completed' && appt.status !== 'cancelled' && (
                            <a
                              href={waReminder}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => void onMarkReminded(appt.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#5C3D2E] px-2.5 py-1.5 text-xs font-medium text-[#F3C3A3] hover:border-[#D88C63] min-h-[36px]"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-[#D88C63]" />
                              Lembrete
                            </a>
                          )}
                          {waReceipt && appt.status === 'completed' && (
                            <a
                              href={waReceipt}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#5C3D2E] px-2.5 py-1.5 text-xs font-medium text-[#F3C3A3] hover:border-[#D88C63] min-h-[36px]"
                            >
                              <Receipt className="w-3.5 h-3.5 text-[#D88C63]" />
                              Recibo
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditAppointment(appt)}
                            className="p-2 rounded-lg text-[#B5A89F] hover:text-[#F3C3A3] hover:bg-[#261F1B] cursor-pointer"
                            title="Editar / Reagendar"
                            aria-label="Editar"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {confirmDeleteId === appt.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                void onDeleteAppointment(appt.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium cursor-pointer"
                            >
                              Confirmar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(appt.id)}
                              className="p-2 rounded-lg text-[#8C583E] hover:text-rose-400 hover:bg-[#261F1B] cursor-pointer"
                              title="Excluir"
                              aria-label="Excluir"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right column: Free Time Slots Grid */}
          <div className="lg:col-span-5 copper-card rounded-[20px] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#5C3D2E]/50 pb-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#F8F5F2]">
                  Grade de Horários
                </h3>
                <p className="text-xs text-[#B5A89F]">
                  {profile.workStartTime} – {profile.workEndTime} · Toque para agendar
                </p>
              </div>
              {!daySchedule.closed && !daySchedule.allDayBlock && (
                <button
                  type="button"
                  onClick={() => void handleCopyFreeSlots()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#5C3D2E] bg-[#15110F] px-3 py-1.5 text-xs font-semibold text-[#F3C3A3] hover:border-[#D88C63] transition cursor-pointer shrink-0"
                  title="Copiar horários livres formatados para enviar no WhatsApp"
                >
                  {copiedSlots ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#D88C63]" />
                      <span>Copiar livres</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {daySchedule.closed ? (
              <p className="text-xs text-[#B5A89F] py-6 text-center">
                Dia configurado como fechado no perfil.
              </p>
            ) : daySchedule.allDayBlock ? (
              <p className="text-xs text-amber-300 py-6 text-center">
                Dia inteiro bloqueado{daySchedule.allDayBlock.reason ? `: ${daySchedule.allDayBlock.reason}` : '.'}
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 gap-2">
                {daySchedule.slots.map((slot) => {
                  if (slot.status === 'free') {
                    return (
                      <button
                        key={slot.timeStr}
                        type="button"
                        onClick={() => openNewAppointment(slot.timeStr)}
                        className="rounded-xl border border-[#5C3D2E] bg-[#15110F] py-2 px-2 text-center hover:border-[#D88C63] hover:bg-[#D88C63]/10 transition cursor-pointer min-h-[46px]"
                      >
                        <span className="block font-mono text-xs font-bold tabular-nums text-[#F8F5F2]">
                          {slot.timeStr}
                        </span>
                        <span className="block text-[10px] text-[#D88C63]">
                          Livre
                        </span>
                      </button>
                    );
                  }
                  if (slot.status === 'booked') {
                    return (
                      <button
                        key={slot.timeStr}
                        type="button"
                        onClick={() => slot.appointment && openEditAppointment(slot.appointment)}
                        className="rounded-xl border border-[#5C3D2E]/40 bg-[#261F1B] py-2 px-2 text-center cursor-pointer min-h-[46px]"
                        title={slot.appointment?.clientName}
                      >
                        <span className="block font-mono text-xs font-semibold tabular-nums text-[#B5A89F]">
                          {slot.timeStr}
                        </span>
                        <span className="block text-[10px] text-[#F3C3A3] truncate">
                          {slot.appointment?.clientName || 'Ocupado'}
                        </span>
                      </button>
                    );
                  }
                  return (
                    <div
                      key={slot.timeStr}
                      className="rounded-xl border border-dashed border-[#5C3D2E]/40 py-2 px-2 text-center opacity-55 min-h-[46px]"
                    >
                      <span className="block font-mono text-xs tabular-nums text-[#B5A89F]">
                        {slot.timeStr}
                      </span>
                      <span className="block text-[10px] text-[#8C583E]">
                        {slot.status === 'break' ? 'Intervalo' : 'Bloqueado'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Create / Edit Appointment */}
      {apptModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl copper-card p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F8F5F2]">
                {editingApptId ? 'Editar Agendamento' : 'Novo Agendamento'}
              </h3>
              <button
                type="button"
                onClick={() => setApptModalOpen(false)}
                className="p-2 rounded-lg text-[#B5A89F] hover:bg-[#261F1B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveApptSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">Data</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">Horário</label>
                  <input
                    type="time"
                    required
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#B5A89F]">
                    Cliente
                  </label>
                  <button
                    type="button"
                    onClick={() => setAddingQuickClient(!addingQuickClient)}
                    className="text-xs font-semibold text-[#D88C63] hover:text-[#F3C3A3] cursor-pointer"
                  >
                    {addingQuickClient ? 'Selecionar existente' : '+ Cadastro rápido'}
                  </button>
                </div>

                {addingQuickClient ? (
                  <div className="rounded-xl border border-[#5C3D2E] p-3 space-y-2 bg-[#120F0E]">
                    <input
                      type="text"
                      placeholder="Nome do(a) cliente"
                      value={quickClientName}
                      onChange={(e) => setQuickClientName(e.target.value)}
                      className="w-full rounded-lg border border-[#5C3D2E] bg-[#1E1916] px-3 py-2 text-sm text-[#F8F5F2]"
                    />
                    <div className="flex gap-2">
                      <input
                        type="tel"
                        inputMode="tel"
                        maxLength={15}
                        placeholder="(61) 99999-9999"
                        value={quickClientWhatsapp}
                        onChange={(e) => setQuickClientWhatsapp(formatBrazilPhone(e.target.value))}
                        className="flex-1 rounded-lg border border-[#5C3D2E] bg-[#1E1916] px-3 py-2 text-sm text-[#F8F5F2] font-mono tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => void handleQuickSaveClient()}
                        className="copper-btn-primary rounded-lg px-3 py-2 text-xs font-bold cursor-pointer"
                      >
                        Salvar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={formClientId}
                      onChange={(e) => handleSelectClient(e.target.value)}
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                    >
                      <option value="">Selecionar cadastrado...</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.vip ? '(VIP)' : ''}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="Ou digite o nome"
                      value={formClientName}
                      onChange={(e) => setFormClientName(e.target.value)}
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                    />
                    <input
                      type="tel"
                      inputMode="tel"
                      maxLength={15}
                      placeholder="(61) 99999-9999"
                      value={formClientWhatsapp}
                      onChange={(e) => setFormClientWhatsapp(formatBrazilPhone(e.target.value))}
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] font-mono tabular-nums"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#B5A89F]">
                  Serviços / Procedimentos
                </label>
                {services.length > 0 && (
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-[#5C3D2E] bg-[#120F0E] divide-y divide-[#5C3D2E]/40">
                    {services.map((srv) => {
                      const checked = formServiceIds.includes(srv.id);
                      return (
                        <label
                          key={srv.id}
                          className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs hover:bg-[#1E1916] cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleService(srv.id)}
                              className="accent-[#D88C63]"
                            />
                            <span className="font-medium text-[#F8F5F2] truncate">{srv.name}</span>
                            <span className="text-[#8C583E]">·</span>
                            <span className="text-[#B5A89F] tabular-nums">{srv.durationMinutes} min</span>
                          </div>
                          <span className="font-mono font-semibold tabular-nums text-[#F3C3A3] shrink-0">
                            {formatCurrency(srv.price)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
                <input
                  type="text"
                  placeholder="Descrição do serviço (ex: Manicure, Pedicure, Alongamento em Gel)"
                  value={formCustomServiceName}
                  onChange={(e) => setFormCustomServiceName(e.target.value)}
                  className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                />
              </div>

              {selectedFormClient && (selectedFormClient.allergies || selectedFormClient.nailShape || selectedFormClient.favoriteColors || (selectedFormClient.packageCredits || 0) > 0) && (
                <div className="rounded-xl border border-[#5C3D2E] bg-[#120F0E] p-3 space-y-1 text-xs">
                  {selectedFormClient.allergies && (
                    <p className="flex items-center gap-1.5 text-amber-300 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                      <span>Alergia / Atenção: {selectedFormClient.allergies}</span>
                    </p>
                  )}
                  {(selectedFormClient.nailShape || selectedFormClient.favoriteColors) && (
                    <p className="text-[#B5A89F]">
                      {selectedFormClient.nailShape ? `Formato: ${selectedFormClient.nailShape}` : ''}
                      {selectedFormClient.nailShape && selectedFormClient.favoriteColors ? ' · ' : ''}
                      {selectedFormClient.favoriteColors ? `Esmaltes: ${selectedFormClient.favoriteColors}` : ''}
                    </p>
                  )}
                  {(selectedFormClient.packageCredits || 0) > 0 && (
                    <p className="flex items-center gap-1.5 text-[#F3C3A3] font-medium">
                      <Package className="w-3.5 h-3.5 text-[#D88C63]" />
                      <span>
                        Pacote ativo: {selectedFormClient.packageCredits} {selectedFormClient.packageCredits === 1 ? 'sessão restante' : 'sessões restantes'}
                        {selectedFormClient.packageLabel ? ` (${selectedFormClient.packageLabel})` : ''}
                      </span>
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">Valor (R$)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={formPrice}
                    onChange={(e) => setFormPrice(formatMoneyTyping(e.target.value))}
                    onBlur={() => setFormPrice((prev) => (prev.trim() ? formatMoneyInput(prev) : ''))}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">Sinal Pago (R$)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0,00"
                    value={formDeposit}
                    onChange={(e) => setFormDeposit(formatMoneyTyping(e.target.value))}
                    onBlur={() => setFormDeposit((prev) => (prev.trim() ? formatMoneyInput(prev) : ''))}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F3C3A3] font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">Duração (min)</label>
                  <input
                    type="number"
                    min="5"
                    step="5"
                    value={formDuration}
                    onChange={(e) => setFormDuration(e.target.value)}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">Profissional</label>
                  <select
                    value={formProfId}
                    onChange={(e) => setFormProfId(e.target.value)}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                  >
                    <option value="">Sem profissional</option>
                    {professionals.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {parseMoneyInput(formDeposit) > 0 && (
                <p className="text-xs text-[#F3C3A3] tabular-nums">
                  Sinal será lançado no Caixa hoje · Restante no atendimento:{' '}
                  <strong>
                    {formatCurrency(
                      Math.max(
                        0,
                        parseMoneyInput(formPrice) - parseMoneyInput(formDeposit),
                      ),
                    )}
                  </strong>
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">Estado</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as AppointmentStatus)}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                  >
                    <option value="scheduled">Aguardando</option>
                    <option value="confirmed">Confirmado</option>
                    <option value="completed">Pago / Concluído</option>
                    <option value="cancelled">Cancelado</option>
                    <option value="no_show">Falta</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">Pagamento</label>
                  <select
                    value={formPaymentMethod}
                    onChange={(e) => setFormPaymentMethod(e.target.value)}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {!editingApptId && (
                <div className="rounded-xl border border-[#5C3D2E] bg-[#120F0E] p-3 space-y-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-[#F8F5F2] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isRecurringAppt}
                      onChange={(e) => setIsRecurringAppt(e.target.checked)}
                      className="accent-[#D88C63]"
                    />
                    <Repeat className="w-3.5 h-3.5 text-[#D88C63]" />
                    <span>Repetir agendamento (cliente fixa / manutenção)</span>
                  </label>
                  {isRecurringAppt && (
                    <div className="grid grid-cols-2 gap-3">
                      <select
                        value={recurApptFreq}
                        onChange={(e) =>
                          setRecurApptFreq(e.target.value as 'weekly' | 'biweekly' | 'monthly')
                        }
                        className="rounded-lg border border-[#5C3D2E] bg-[#1E1916] px-3 py-2 text-xs text-[#F8F5F2]"
                      >
                        <option value="weekly">Semanal (7 dias)</option>
                        <option value="biweekly">Quinzenal (14 dias)</option>
                        <option value="monthly">Mensal</option>
                      </select>
                      <input
                        type="number"
                        min="2"
                        max="12"
                        value={recurApptCount}
                        onChange={(e) => setRecurApptCount(e.target.value)}
                        placeholder="Qtd. sessões"
                        className="rounded-lg border border-[#5C3D2E] bg-[#1E1916] px-3 py-2 text-xs text-[#F8F5F2] font-mono tabular-nums"
                      />
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#B5A89F] mb-1">Observações</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Detalhes do atendimento, cor escolhida..."
                  className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-sm text-[#F8F5F2]"
                />
              </div>

              {modalConflicts.length > 0 && (
                <div className="rounded-xl border border-amber-500/50 bg-amber-950/35 p-3 space-y-2 text-xs">
                  <div className="flex items-start gap-2 text-amber-300 font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                    <div className="space-y-1">
                      {modalConflicts.map((c, idx) => (
                        <p key={idx}>{c.message}</p>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-amber-200 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={allowConflictOverride}
                      onChange={(e) => setAllowConflictOverride(e.target.checked)}
                      className="accent-[#D88C63]"
                    />
                    <span>Confirmar encaixe mesmo com conflito</span>
                  </label>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApptModalOpen(false)}
                  className="rounded-xl border border-[#5C3D2E] px-4 py-2.5 text-xs font-medium text-[#B5A89F] hover:text-[#F8F5F2] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingAppt || (modalConflicts.length > 0 && !allowConflictOverride)}
                  className="copper-btn-primary rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  {savingAppt ? 'Salvando...' : 'Salvar Agendamento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Complete & Auto Cash Entry / Fiado / Package */}
      {completingAppt && (() => {
        const linkedClient = findClientForAppt(completingAppt);
        const hasPackageCredits = (linkedClient?.packageCredits || 0) > 0;
        const deposit = Number(completingAppt.depositAmount || 0);
        const remaining = Math.max(0, Number(completingAppt.price || 0) - deposit);

        return (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
            <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl copper-card p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-[#F8F5F2]">
                Concluir Atendimento
              </h3>
              <div className="rounded-xl border border-[#5C3D2E]/60 bg-[#120F0E] p-3 text-xs space-y-1">
                <p className="text-[#F8F5F2] font-semibold">
                  {completingAppt.clientName} — {completingAppt.serviceName}
                </p>
                <p className="text-[#B5A89F] tabular-nums">
                  Valor total: <strong className="text-[#F8F5F2]">{formatCurrency(completingAppt.price)}</strong>
                  {deposit > 0 && ` · Sinal pago: ${formatCurrency(deposit)}`}
                </p>
                <p className="text-[#F3C3A3] font-mono font-bold tabular-nums">
                  Restante a acertar: {formatCurrency(remaining)}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setCompleteMode('paid')}
                  className={`text-left rounded-xl border p-3 text-xs transition cursor-pointer ${
                    completeMode === 'paid'
                      ? 'border-[#D88C63] bg-[#D88C63]/15 text-[#F8F5F2]'
                      : 'border-[#5C3D2E] bg-[#120F0E] text-[#B5A89F]'
                  }`}
                >
                  <p className="font-bold">Receber agora (Lançar no Caixa)</p>
                  <p className="text-[11px] opacity-80">
                    Registra {formatCurrency(remaining)} no Caixa automaticamente
                    {completingAppt.professionalName ? ` com comissão de ${completingAppt.professionalName}` : ''}.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setCompleteMode('pending')}
                  className={`text-left rounded-xl border p-3 text-xs transition cursor-pointer ${
                    completeMode === 'pending'
                      ? 'border-amber-500 bg-amber-950/30 text-amber-200'
                      : 'border-[#5C3D2E] bg-[#120F0E] text-[#B5A89F]'
                  }`}
                >
                  <p className="font-bold">Pagamento Pendente (Fiado)</p>
                  <p className="text-[11px] opacity-80">
                    Conclui o serviço e envia para a lista de cobranças em aberto no Caixa.
                  </p>
                </button>

                {hasPackageCredits && linkedClient && (
                  <button
                    type="button"
                    onClick={() => setCompleteMode('package')}
                    className={`text-left rounded-xl border p-3 text-xs transition cursor-pointer ${
                      completeMode === 'package'
                        ? 'border-[#D88C63] bg-[#D88C63]/15 text-[#F3C3A3]'
                        : 'border-[#5C3D2E] bg-[#120F0E] text-[#B5A89F]'
                    }`}
                  >
                    <p className="font-bold">
                      Abater do Pacote ({linkedClient.packageCredits}{' '}
                      {linkedClient.packageCredits === 1 ? 'sessão disponível' : 'sessões disponíveis'})
                    </p>
                    <p className="text-[11px] opacity-80">
                      Desconta 1 crédito do pacote da cliente sem cobrar novamente no Caixa.
                    </p>
                  </button>
                )}
              </div>

              {completeMode === 'paid' && (
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                    Forma de Pagamento
                  </label>
                  <select
                    value={completePaymentMethod}
                    onChange={(e) => setCompletePaymentMethod(e.target.value)}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCompletingAppt(null)}
                  className="rounded-xl border border-[#5C3D2E] px-4 py-2.5 text-xs font-medium text-[#B5A89F] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = completingAppt;
                    setCompletingAppt(null);
                    void onCompleteWithCash(target, completePaymentMethod, completeMode);
                  }}
                  className="copper-btn-primary rounded-xl px-5 py-2.5 text-xs font-bold cursor-pointer"
                >
                  Confirmar Conclusão
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal: Settle Pending Fiado Payment */}
      {settlingAppt && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl copper-card p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#F8F5F2]">
              Receber Pagamento em Aberto
            </h3>
            <p className="text-xs text-[#B5A89F]">
              Dar baixa no valor restante de{' '}
              <strong className="font-mono text-[#F3C3A3]">
                {formatCurrency(
                  Math.max(0, Number(settlingAppt.price || 0) - Number(settlingAppt.depositAmount || 0)),
                )}
              </strong>{' '}
              de <strong>{settlingAppt.clientName}</strong> e lançar no Caixa de hoje.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                Forma de Pagamento
              </label>
              <select
                value={settleMethod}
                onChange={(e) => setSettleMethod(e.target.value)}
                className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSettlingAppt(null)}
                className="rounded-xl border border-[#5C3D2E] px-4 py-2.5 text-xs font-medium text-[#B5A89F] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = settlingAppt;
                  setSettlingAppt(null);
                  void onSettlePending(target, settleMethod);
                }}
                className="copper-btn-primary rounded-xl px-5 py-2.5 text-xs font-bold cursor-pointer"
              >
                Confirmar Baixa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Schedule Block */}
      {blockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl copper-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F8F5F2]">
                Bloquear Horário / Folga
              </h3>
              <button
                type="button"
                onClick={() => setBlockModalOpen(false)}
                className="p-2 rounded-lg text-[#B5A89F] hover:bg-[#261F1B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBlockSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#B5A89F] mb-1">Data</label>
                <input
                  type="date"
                  required
                  value={blockDate}
                  onChange={(e) => setBlockDate(e.target.value)}
                  className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] tabular-nums"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-[#F8F5F2] cursor-pointer">
                <input
                  type="checkbox"
                  checked={blockAllDay}
                  onChange={(e) => setBlockAllDay(e.target.checked)}
                  className="accent-[#D88C63]"
                />
                <span>Bloquear o dia inteiro</span>
              </label>

              {!blockAllDay && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">Início</label>
                    <input
                      type="time"
                      required
                      value={blockStart}
                      onChange={(e) => setBlockStart(e.target.value)}
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">Fim</label>
                    <input
                      type="time"
                      required
                      value={blockEnd}
                      onChange={(e) => setBlockEnd(e.target.value)}
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] tabular-nums"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                  Motivo (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Almoço, compromisso pessoal..."
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBlockModalOpen(false)}
                  className="rounded-xl border border-[#5C3D2E] px-4 py-2.5 text-xs font-medium text-[#B5A89F] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="copper-btn-primary rounded-xl px-5 py-2.5 text-xs font-bold cursor-pointer"
                >
                  Salvar Bloqueio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
