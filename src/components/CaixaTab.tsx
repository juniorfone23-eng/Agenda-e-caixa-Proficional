import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Edit3,
  MessageCircle,
  Plus,
  Printer,
  Repeat,
  Search,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  CASH_EXPENSE_CATEGORIES,
  CASH_INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type AccentPalette,
  type Appointment,
  type CashEntry,
  type CashEntryType,
  type Professional,
  type StudioProfile,
} from '../types';
import {
  addDaysIso,
  buildPendingChargeMessage,
  buildWhatsAppLink,
  exportCashEntriesCsv,
  formatCurrency,
  formatDateBr,
  formatMoneyInput,
  formatMoneyTyping,
  getMonthRange,
  getWeekDates,
  parseMoneyInput,
  todayIso,
} from '../utils/format';

interface Props {
  profile: StudioProfile;
  accent: AccentPalette;
  cashEntries: CashEntry[];
  appointments: Appointment[];
  professionals: Professional[];
  onSaveCashEntry: (entry: Omit<CashEntry, 'id'> & { id?: string }) => Promise<void>;
  onCreateRecurring: (
    base: Omit<CashEntry, 'id'>,
    frequency: 'weekly' | 'monthly',
    occurrences: number,
  ) => Promise<void>;
  onDeleteCashEntry: (id: string) => Promise<void>;
  onSettlePending: (appt: Appointment, paymentMethod: string) => Promise<void>;
}

type PeriodPreset = 'today' | 'week' | 'month' | 'all' | 'custom';

