import type { Appointment, CashEntry, ScheduleBlock, StudioProfile } from '../types';

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number.isFinite(value) ? value : 0);
}

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return toIsoDate(dt);
}

export function getWeekdayIndex(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).getDay(); // 0 = Sun ... 6 = Sat
}

export function formatDateBr(isoDate: string): string {
  if (!isoDate || !isoDate.includes('-')) return isoDate;
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function formatDateLongBr(isoDate: string): string {
  if (!isoDate || !isoDate.includes('-')) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(dt);
}

export function getWeekDates(anchorIso: string): string[] {
  const [y, m, d] = anchorIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const day = dt.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + mondayOffset);
  const result: string[] = [];
  for (let i = 0; i < 7; i++) {
    result.push(toIsoDate(dt));
    dt.setDate(dt.getDate() + 1);
  }
  return result;
}

export function getMonthRange(anchorIso: string): { start: string; end: string } {
  const [y, m] = anchorIso.split('-').map(Number);
  const start = new Date(y, (m || 1) - 1, 1);
  const end = new Date(y, m || 1, 0);
  return { start: toIsoDate(start), end: toIsoDate(end) };
}

export function parseTimeToMinutes(timeStr: string): number {
  if (!timeStr || !timeStr.includes(':')) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function isWeekdayClosed(isoDate: string, closedWeekdays: Array<number | string>): boolean {
  if (!closedWeekdays || closedWeekdays.length === 0) return false;
  const idx = getWeekdayIndex(isoDate); // 0=Sun..6=Sat
  const dayNamesPt = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const dayNamesEn = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  // Also handle ISO-8601 (1=Mon..7=Sun) if Android saved 7 for Sunday
  const isoIdx = idx === 0 ? 7 : idx;

  return closedWeekdays.some((entry) => {
    if (typeof entry === 'number') {
      return entry === idx || (entry === 7 && isoIdx === 7);
    }
    const s = String(entry).trim().toLowerCase();
    return s === String(idx) || s.includes(dayNamesPt[idx]) || s.includes(dayNamesEn[idx]);
  });
}

export interface DaySlot {
  timeStr: string;
  status: 'free' | 'break' | 'blocked' | 'booked';
  blockReason?: string;
  appointment?: Appointment;
}

export function generateDaySlots(
  dateIso: string,
  profile: StudioProfile,
  blocks: ScheduleBlock[],
  appointments: Appointment[],
  professionalIdFilter?: string,
): { closed: boolean; allDayBlock?: ScheduleBlock; slots: DaySlot[] } {
  const closed = isWeekdayClosed(dateIso, profile.closedWeekdays || []);
  const dayBlocks = blocks.filter((b) => b.dateIso === dateIso);
  const allDayBlock = dayBlocks.find((b) => b.allDay);

  if (closed || allDayBlock) {
    return { closed, allDayBlock, slots: [] };
  }

  const startMin = parseTimeToMinutes(profile.workStartTime || '08:00');
  const endMin = parseTimeToMinutes(profile.workEndTime || '19:00');
  const breakStartMin = profile.breakStartTime ? parseTimeToMinutes(profile.breakStartTime) : -1;
  const breakEndMin = profile.breakEndTime ? parseTimeToMinutes(profile.breakEndTime) : -1;
  const step = Math.max(10, Number(profile.slotIntervalMinutes) || 30);

  const activeAppts = appointments.filter((a) => {
    if (a.dateIso !== dateIso) return false;
    if (a.status === 'cancelled' || a.status === 'no_show') return false;
    if (professionalIdFilter && professionalIdFilter !== 'all' && a.professionalId !== professionalIdFilter) {
      return false;
    }
    return true;
  });

  const slots: DaySlot[] = [];
  for (let min = startMin; min < endMin; min += step) {
    const timeStr = minutesToTime(min);

    // Check break window
    if (breakStartMin >= 0 && breakEndMin > breakStartMin && min >= breakStartMin && min < breakEndMin) {
      slots.push({ timeStr, status: 'break' });
      continue;
    }

    // Check schedule blocks
    const matchedBlock = dayBlocks.find((b) => {
      if (b.allDay) return true;
      const bStart = parseTimeToMinutes(b.startTime || '00:00');
      const bEnd = parseTimeToMinutes(b.endTime || '23:59');
      return min >= bStart && min < bEnd;
    });
    if (matchedBlock) {
      slots.push({ timeStr, status: 'blocked', blockReason: matchedBlock.reason });
      continue;
    }

    // Check booked appointments covering this slot
    const matchedAppt = activeAppts.find((a) => {
      const aStart = parseTimeToMinutes(a.timeStr);
      const aEnd = aStart + Math.max(15, Number(a.durationMinutes) || step);
      return min >= aStart && min < aEnd;
    });
    if (matchedAppt) {
      slots.push({ timeStr, status: 'booked', appointment: matchedAppt });
      continue;
    }

    slots.push({ timeStr, status: 'free' });
  }

  return { closed: false, slots };
}

export function parseBirthdayMonthDay(birthday?: string): { month: number; day: number } | null {
  if (!birthday) return null;
  const clean = birthday.trim();
  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [, m, d] = clean.split('-').map(Number);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return { month: m, day: d };
  }
  // DD/MM/YYYY or DD/MM
  if (/^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(clean)) {
    const [d, m] = clean.split('/').map(Number);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return { month: m, day: d };
  }
  return null;
}

