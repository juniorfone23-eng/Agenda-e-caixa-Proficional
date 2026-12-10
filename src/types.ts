export type TabKey = 'agenda' | 'caixa' | 'clientes' | 'servicos' | 'relatorios';

export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';

export type CashEntryType = 'income' | 'expense';

export const APP_ICON_PATH = '/assets/aistudio/Gemini_Generated_Image_2cwpue2cwpue2cwp__1__77a2421e.jpeg';

export interface StudioProfile {
  id?: string;
  title: string;
  slogan: string;
  themeKey: string;
  accentKey: string;
  logoEmoji: string;
  logoPhotoBase64?: string;
  coverPhotoBase64: string;
  reminderMinutes: number;
  workStartTime: string;
  workEndTime: string;
  breakStartTime: string;
  breakEndTime: string;
  slotIntervalMinutes: number;
  closedWeekdays: Array<number | string>;
  address?: string;
  pixKey?: string;
  cancellationPolicy?: string;
  monthlyGoal?: number;
  returnCycleDays?: number;
}

export interface Professional {
  id: string;
  name: string;
  specialty: string;
  commissionPercent: number;
  colorKey: string;
  active: boolean;
}

export interface ScheduleBlock {
  id: string;
  dateIso: string;
  allDay: boolean;
  startTime: string;
  endTime: string;
  reason: string;
}

export interface Client {
  id: string;
  name: string;
  whatsapp: string;
  birthday: string;
  notes: string;
  vip: boolean;
  nailShape?: string;
  favoriteColors?: string;
  allergies?: string;
  packageCredits?: number;
  packageLabel?: string;
  loyaltyCount?: number;
}

export interface ServiceItem {
  id: string;
  name: string;
  price: number;
  durationMinutes: number;
  category: string;
}

export interface Appointment {
  id: string;
  dateIso: string;
  timeStr: string;
  durationMinutes: number;
  clientId: string;
  clientName: string;
  clientWhatsapp: string;
  serviceId: string;
  serviceIds: string[];
  serviceName: string;
  professionalId: string;
  professionalName: string;
  price: number;
  status: AppointmentStatus;
  rawStatus?: string;
  paymentMethod: string;
  reminded: boolean;
  notes: string;
  depositAmount?: number;
  paymentPending?: boolean;
  usedPackageCredit?: boolean;
}

export interface CashEntry {
  id: string;
  type: CashEntryType;
  description: string;
  amount: number;
  dateIso: string;
  paymentMethod: string;
  category?: string;
  appointmentId: string;
  professionalId: string;
  professionalName: string;
  commissionAmount: number;
}

export interface AccentPalette {
  key: string;
  label: string;
  primary: string;
  hover: string;
  glow: string;
  soft: string;
  ring: string;
}

export const ACCENT_PALETTES: AccentPalette[] = [
  { key: 'copper', label: 'Cobre Metálico', primary: '#D88C63', hover: '#C97A52', glow: '#F3C3A3', soft: 'rgba(216, 140, 99, 0.16)', ring: '#D88C63' },
  { key: 'bronze', label: 'Bronze Acetinado', primary: '#B87350', hover: '#8C583E', glow: '#F3C3A3', soft: 'rgba(184, 115, 80, 0.16)', ring: '#B87350' },
  { key: 'amber', label: 'Ouro Suave', primary: '#D99B52', hover: '#B87B36', glow: '#F7D8A8', soft: 'rgba(217, 155, 82, 0.16)', ring: '#D99B52' },
  { key: 'emerald', label: 'Esmeralda', primary: '#10B981', hover: '#059669', glow: '#6EE7B7', soft: 'rgba(16, 185, 129, 0.14)', ring: '#10B981' },
  { key: 'rose', label: 'Rosé', primary: '#E11D48', hover: '#BE123C', glow: '#FDA4AF', soft: 'rgba(225, 29, 72, 0.14)', ring: '#F43F5E' },
  { key: 'indigo', label: 'Índigo', primary: '#6366F1', hover: '#4F46E5', glow: '#A5B4FC', soft: 'rgba(99, 102, 241, 0.14)', ring: '#6366F1' },
];

export const PAYMENT_METHODS = [
  'Pix',
  'Dinheiro',
  'Cartão de Crédito',
  'Cartão de Débito',
  'Transferência',
  'Outro',
];

export const NAIL_SHAPES = [
  'Quadrada',
  'Amendoada',
  'Bailarina',
  'Stiletto',
  'Redonda',
  'Oval',
  'Natural',
];

export const CASH_INCOME_CATEGORIES = [
  'Atendimento',
  'Sinal / Reserva',
  'Pacote de Serviços',
  'Venda de Produto',
  'Outros',
];

export const CASH_EXPENSE_CATEGORIES = [
  'Esmaltes & Insumos',
  'Aluguel & Contas',
  'Equipamentos & Cabines',
  'Marketing & Redes',
  'Pró-labore / Retirada',
  'Outros',
];

export const DEFAULT_PROFILE: StudioProfile = {
  title: 'Agenda & Caixa Pro',
  slogan: 'Gestão inteligente de atendimentos e finanças',
  themeKey: 'dark',
  accentKey: 'copper',
  logoEmoji: '💅',
  logoPhotoBase64: '',
  coverPhotoBase64: '',
  reminderMinutes: 60,
  workStartTime: '08:00',
  workEndTime: '20:00',
  breakStartTime: '12:00',
  breakEndTime: '13:00',
  slotIntervalMinutes: 30,
  closedWeekdays: [0],
  address: '',
  pixKey: '',
  cancellationPolicy: '',
  monthlyGoal: 0,
  returnCycleDays: 21,
};

export function normalizeStatus(raw: unknown): AppointmentStatus {
  const val = String(raw || 'scheduled').trim().toLowerCase();
  if (val === 'confirmed' || val === 'confirmado') return 'confirmed';
  if (val === 'completed' || val === 'concluido' || val === 'concluído' || val === 'done' || val === 'finalizado' || val === 'pago') return 'completed';
  if (val === 'cancelled' || val === 'canceled' || val === 'cancelado') return 'cancelled';
  if (val === 'no_show' || val === 'noshow' || val === 'falta' || val === 'faltou') return 'no_show';
  return 'scheduled';
}

export function normalizeCashType(raw: unknown): CashEntryType {
  const val = String(raw || 'income').trim().toLowerCase();
  if (val === 'expense' || val === 'saida' || val === 'saída' || val === 'despesa' || val === 'out') {
    return 'expense';
  }
  return 'income';
}

export function resolveAccent(accentKey?: string): AccentPalette {
  const normalized = (accentKey || '').toLowerCase();
  if (!normalized || normalized.includes('copper') || normalized.includes('cobre')) return ACCENT_PALETTES[0];
  const matched = ACCENT_PALETTES.find(
    (p) => normalized.includes(p.key) || normalized.includes(p.label.toLowerCase()),
  );
  if (matched) return matched;
  if (normalized.includes('gold') || normalized.includes('ouro')) return ACCENT_PALETTES[2];
  if (normalized.includes('bronze')) return ACCENT_PALETTES[1];
  return ACCENT_PALETTES[0];
}

export function isDarkThemeKey(themeKey?: string): boolean {
  const val = (themeKey || 'dark').toLowerCase();
  if (val.includes('light') || val.includes('claro')) return false;
  return true;
}