export const CaixaTab: React.FC<Props> = ({
  profile,
  accent,
  cashEntries,
  appointments,
  professionals,
  onSaveCashEntry,
  onCreateRecurring,
  onDeleteCashEntry,
  onSettlePending,
}) => {
  const today = todayIso();
  const [period, setPeriod] = useState<PeriodPreset>('month');
  const [customStart, setCustomStart] = useState(getMonthRange(today).start);
  const [customEnd, setCustomEnd] = useState(getMonthRange(today).end);
  const [profFilter, setProfFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [search, setSearch] = useState('');
  const [breakdownMode, setBreakdownMode] = useState<'payment' | 'expense_cat'>('payment');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [formType, setFormType] = useState<CashEntryType>('income');
  const [formCategory, setFormCategory] = useState<string>(CASH_INCOME_CATEGORIES[0]);
  const [formDesc, setFormDesc] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formDate, setFormDate] = useState(today);
  const [formPayment, setFormPayment] = useState('Pix');
  const [formProfId, setFormProfId] = useState('');
  const [formCommission, setFormCommission] = useState('0');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurFreq, setRecurFreq] = useState<'weekly' | 'monthly'>('monthly');
  const [recurCount, setRecurCount] = useState('3');

  const [settlingAppt, setSettlingAppt] = useState<Appointment | null>(null);
  const [settleMethod, setSettleMethod] = useState('Pix');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const dateBounds = useMemo(() => {
    if (period === 'today') return { start: today, end: today };
    if (period === 'week') {
      const week = getWeekDates(today);
      return { start: week[0], end: week[6] };
    }
    if (period === 'month') return getMonthRange(today);
    if (period === 'custom') return { start: customStart, end: customEnd };
    return { start: '0000-01-01', end: '9999-12-31' };
  }, [period, today, customStart, customEnd]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cashEntries
      .filter((e) => {
        if (e.dateIso < dateBounds.start || e.dateIso > dateBounds.end) return false;
        if (profFilter !== 'all' && e.professionalId !== profFilter) return false;
        if (typeFilter !== 'all' && e.type !== typeFilter) return false;
        if (q) {
          return (
            e.description.toLowerCase().includes(q) ||
            e.paymentMethod.toLowerCase().includes(q) ||
            (e.category || '').toLowerCase().includes(q) ||
            e.professionalName.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  }, [cashEntries, dateBounds, profFilter, typeFilter, search]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let commissions = 0;
    for (const e of filteredEntries) {
      if (e.type === 'income') {
        income += e.amount;
        commissions += e.commissionAmount || 0;
      } else {
        expense += e.amount;
      }
    }
    return {
      income,
      expense,
      net: income - expense,
      commissions,
    };
  }, [filteredEntries]);

  const fiadoAppointments = useMemo(() => {
    return appointments
      .filter((a) => a.status === 'completed' && a.paymentPending)
      .sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  }, [appointments]);

  // "Caixa do Mês" + % variation + Monthly Goal + "A Receber / Pendente" (Future + Fiado)
  const monthSummary = useMemo(() => {
    const curMonthRange = getMonthRange(today);
    const [y, m] = today.split('-').map(Number);
    const prevDate = new Date(y, (m || 1) - 2, 1);
    const prevStart = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-01`;
    const prevEndDate = new Date(prevDate.getFullYear(), prevDate.getMonth() + 1, 0);
    const prevEnd = `${prevEndDate.getFullYear()}-${String(prevEndDate.getMonth() + 1).padStart(2, '0')}-${String(prevEndDate.getDate()).padStart(2, '0')}`;

    let curMonthIncome = 0;
    let curMonthNet = 0;
    let prevMonthNet = 0;

    for (const e of cashEntries) {
      if (e.dateIso >= curMonthRange.start && e.dateIso <= curMonthRange.end) {
        if (e.type === 'income') curMonthIncome += e.amount;
        curMonthNet += e.type === 'income' ? e.amount : -e.amount;
      } else if (e.dateIso >= prevStart && e.dateIso <= prevEnd) {
        prevMonthNet += e.type === 'income' ? e.amount : -e.amount;
      }
    }

    const variationPct =
      prevMonthNet > 0
        ? ((curMonthNet - prevMonthNet) / prevMonthNet) * 100
        : curMonthNet > 0
          ? 100
          : 0;

    const futureReceivables = appointments
      .filter((a) => a.status === 'scheduled' || a.status === 'confirmed')
      .reduce(
        (acc, a) => acc + Math.max(0, (a.price || 0) - (a.depositAmount || 0)),
        0,
      );

    const futureCount = appointments.filter(
      (a) => a.status === 'scheduled' || a.status === 'confirmed',
    ).length;

    const fiadoReceivables = fiadoAppointments.reduce(
      (acc, a) => acc + Math.max(0, (a.price || 0) - (a.depositAmount || 0)),
      0,
    );

    const goal = Math.max(0, Number(profile.monthlyGoal) || 0);
    const goalPct = goal > 0 ? Math.min(100, (curMonthIncome / goal) * 100) : 0;

    return {
      curMonthIncome,
      curMonthNet,
      variationPct,
      futureReceivables,
      futureCount,
      fiadoReceivables,
      fiadoCount: fiadoAppointments.length,
      totalPending: futureReceivables + fiadoReceivables,
      goal,
      goalPct,
    };
  }, [cashEntries, appointments, fiadoAppointments, today, profile.monthlyGoal]);

  // Realistic 10-day Income vs Expense & Net Balance series
  const evolutionSeries = useMemo(() => {
    const anchorEnd = period === 'today' ? today : dateBounds.end > today ? today : dateBounds.end;
    const days: string[] = [];
    for (let i = 9; i >= 0; i--) {
      days.push(addDaysIso(anchorEnd, -i));
    }
    let periodNet10 = 0;
    const points = days.map((iso) => {
      let income = 0;
      let expense = 0;
      for (const e of cashEntries) {
        if (e.dateIso === iso) {
          if (e.type === 'income') income += e.amount;
          else expense += e.amount;
        }
      }
      periodNet10 += income - expense;
      return {
        dateIso: iso,
        label: `${iso.slice(8, 10)}/${iso.slice(5, 7)}`,
        income,
        expense,
        net: income - expense,
      };
    });
    const maxVal = Math.max(100, ...points.map((p) => Math.max(p.income, p.expense)));
    return { points, maxVal, periodNet10 };
  }, [cashEntries, period, today, dateBounds.end]);

  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    let maxVal = 0;
    for (const e of filteredEntries) {
      if (e.type !== 'income') continue;
      const key = e.paymentMethod || 'Outro';
      const next = (map.get(key) || 0) + e.amount;
      map.set(key, next);
      if (next > maxVal) maxVal = next;
    }
    return {
      items: Array.from(map.entries()).sort((a, b) => b[1] - a[1]),
      maxVal: maxVal || 1,
    };
  }, [filteredEntries]);

  const expenseCategoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    let maxVal = 0;
    for (const e of filteredEntries) {
      if (e.type !== 'expense') continue;
      const key = e.category || 'Sem categoria';
      const next = (map.get(key) || 0) + e.amount;
      map.set(key, next);
      if (next > maxVal) maxVal = next;
    }
    return {
      items: Array.from(map.entries()).sort((a, b) => b[1] - a[1]),
      maxVal: maxVal || 1,
    };
  }, [filteredEntries]);

  const openNew = (defaultType: CashEntryType = 'income') => {
    setEditingId(undefined);
    setFormType(defaultType);
    setFormCategory(
      defaultType === 'income' ? CASH_INCOME_CATEGORIES[0] : CASH_EXPENSE_CATEGORIES[0],
    );
    setFormDesc('');
    setFormAmount('');
    setFormDate(today);
    setFormPayment('Pix');
    setFormProfId('');
    setFormCommission('');
    setIsRecurring(false);
    setRecurFreq('monthly');
    setRecurCount('3');
    setModalOpen(true);
  };

  const openEdit = (entry: CashEntry) => {
    setEditingId(entry.id);
    setFormType(entry.type);
    setFormCategory(
      entry.category ||
        (entry.type === 'income' ? CASH_INCOME_CATEGORIES[0] : CASH_EXPENSE_CATEGORIES[0]),
    );
    setFormDesc(entry.description);
    setFormAmount(formatMoneyInput(entry.amount, true));
    setFormDate(entry.dateIso);
    setFormPayment(entry.paymentMethod || 'Pix');
    setFormProfId(entry.professionalId || '');
    setFormCommission(formatMoneyInput(entry.commissionAmount || 0, true));
    setIsRecurring(false);
    setModalOpen(true);
  };

  const handleAmountOrProfChange = (nextAmountStr: string, nextProfId: string) => {
    const cleanAmount = formatMoneyTyping(nextAmountStr);
    setFormAmount(cleanAmount);
    setFormProfId(nextProfId);
    const prof = professionals.find((p) => p.id === nextProfId);
    const val = parseMoneyInput(cleanAmount);
    if (prof && formType === 'income') {
      const calc = (val * prof.commissionPercent) / 100;
      setFormCommission(formatMoneyInput(calc, true));
    } else if (!nextProfId) {
      setFormCommission('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseMoneyInput(formAmount);
    if (!formDesc.trim() || amountNum <= 0) return;

    const prof = professionals.find((p) => p.id === formProfId);
    const base: Omit<CashEntry, 'id'> = {
      type: formType,
      category: formCategory,
      description: formDesc.trim(),
      amount: amountNum,
      dateIso: formDate,
      paymentMethod: formPayment,
      appointmentId: '',
      professionalId: prof?.id || '',
      professionalName: prof?.name || '',
      commissionAmount: formType === 'income' ? parseMoneyInput(formCommission) : 0,
    };

    if (!editingId && isRecurring) {
      await onCreateRecurring(base, recurFreq, Number(recurCount) || 2);
    } else {
      await onSaveCashEntry({ id: editingId, ...base });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Print-only Header */}
      <div className="hidden print-only border-b border-slate-300 pb-4 mb-4">
        <h1 className="text-xl font-bold">{profile.title} — Extrato de Caixa</h1>
        <p className="text-xs text-slate-600">
          Período: {period === 'all' ? 'Todo o histórico' : `${formatDateBr(dateBounds.start)} a ${formatDateBr(dateBounds.end)}`}
        </p>
      </div>

      {/* Featured Top Financial Cards: Caixa do Mês + A Receber / Pendente */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="copper-card rounded-[20px] p-5 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#B5A89F]">Caixa do Mês (Saldo Líquido)</p>
              <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#F8F5F2]">
                {formatCurrency(monthSummary.curMonthNet)}
              </p>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F3C3A3]">
                <TrendingUp className="w-3.5 h-3.5 text-[#D88C63]" />
                <span className="tabular-nums">
                  {monthSummary.variationPct >= 0 ? '+' : ''}
                  {monthSummary.variationPct.toFixed(1)}% vs mês anterior
                </span>
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl border border-[#5C3D2E] bg-[#120F0E] flex items-center justify-center shrink-0">
              <TrendingUp className="w-6 h-6 text-[#D88C63]" />
            </div>
          </div>

          {monthSummary.goal > 0 && (
            <div className="pt-2 border-t border-[#5C3D2E]/50 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-[#B5A89F]">
                  <Target className="w-3.5 h-3.5 text-[#D88C63]" />
                  Meta de faturamento: <strong className="text-[#F8F5F2] font-mono tabular-nums">{formatCurrency(monthSummary.goal)}</strong>
                </span>
                <span className="font-mono font-bold tabular-nums text-[#F3C3A3]">
                  {monthSummary.goalPct.toFixed(0)}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#120F0E] overflow-hidden border border-[#5C3D2E]/50">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${monthSummary.goalPct}%`,
                    background: 'linear-gradient(90deg, #B87350 0%, #D88C63 60%, #F3C3A3 100%)',
                  }}
                />
              </div>
              <p className="text-[11px] text-[#B5A89F] tabular-nums">
                {monthSummary.curMonthIncome >= monthSummary.goal
                  ? 'Meta do mês atingida!'
                  : `Faltam ${formatCurrency(monthSummary.goal - monthSummary.curMonthIncome)} em entradas este mês.`}
              </p>
            </div>
          )}
        </div>

        <div className="copper-card rounded-[20px] p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#B5A89F]">A Receber / Pendente</p>
            <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#F3C3A3]">
              {formatCurrency(monthSummary.totalPending)}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#B5A89F] tabular-nums">
              <span>
                Agendado: {formatCurrency(monthSummary.futureReceivables)} ({monthSummary.futureCount})
              </span>
              {monthSummary.fiadoCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-semibold">
                    Fiado: {formatCurrency(monthSummary.fiadoReceivables)} ({monthSummary.fiadoCount})
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl border border-[#5C3D2E] bg-[#120F0E] flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6 text-[#B87350]" />
          </div>
        </div>
      </div>

      {/* Fiado / Open Pending Collections */}
      {fiadoAppointments.length > 0 && (
        <div className="copper-card rounded-[20px] p-4 space-y-3 border-amber-500/40 no-print">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-amber-300">
              Cobranças em Aberto (Fiado · {fiadoAppointments.length})
            </h3>
            <span className="font-mono text-xs font-bold tabular-nums text-amber-200">
              Total: {formatCurrency(monthSummary.fiadoReceivables)}
            </span>
          </div>
          <div className="divide-y divide-[#5C3D2E]/40 max-h-60 overflow-y-auto">
            {fiadoAppointments.map((appt) => {
              const owed = Math.max(0, Number(appt.price || 0) - Number(appt.depositAmount || 0));
              const waCharge = buildWhatsAppLink(
                appt.clientWhatsapp,
                buildPendingChargeMessage(
                  appt.clientName,
                  owed,
                  profile.title,
                  appt.serviceName,
                  appt.dateIso,
                  profile.pixKey,
                ),
              );
              return (
                <div
                  key={appt.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#F8F5F2] truncate">
                      {appt.clientName} — <span className="text-[#B5A89F] font-normal">{appt.serviceName}</span>
                    </p>
                    <p className="text-[#B5A89F] tabular-nums">
                      Atendimento em {formatDateBr(appt.dateIso)}
                      {appt.professionalName ? ` · ${appt.professionalName}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold tabular-nums text-amber-300">
                      {formatCurrency(owed)}
                    </span>
                    {waCharge && (
                      <a
                        href={waCharge}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-950/30"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Cobrar
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSettlingAppt(appt);
                        setSettleMethod('Pix');
                      }}
                      className="copper-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Dar Baixa
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Period Filter & Actions */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-[#5C3D2E] bg-[#1E1916] p-1">
            {(
              [
                ['today', 'Hoje'],
                ['week', 'Semana'],
                ['month', 'Mês'],
                ['all', 'Tudo'],
                ['custom', 'Personalizado'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
                  period === key
                    ? 'bg-[#D88C63]/20 text-[#F3C3A3] border border-[#D88C63]/40'
                    : 'text-[#B5A89F] hover:text-[#F8F5F2]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {period === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3 py-2 text-xs text-[#F8F5F2] tabular-nums"
              />
              <span className="text-xs text-[#B5A89F]">até</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3 py-2 text-xs text-[#F8F5F2] tabular-nums"
              />
            </div>
          )}

          {professionals.length > 0 && (
            <select
              value={profFilter}
              onChange={(e) => setProfFilter(e.target.value)}
              className="rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3 py-2 text-xs font-medium text-[#F8F5F2] min-h-[40px]"
            >
              <option value="all">Toda a equipe</option>
              {professionals.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportCashEntriesCsv(filteredEntries, `caixa-${today}.csv`)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3.5 py-2 text-xs font-medium text-[#F3C3A3] hover:border-[#D88C63] cursor-pointer min-h-[40px]"
          >
            <Download className="w-4 h-4 text-[#D88C63]" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3.5 py-2 text-xs font-medium text-[#F3C3A3] hover:border-[#D88C63] cursor-pointer min-h-[40px]"
          >
            <Printer className="w-4 h-4 text-[#D88C63]" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => openNew('expense')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-[#1E1916] px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-950/40 cursor-pointer min-h-[40px]"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Saída</span>
          </button>
          <button
            type="button"
            onClick={() => openNew('income')}
            style={{ background: `linear-gradient(135deg, ${accent.primary} 0%, ${accent.hover} 100%)` }}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-[#120F0E] hover:brightness-105 cursor-pointer min-h-[40px] shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Lançamento</span>
          </button>
        </div>
      </div>

      {/* Period Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="copper-card rounded-2xl p-4 space-y-1">
          <p className="text-xs text-[#B5A89F]">Entradas no período</p>
          <p className="font-mono text-lg font-bold tabular-nums text-emerald-400">
            {formatCurrency(totals.income)}
          </p>
        </div>
        <div className="copper-card rounded-2xl p-4 space-y-1">
          <p className="text-xs text-[#B5A89F]">Saídas no período</p>
          <p className="font-mono text-lg font-bold tabular-nums text-rose-400">
            {formatCurrency(totals.expense)}
          </p>
        </div>
        <div className="copper-card rounded-2xl p-4 space-y-1">
          <p className="text-xs text-[#B5A89F]">Saldo do período</p>
          <p className="font-mono text-lg font-bold tabular-nums text-[#F8F5F2]">
            {formatCurrency(totals.net)}
          </p>
        </div>
        <div className="copper-card rounded-2xl p-4 space-y-1">
          <p className="text-xs text-[#B5A89F]">Comissões</p>
          <p className="font-mono text-lg font-bold tabular-nums text-[#F3C3A3]">
            {formatCurrency(totals.commissions)}
          </p>
        </div>
      </div>

      {/* Realistic Income vs Expense Chart & Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 no-print">
        <div className="lg:col-span-7 copper-card rounded-[20px] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#F8F5F2]">
                Entradas × Saídas (últimos 10 dias)
              </h3>
              <p className="text-xs text-[#B5A89F]">Saldo líquido real dos últimos 10 dias</p>
            </div>
            <span
              className={`font-mono text-xs font-bold tabular-nums ${
                evolutionSeries.periodNet10 >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {evolutionSeries.periodNet10 >= 0 ? '+' : ''}
              {formatCurrency(evolutionSeries.periodNet10)}
            </span>
          </div>

          <div className="grid grid-cols-10 gap-1.5 sm:gap-2 items-end h-40 pt-2">
            {evolutionSeries.points.map((pt) => {
              const incH = Math.round((pt.income / evolutionSeries.maxVal) * 100);
              const expH = Math.round((pt.expense / evolutionSeries.maxVal) * 100);
              return (
                <div key={pt.dateIso} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <div className="w-full flex items-end justify-center gap-0.5 sm:gap-1 h-28">
                    <div
                      className="w-2.5 sm:w-3.5 rounded-t transition-all"
                      style={{
                        height: `${Math.max(pt.income > 0 ? 8 : 3, incH)}%`,
                        background: 'linear-gradient(180deg, #F3C3A3 0%, #D88C63 100%)',
                      }}
                      title={`${pt.label} · Entradas: ${formatCurrency(pt.income)}`}
                    />
                    <div
                      className="w-2.5 sm:w-3.5 rounded-t bg-rose-500/75 transition-all"
                      style={{
                        height: `${Math.max(pt.expense > 0 ? 8 : 3, expH)}%`,
                      }}
                      title={`${pt.label} · Saídas: ${formatCurrency(pt.expense)}`}
                    />
                  </div>
                  <span className="text-[10px] text-[#B5A89F] tabular-nums">{pt.label}</span>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-4 text-[11px] text-[#B5A89F]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#D88C63]" />
              Entradas
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500/75" />
              Saídas
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 copper-card rounded-[20px] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#F8F5F2]">
              {breakdownMode === 'payment' ? 'Por Pagamento' : 'Saídas por Categoria'}
            </h3>
            <div className="inline-flex rounded-lg border border-[#5C3D2E] bg-[#120F0E] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setBreakdownMode('payment')}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  breakdownMode === 'payment' ? 'bg-[#D88C63]/20 text-[#F3C3A3]' : 'text-[#B5A89F]'
                }`}
              >
                Pagamentos
              </button>
              <button
                type="button"
                onClick={() => setBreakdownMode('expense_cat')}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  breakdownMode === 'expense_cat' ? 'bg-[#D88C63]/20 text-[#F3C3A3]' : 'text-[#B5A89F]'
                }`}
              >
                Despesas
              </button>
            </div>
          </div>

          {(() => {
            const activeData =
              breakdownMode === 'payment' ? paymentBreakdown : expenseCategoryBreakdown;
            if (activeData.items.length === 0) {
              return (
                <p className="text-xs text-[#B5A89F] py-8 text-center">
                  {breakdownMode === 'payment'
                    ? 'Nenhuma entrada registrada no período.'
                    : 'Nenhuma saída registrada no período.'}
                </p>
              );
            }
            return (
              <div className="space-y-3">
                {activeData.items.map(([label, val]) => {
                  const pct = Math.round((val / activeData.maxVal) * 100);
                  return (
                    <div key={label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#F8F5F2] truncate">{label}</span>
                        <span className="font-mono font-semibold tabular-nums text-[#F3C3A3]">
                          {formatCurrency(val)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#120F0E] overflow-hidden border border-[#5C3D2E]/40">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            background:
                              breakdownMode === 'payment'
                                ? 'linear-gradient(90deg, #B87350 0%, #D88C63 60%, #F3C3A3 100%)'
                                : 'linear-gradient(90deg, #BE123C 0%, #F43F5E 100%)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Ledger */}
      <div className="copper-card rounded-[20px] overflow-hidden">
        <div className="p-4 border-b border-[#5C3D2E]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-sm font-semibold text-[#F8F5F2]">
              Extrato de Lançamentos
            </h3>
            <span className="text-xs text-[#B5A89F] tabular-nums">({filteredEntries.length})</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#B5A89F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filtrar descrição..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="rounded-xl border border-[#5C3D2E] bg-[#120F0E] pl-8 pr-3 py-1.5 text-xs text-[#F8F5F2]"
              />
            </div>

            <div className="inline-flex rounded-xl border border-[#5C3D2E] bg-[#120F0E] p-0.5">
              {(
                [
                  ['all', 'Todos'],
                  ['income', 'Entradas'],
                  ['expense', 'Saídas'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTypeFilter(k)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg cursor-pointer ${
                    typeFilter === k
                      ? 'bg-[#D88C63]/20 text-[#F3C3A3]'
                      : 'text-[#B5A89F]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Wallet className="w-8 h-8 text-[#D88C63] mx-auto" />
            <p className="text-sm font-medium text-[#F8F5F2]">
              Nenhum lançamento neste período
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#5C3D2E]/40">
            {filteredEntries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-4 p-4 hover:bg-[#261F1B]/60 transition"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`mt-0.5 p-2 rounded-xl border shrink-0 ${
                      entry.type === 'income'
                        ? 'border-emerald-500/30 bg-emerald-950/30 text-emerald-400'
                        : 'border-rose-500/30 bg-rose-950/30 text-rose-400'
                    }`}
                  >
                    {entry.type === 'income' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F8F5F2] truncate">
                      {entry.description || (entry.type === 'income' ? 'Entrada' : 'Saída')}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#B5A89F]">
                      <span className="tabular-nums">{formatDateBr(entry.dateIso)}</span>
                      {entry.category && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#F3C3A3]">{entry.category}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{entry.paymentMethod || 'Pix'}</span>
                      {entry.professionalName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{entry.professionalName}</span>
                        </>
                      )}
                      {entry.commissionAmount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums text-[#F3C3A3]">
                            Comissão {formatCurrency(entry.commissionAmount)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono text-sm font-bold tabular-nums ${
                      entry.type === 'income' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {entry.type === 'income' ? '+' : '-'} {formatCurrency(entry.amount)}
                  </span>

                  <div className="flex items-center gap-1 no-print">
                    <button
                      type="button"
                      onClick={() => openEdit(entry)}
                      className="p-1.5 rounded-lg text-[#B5A89F] hover:text-[#F3C3A3] cursor-pointer"
                      aria-label="Editar lançamento"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {confirmDeleteId === entry.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          void onDeleteCashEntry(entry.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 rounded-lg bg-rose-600 text-white text-xs cursor-pointer"
                      >
                        Confirmar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(entry.id)}
                        className="p-1.5 rounded-lg text-[#8C583E] hover:text-rose-400 cursor-pointer"
                        aria-label="Excluir lançamento"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal: New / Edit Cash Entry */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 no-print">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl copper-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F8F5F2]">
                {editingId ? 'Editar Lançamento' : 'Novo Lançamento'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg text-[#B5A89F] hover:bg-[#261F1B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#120F0E] border border-[#5C3D2E]">
                <button
                  type="button"
                  onClick={() => {
                    setFormType('income');
                    setFormCategory(CASH_INCOME_CATEGORIES[0]);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                    formType === 'income'
                      ? 'bg-[#D88C63] text-[#120F0E]'
                      : 'text-[#B5A89F]'
                  }`}
                >
                  Entrada
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormType('expense');
                    setFormCategory(CASH_EXPENSE_CATEGORIES[0]);
                  }}
                  className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                    formType === 'expense'
                      ? 'bg-rose-600 text-white'
                      : 'text-[#B5A89F]'
                  }`}
                >
                  Saída
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#B5A89F] mb-1">Categoria</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                >
                  {(formType === 'income' ? CASH_INCOME_CATEGORIES : CASH_EXPENSE_CATEGORIES).map(
                    (cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ),
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#B5A89F] mb-1">Descrição</label>
                <input
                  type="text"
                  required
                  placeholder={formType === 'income' ? 'Ex: Venda de produto / Pacote de unhas' : 'Ex: Aluguel / Esmaltes e Insumos'}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">Valor (R$)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    placeholder="0,00"
                    value={formAmount}
                    onChange={(e) => handleAmountOrProfChange(e.target.value, formProfId)}
                    onBlur={() =>
                      setFormAmount((prev) => (prev.trim() ? formatMoneyInput(prev) : ''))
                    }
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] font-mono tabular-nums"
                  />
                </div>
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
              </div>

              <div>
                <label className="block text-xs font-medium text-[#B5A89F] mb-1">Forma de Pagamento</label>
                <select
                  value={formPayment}
                  onChange={(e) => setFormPayment(e.target.value)}
                  className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>

              {formType === 'income' && professionals.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">Profissional</label>
                    <select
                      value={formProfId}
                      onChange={(e) => handleAmountOrProfChange(formAmount, e.target.value)}
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                    >
                      <option value="">Nenhum</option>
                      {professionals.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.commissionPercent}%)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">Comissão (R$)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={formCommission}
                      onChange={(e) => setFormCommission(formatMoneyTyping(e.target.value))}
                      onBlur={() =>
                        setFormCommission((prev) => (prev.trim() ? formatMoneyInput(prev) : ''))
                      }
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] font-mono tabular-nums"
                    />
                  </div>
                </div>
              )}

              {!editingId && (
                <div className="rounded-xl border border-[#5C3D2E] bg-[#120F0E] p-3 space-y-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-[#F8F5F2] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isRecurring}
                      onChange={(e) => setIsRecurring(e.target.checked)}
                      className="accent-[#D88C63]"
                    />
                    <Repeat className="w-3.5 h-3.5 text-[#D88C63]" />
                    <span>Lançamento recorrente (repetir parcelas)</span>
                  </label>

                  {isRecurring && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-[#B5A89F] mb-1">Frequência</label>
                        <select
                          value={recurFreq}
                          onChange={(e) => setRecurFreq(e.target.value as 'weekly' | 'monthly')}
                          className="w-full rounded-lg border border-[#5C3D2E] bg-[#1E1916] px-2.5 py-2 text-xs text-[#F8F5F2]"
                        >
                          <option value="monthly">Mensal</option>
                          <option value="weekly">Semanal</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#B5A89F] mb-1">Repetições</label>
                        <input
                          type="number"
                          min="2"
                          max="24"
                          value={recurCount}
                          onChange={(e) => setRecurCount(e.target.value)}
                          className="w-full rounded-lg border border-[#5C3D2E] bg-[#1E1916] px-2.5 py-2 text-xs text-[#F8F5F2] font-mono tabular-nums"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-[#5C3D2E] px-4 py-2.5 text-xs font-medium text-[#B5A89F] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="copper-btn-primary rounded-xl px-5 py-2.5 text-xs font-bold cursor-pointer"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Settle Fiado Payment */}
      {settlingAppt && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 no-print">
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
    </div>
  );
};