export function getBirthdayProximityDays(birthday?: string): number | null {
  const md = parseBirthdayMonthDay(birthday);
  if (!md) return null;
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let candidate = new Date(now.getFullYear(), md.month - 1, md.day);
  if (candidate.getTime() < todayMidnight.getTime()) {
    candidate = new Date(now.getFullYear() + 1, md.month - 1, md.day);
  }
  return Math.round((candidate.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatBrazilPhone(value?: string): string {
  let digits = (value || '').replace(/\D/g, '');
  if (!digits) return '';
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 11);
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function formatBirthdayInput(value?: string): string {
  const raw = (value || '').trim();
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-');
    return `${d}/${m}/${y}`;
  }
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (!digits) return '';
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
}

export function parseMoneyInput(value?: string | number): number {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.max(0, value) : 0;
  const clean = (value || '').replace(/[^\d.,]/g, '').trim();
  if (!clean) return 0;
  let normalized = clean;
  if (clean.includes(',') && clean.includes('.')) {
    normalized = clean.replace(/\./g, '').replace(',', '.');
  } else if (clean.includes(',')) {
    normalized = clean.replace(',', '.');
  } else {
    const parts = clean.split('.');
    if (parts.length > 2) {
      normalized = parts.join('');
    }
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? Math.max(0, num) : 0;
}

export function formatMoneyTyping(value: string): string {
  return value.replace(/[^\d.,]/g, '');
}

export function formatMoneyInput(value?: string | number, emptyWhenZero = false): string {
  const num = parseMoneyInput(value);
  if (emptyWhenZero && num === 0) return '';
  return num.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function sanitizePhoneForWhatsApp(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

export function buildWhatsAppLink(phone: string | undefined, message: string): string | null {
  const clean = sanitizePhoneForWhatsApp(phone);
  if (!clean) return null;
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

export function buildReminderMessage(
  appt: Appointment,
  studioTitle: string,
  profile?: StudioProfile,
): string {
  const profLine = appt.professionalName ? ` com *${appt.professionalName}*` : '';
  const addressLine = profile?.address?.trim() ? `\n• Endereço: ${profile.address.trim()}` : '';
  const policyLine = profile?.cancellationPolicy?.trim()
    ? `\n\n_${profile.cancellationPolicy.trim()}_`
    : '';
  const remaining = Math.max(0, (appt.price || 0) - (appt.depositAmount || 0));
  const depositLine =
    (appt.depositAmount || 0) > 0
      ? `\n• Sinal pago: ${formatCurrency(appt.depositAmount || 0)} (Restante: *${formatCurrency(remaining)}*)`
      : '';
  return `Olá, ${appt.clientName}! Tudo bem?\n\nLembrando do seu horário em *${studioTitle}*:\n• Data: *${formatDateBr(appt.dateIso)}*\n• Horário: *${appt.timeStr}*\n• Serviço: *${appt.serviceName || 'Atendimento'}*${profLine}${depositLine}${addressLine}${policyLine}\n\nQualquer imprevisto, é só avisar por aqui!`;
}

export function buildReceiptMessage(
  appt: Appointment,
  studioTitle: string,
  profile?: StudioProfile,
): string {
  const profLine = appt.professionalName ? `\n• Profissional: ${appt.professionalName}` : '';
  const payLine = appt.usedPackageCredit
    ? '\n• Forma: Crédito de Pacote'
    : appt.paymentPending
      ? `\n• Pagamento: *Em aberto*${profile?.pixKey?.trim() ? ` (Pix: ${profile.pixKey.trim()})` : ''}`
      : appt.paymentMethod
        ? `\n• Pagamento: ${appt.paymentMethod}`
        : '';
  const depositLine =
    (appt.depositAmount || 0) > 0
      ? `\n• Sinal descontado: ${formatCurrency(appt.depositAmount || 0)}`
      : '';
  return `Obrigado pela preferência, ${appt.clientName}!\n\n*Comprovante de Atendimento — ${studioTitle}*\n• Data: ${formatDateBr(appt.dateIso)} às ${appt.timeStr}\n• Serviço(s): ${appt.serviceName || 'Atendimento'}${profLine}\n• Valor Total: *${formatCurrency(appt.price)}*${depositLine}${payLine}\n\nEsperamos você em breve!`;
}

export function buildBirthdayMessage(clientName: string, studioTitle: string): string {
  return `Parabéns, ${clientName}!\n\nA equipe de *${studioTitle}* deseja a você um feliz aniversário, repleto de saúde, beleza e momentos especiais!`;
}

export function buildReturnInviteMessage(
  clientName: string,
  studioTitle: string,
  daysSinceLast: number,
  lastService?: string,
): string {
  const srvPart = lastService ? ` desde o seu último atendimento (*${lastService}*)` : '';
  return `Oi, ${clientName}! Tudo bem? Aqui é de *${studioTitle}*.\n\nJá se passaram ${daysSinceLast} dias${srvPart} e lembrei de você! Que tal garantir seu horário essa semana para deixar suas unhas impecáveis?`;
}

export function buildPendingChargeMessage(
  clientName: string,
  amount: number,
  studioTitle: string,
  serviceName?: string,
  dateIso?: string,
  pixKey?: string,
): string {
  const datePart = dateIso ? ` do dia ${formatDateBr(dateIso)}` : '';
  const srvPart = serviceName ? ` (${serviceName})` : '';
  const pixPart = pixKey?.trim() ? `\n\nMinha chave Pix: *${pixKey.trim()}*` : '';
  return `Oi, ${clientName}! Tudo bem? Aqui é de *${studioTitle}*.\n\nPassando apenas para lembrar do valor em aberto de *${formatCurrency(amount)}*${srvPart}${datePart}.${pixPart}\n\nQualquer dúvida estou por aqui!`;
}

export function buildFreeSlotsShareText(
  dateIso: string,
  slots: DaySlot[],
  studioTitle: string,
  professionalName?: string,
): string {
  const freeTimes = slots.filter((s) => s.status === 'free').map((s) => s.timeStr);
  const dateLabel = formatDateLongBr(dateIso);
  const profPart = professionalName ? ` com ${professionalName}` : '';
  if (freeTimes.length === 0) {
    return `*${studioTitle}*\nAgenda completa para ${dateLabel}${profPart}. Consulte outro dia!`;
  }
  return `*${studioTitle}* — Horários livres${profPart}\n${dateLabel} (${formatDateBr(dateIso)}):\n• ${freeTimes.join('  ·  ')}\n\nQual horário prefere reservar?`;
}

export function daysBetweenIso(fromIso: string, toIsoDate: string): number {
  if (!fromIso || !toIsoDate) return 0;
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIsoDate.split('-').map(Number);
  const a = new Date(y1, (m1 || 1) - 1, d1 || 1).getTime();
  const b = new Date(y2, (m2 || 1) - 1, d2 || 1).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export interface ConflictInfo {
  type: 'appointment' | 'block' | 'closed';
  message: string;
}

export function findAppointmentConflicts(params: {
  dateIso: string;
  timeStr: string;
  durationMinutes: number;
  professionalId: string;
  editingId?: string;
  appointments: Appointment[];
  blocks: ScheduleBlock[];
  profile: StudioProfile;
}): ConflictInfo[] {
  const {
    dateIso,
    timeStr,
    durationMinutes,
    professionalId,
    editingId,
    appointments,
    blocks,
    profile,
  } = params;
  const conflicts: ConflictInfo[] = [];

  if (isWeekdayClosed(dateIso, profile.closedWeekdays || [])) {
    conflicts.push({
      type: 'closed',
      message: 'Este dia da semana está configurado como fechado no perfil.',
    });
  }

  const startMin = parseTimeToMinutes(timeStr);
  const endMin = startMin + Math.max(10, Number(durationMinutes) || 30);

  for (const b of blocks) {
    if (b.dateIso !== dateIso) continue;
    if (b.allDay) {
      conflicts.push({
        type: 'block',
        message: `Dia inteiro bloqueado${b.reason ? ` (${b.reason})` : ''}.`,
      });
      continue;
    }
    const bStart = parseTimeToMinutes(b.startTime || '00:00');
    const bEnd = parseTimeToMinutes(b.endTime || '23:59');
    if (startMin < bEnd && endMin > bStart) {
      conflicts.push({
        type: 'block',
        message: `Conflito com bloqueio ${b.startTime}–${b.endTime}${b.reason ? ` (${b.reason})` : ''}.`,
      });
    }
  }

  for (const appt of appointments) {
    if (appt.id === editingId) continue;
    if (appt.dateIso !== dateIso) continue;
    if (appt.status === 'cancelled' || appt.status === 'no_show') continue;
    if (
      professionalId &&
      appt.professionalId &&
      appt.professionalId !== professionalId
    ) {
      continue;
    }
    const aStart = parseTimeToMinutes(appt.timeStr);
    const aEnd = aStart + Math.max(15, Number(appt.durationMinutes) || 30);
    if (startMin < aEnd && endMin > aStart) {
      conflicts.push({
        type: 'appointment',
        message: `Choque de horário com ${appt.clientName} (${appt.timeStr} – ${minutesToTime(aEnd)}).`,
      });
    }
  }

  return conflicts;
}

export function exportCashEntriesCsv(entries: CashEntry[], filename = 'caixa-agenda.csv'): void {
  const headers = ['Data', 'Tipo', 'Categoria', 'Descrição', 'Forma de Pagamento', 'Profissional', 'Comissão (R$)', 'Valor (R$)'];
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = entries.map((e) => [
    formatDateBr(e.dateIso),
    e.type === 'income' ? 'Entrada' : 'Saída',
    e.category || '',
    e.description || '',
    e.paymentMethod || '',
    e.professionalName || '',
    Number(e.commissionAmount || 0).toFixed(2).replace('.', ','),
    Number(e.amount || 0).toFixed(2).replace('.', ','),
  ]);
  const csvContent =
    '\uFEFF' +
    [headers.map(escape).join(';'), ...rows.map((r) => r.map(escape).join(';'))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function compressImageToBase64(file: File, maxWidth = 1080, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler a imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Erro ao processar imagem.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        // Strip prefix or keep clean data URI? Wait: Android might store raw base64 OR data:image/jpeg;base64,...
        // Storing raw base64 OR data URL: let's inspect on read and store standard data URL or pure base64 cleanly!
        // Note: if Android expects raw base64 (Base64.decode), stripping `data:image/...;base64,` ensures Android Base64.decode works seamlessly AND Web can prepend `data:image/jpeg;base64,` if missing!
        const rawBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        resolve(rawBase64);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function compressSquareLogoToBase64(file: File, size = 400): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler a imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido.'));
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = Math.max(0, (img.width - side) / 2);
        const sy = Math.max(0, (img.height - side) / 2);

        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Erro ao processar logo.'));
          return;
        }
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

        // Preserve PNG transparency when small enough; otherwise export compact JPEG
        const pngDataUrl = canvas.toDataURL('image/png');
        if (pngDataUrl.length <= 450_000) {
          resolve(pngDataUrl);
          return;
        }

        const jpgCanvas = document.createElement('canvas');
        jpgCanvas.width = size;
        jpgCanvas.height = size;
        const jCtx = jpgCanvas.getContext('2d');
        if (!jCtx) {
          resolve(canvas.toDataURL('image/jpeg', 0.85));
          return;
        }
        jCtx.fillStyle = '#120F0E';
        jCtx.fillRect(0, 0, size, size);
        jCtx.drawImage(canvas, 0, 0);
        resolve(jpgCanvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function resolveCoverPhotoSrc(coverPhotoBase64?: string): string | null {
  if (!coverPhotoBase64 || coverPhotoBase64.trim().length < 20) return null;
  const trimmed = coverPhotoBase64.trim();
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('http')) {
    return trimmed;
  }
  return `data:image/jpeg;base64,${trimmed}`;
}
