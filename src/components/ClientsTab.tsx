import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Cake,
  Clock,
  Edit3,
  MessageCircle,
  Package,
  Plus,
  Search,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  NAIL_SHAPES,
  type AccentPalette,
  type Appointment,
  type Client,
  type StudioProfile,
} from '../types';
import {
  buildBirthdayMessage,
  buildPendingChargeMessage,
  buildReturnInviteMessage,
  buildWhatsAppLink,
  daysBetweenIso,
  formatBirthdayInput,
  formatBrazilPhone,
  formatCurrency,
  formatDateBr,
  getBirthdayProximityDays,
  parseBirthdayMonthDay,
  todayIso,
} from '../utils/format';

interface Props {
  profile: StudioProfile;
  accent: AccentPalette;
  clients: Client[];
  appointments: Appointment[];
  onSaveClient: (client: Omit<Client, 'id'> & { id?: string }) => Promise<string | undefined>;
  onDeleteClient: (id: string) => Promise<void>;
}

export const ClientsTab: React.FC<Props> = ({
  profile,
  accent,
  clients,
  appointments,
  onSaveClient,
  onDeleteClient,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'vip' | 'birthdays' | 'return'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [birthday, setBirthday] = useState('');
  const [nailShape, setNailShape] = useState('');
  const [favoriteColors, setFavoriteColors] = useState('');
  const [allergies, setAllergies] = useState('');
  const [packageLabel, setPackageLabel] = useState('');
  const [packageCredits, setPackageCredits] = useState('0');
  const [loyaltyCount, setLoyaltyCount] = useState('0');
  const [notes, setNotes] = useState('');
  const [vip, setVip] = useState(false);

  const [detailClientId, setDetailClientId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const today = todayIso();
  const currentMonth = new Date().getMonth() + 1;
  const returnCycle = Math.max(7, Number(profile.returnCycleDays) || 21);

  const detailClient = useMemo(
    () => clients.find((c) => c.id === detailClientId) || null,
    [clients, detailClientId],
  );

  const clientStats = useMemo(() => {
    const map = new Map<
      string,
      {
        visits: number;
        spent: number;
        pendingFuture: number;
        fiadoPending: number;
        lastVisitIso: string;
        lastService: string;
        hasUpcoming: boolean;
        history: Appointment[];
      }
    >();
    for (const appt of appointments) {
      const key = appt.clientId || appt.clientName.toLowerCase();
      if (!key) continue;
      const cur = map.get(key) || {
        visits: 0,
        spent: 0,
        pendingFuture: 0,
        fiadoPending: 0,
        lastVisitIso: '',
        lastService: '',
        hasUpcoming: false,
        history: [],
      };
      cur.history.push(appt);
      if (appt.status === 'completed') {
        cur.visits += 1;
        if (appt.paymentPending) {
          cur.fiadoPending += Math.max(0, Number(appt.price || 0) - Number(appt.depositAmount || 0));
        } else {
          cur.spent += Number(appt.price || 0);
        }
        if (appt.dateIso && appt.dateIso >= cur.lastVisitIso) {
          cur.lastVisitIso = appt.dateIso;
          cur.lastService = appt.serviceName || '';
        }
      } else if (appt.status === 'scheduled' || appt.status === 'confirmed') {
        cur.pendingFuture += Math.max(0, Number(appt.price || 0) - Number(appt.depositAmount || 0));
        if (appt.dateIso >= today) {
          cur.hasUpcoming = true;
        }
      }
      map.set(key, cur);
    }
    return map;
  }, [appointments, today]);

  const getStatsForClient = (c: Client) => {
    return (
      clientStats.get(c.id) ||
      clientStats.get(c.name.toLowerCase()) || {
        visits: 0,
        spent: 0,
        pendingFuture: 0,
        fiadoPending: 0,
        lastVisitIso: '',
        lastService: '',
        hasUpcoming: false,
        history: [],
      }
    );
  };

  const birthdayCelebrants = useMemo(() => {
    return clients
      .map((c) => ({ client: c, days: getBirthdayProximityDays(c.birthday) }))
      .filter((x): x is { client: Client; days: number } => x.days !== null && x.days <= 7)
      .sort((a, b) => a.days - b.days);
  }, [clients]);

  const inactiveClients = useMemo(() => {
    return clients
      .map((c) => {
        const stats =
          clientStats.get(c.id) || clientStats.get(c.name.toLowerCase());
        if (!stats || !stats.lastVisitIso || stats.hasUpcoming) return null;
        const days = daysBetweenIso(stats.lastVisitIso, today);
        if (days < returnCycle) return null;
        return { client: c, days, lastService: stats.lastService };
      })
      .filter(
        (x): x is { client: Client; days: number; lastService: string } => x !== null,
      )
      .sort((a, b) => b.days - a.days);
  }, [clients, clientStats, today, returnCycle]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (filter === 'vip' && !c.vip) return false;
      if (filter === 'birthdays') {
        const md = parseBirthdayMonthDay(c.birthday);
        if (!md || md.month !== currentMonth) return false;
      }
      if (filter === 'return') {
        if (!inactiveClients.some((item) => item.client.id === c.id)) return false;
      }
      if (q) {
        const qDigits = q.replace(/\D/g, '');
        return (
          c.name.toLowerCase().includes(q) ||
          c.whatsapp.toLowerCase().includes(q) ||
          (qDigits.length >= 3 && c.whatsapp.replace(/\D/g, '').includes(qDigits)) ||
          c.notes.toLowerCase().includes(q) ||
          (c.favoriteColors || '').toLowerCase().includes(q) ||
          (c.allergies || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [clients, filter, search, currentMonth, inactiveClients]);

  const openNew = () => {
    setEditingId(undefined);
    setName('');
    setWhatsapp('');
    setBirthday('');
    setNailShape('');
    setFavoriteColors('');
    setAllergies('');
    setPackageLabel('');
    setPackageCredits('0');
    setLoyaltyCount('0');
    setNotes('');
    setVip(false);
    setModalOpen(true);
  };

  const openEdit = (client: Client) => {
    setEditingId(client.id);
    setName(client.name);
    setWhatsapp(formatBrazilPhone(client.whatsapp));
    setBirthday(formatBirthdayInput(client.birthday));
    setNailShape(client.nailShape || '');
    setFavoriteColors(client.favoriteColors || '');
    setAllergies(client.allergies || '');
    setPackageLabel(client.packageLabel || '');
    setPackageCredits(String(client.packageCredits ?? 0));
    setLoyaltyCount(String(client.loyaltyCount ?? 0));
    setNotes(client.notes);
    setVip(client.vip);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSaveClient({
      id: editingId,
      name: name.trim(),
      whatsapp: formatBrazilPhone(whatsapp),
      birthday: formatBirthdayInput(birthday),
      nailShape: nailShape.trim(),
      favoriteColors: favoriteColors.trim(),
      allergies: allergies.trim(),
      packageLabel: packageLabel.trim(),
      packageCredits: Math.max(0, Number(packageCredits) || 0),
      loyaltyCount: Math.max(0, Number(loyaltyCount) || 0),
      notes: notes.trim(),
      vip,
    });
    setModalOpen(false);
  };

  const quickAdjustClient = async (
    client: Client,
    patch: Partial<Pick<Client, 'loyaltyCount' | 'packageCredits'>>,
  ) => {
    await onSaveClient({
      ...client,
      ...patch,
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-[#B5A89F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar cliente por nome ou WhatsApp..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-[#5C3D2E] bg-[#1E1916] pl-10 pr-4 py-2.5 text-sm text-[#F8F5F2] placeholder:text-[#8C583E]"
            />
          </div>

          <div className="inline-flex flex-wrap items-center rounded-xl border border-[#5C3D2E] bg-[#1E1916] p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-[#D88C63]/20 text-[#F3C3A3] border border-[#D88C63]/40'
                  : 'text-[#B5A89F]'
              }`}
            >
              Todos ({clients.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('vip')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
                filter === 'vip'
                  ? 'bg-[#D88C63]/20 text-[#F3C3A3] border border-[#D88C63]/40'
                  : 'text-[#B5A89F]'
              }`}
            >
              VIP ({clients.filter((c) => c.vip).length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('return')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
                filter === 'return'
                  ? 'bg-[#D88C63]/20 text-[#F3C3A3] border border-[#D88C63]/40'
                  : 'text-[#B5A89F]'
              }`}
            >
              Retorno ({inactiveClients.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('birthdays')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
                filter === 'birthdays'
                  ? 'bg-[#D88C63]/20 text-[#F3C3A3] border border-[#D88C63]/40'
                  : 'text-[#B5A89F]'
              }`}
            >
              Aniversariantes
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={openNew}
          style={{ background: `linear-gradient(135deg, ${accent.primary} 0%, ${accent.hover} 100%)` }}
          className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-[#120F0E] hover:brightness-105 transition cursor-pointer whitespace-nowrap min-h-[42px] shadow-md"
        >
          <Plus className="w-4 h-4" />
          <span>Novo(a) Cliente</span>
        </button>
      </div>

      {/* Radars: Return / Maintenance & Birthdays */}
      {(inactiveClients.length > 0 || birthdayCelebrants.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {inactiveClients.length > 0 && (
            <div className="copper-card rounded-[20px] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#F3C3A3]">
                <span className="inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#D88C63]" />
                  Radar de Manutenção ({returnCycle}+ dias sem voltar)
                </span>
                <span className="text-[11px] text-[#B5A89F] tabular-nums">
                  {inactiveClients.length} {inactiveClients.length === 1 ? 'cliente' : 'clientes'}
                </span>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {inactiveClients.slice(0, 6).map(({ client, days, lastService }) => {
                  const waLink = buildWhatsAppLink(
                    client.whatsapp,
                    buildReturnInviteMessage(client.name, profile.title, days, lastService),
                  );
                  return (
                    <div
                      key={client.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#5C3D2E]/60 bg-[#120F0E] p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#F8F5F2] truncate">{client.name}</p>
                        <p className="text-[#B5A89F] truncate">
                          Há {days} dias{lastService ? ` · ${lastService}` : ''}
                        </p>
                      </div>
                      {waLink && (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#D88C63] hover:text-[#F3C3A3] font-semibold shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Chamar
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {birthdayCelebrants.length > 0 && (
            <div className="copper-card rounded-[20px] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#F3C3A3]">
                <Cake className="w-4 h-4 text-[#D88C63]" />
                <span>Aniversariantes nos próximos 7 dias</span>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {birthdayCelebrants.map(({ client, days }) => {
                  const waLink = buildWhatsAppLink(
                    client.whatsapp,
                    buildBirthdayMessage(client.name, profile.title),
                  );
                  return (
                    <div
                      key={client.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#5C3D2E]/60 bg-[#120F0E] p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#F8F5F2] truncate">{client.name}</p>
                        <p className="text-[#B5A89F]">
                          {days === 0 ? 'Hoje!' : days === 1 ? 'Amanhã' : `Em ${days} dias`}
                          {client.birthday ? ` · ${client.birthday}` : ''}
                        </p>
                      </div>
                      {waLink && (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#D88C63] hover:text-[#F3C3A3] font-semibold shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Enviar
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

      {/* Client List */}
      {filteredClients.length === 0 ? (
        <div className="copper-card rounded-[20px] p-10 text-center space-y-3">
          <Users className="w-8 h-8 text-[#D88C63] mx-auto" />
          <p className="text-sm font-semibold text-[#F8F5F2]">
            Nenhum cliente encontrado
          </p>
          <p className="text-xs text-[#B5A89F]">
            Cadastre suas clientes para acompanhar histórico de atendimentos, valores e aniversários.
          </p>
        </div>
      ) : (
        <div className="copper-card rounded-[20px] divide-y divide-[#5C3D2E]/40 overflow-hidden">
          {filteredClients.map((client) => {
            const stats = getStatsForClient(client);
            const waChat = buildWhatsAppLink(
              client.whatsapp,
              `Olá, ${client.name}! Tudo bem? Aqui é de ${profile.title}.`,
            );
            return (
              <div
                key={client.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-[#261F1B]/60 transition"
              >
                <div
                  onClick={() => setDetailClientId(client.id)}
                  className="min-w-0 flex-1 cursor-pointer space-y-1.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#F8F5F2]">{client.name}</span>
                    {client.vip && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F3C3A3]">
                        <Star className="w-3.5 h-3.5 fill-current text-[#D88C63]" />
                        VIP
                      </span>
                    )}
                    {(client.packageCredits || 0) > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F3C3A3] bg-[#D88C63]/15 border border-[#D88C63]/40 rounded-md px-2 py-0.5 tabular-nums">
                        <Package className="w-3 h-3 text-[#D88C63]" />
                        {client.packageCredits} {client.packageCredits === 1 ? 'sessão' : 'sessões'}
                      </span>
                    )}
                    {(client.loyaltyCount || 0) > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B5A89F] bg-[#120F0E] border border-[#5C3D2E] rounded-md px-2 py-0.5 tabular-nums">
                        <Award className="w-3 h-3 text-[#D88C63]" />
                        {client.loyaltyCount}/10
                      </span>
                    )}
                    {client.allergies && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-md px-2 py-0.5">
                        <AlertTriangle className="w-3 h-3 text-amber-400" />
                        Alergia
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#B5A89F]">
                    <span>{client.whatsapp ? formatBrazilPhone(client.whatsapp) : 'Sem WhatsApp'}</span>
                    {client.nailShape && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{client.nailShape}</span>
                      </>
                    )}
                    {client.birthday && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Aniv: {client.birthday}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {stats.visits} {stats.visits === 1 ? 'atendimento' : 'atendimentos'}
                    </span>
                    {stats.spent > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#F3C3A3]">
                          Pago: {formatCurrency(stats.spent)}
                        </span>
                      </>
                    )}
                    {stats.fiadoPending > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-amber-400 font-semibold">
                          Fiado: {formatCurrency(stats.fiadoPending)}
                        </span>
                      </>
                    )}
                    {stats.pendingFuture > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#D88C63]">
                          Agendado: {formatCurrency(stats.pendingFuture)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {waChat && (
                    <a
                      href={waChat}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#5C3D2E] px-3 py-1.5 text-xs font-medium text-[#F3C3A3] hover:border-[#D88C63] min-h-[36px]"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#D88C63]" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(client)}
                    className="p-2 rounded-lg text-[#B5A89F] hover:text-[#F3C3A3] hover:bg-[#261F1B] cursor-pointer"
                    aria-label="Editar cadastro"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  {confirmDeleteId === client.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        void onDeleteClient(client.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium cursor-pointer"
                    >
                      Confirmar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(client.id)}
                      className="p-2 rounded-lg text-[#8C583E] hover:text-rose-400 hover:bg-[#261F1B] cursor-pointer"
                      aria-label="Excluir cadastro"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Create / Edit */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl copper-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F8F5F2]">
                {editingId ? 'Editar Cadastro' : 'Novo(a) Cliente'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg text-[#B5A89F] hover:bg-[#261F1B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#B5A89F] mb-1">Nome Completo</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">WhatsApp</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    maxLength={15}
                    placeholder="(61) 99999-9999"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(formatBrazilPhone(e.target.value))}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">Aniversário</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="DD/MM ou DD/MM/AAAA"
                    value={birthday}
                    onChange={(e) => setBirthday(formatBirthdayInput(e.target.value))}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] font-mono tabular-nums"
                  />
                </div>
              </div>

              {/* Technical Beauty Profile */}
              <div className="rounded-xl border border-[#5C3D2E]/70 bg-[#120F0E]/60 p-3.5 space-y-3">
                <p className="text-xs font-semibold text-[#F3C3A3]">Ficha Técnica de Beleza</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#B5A89F] mb-1">Formato Favorito</label>
                    <input
                      type="text"
                      list="nail-shapes-list"
                      placeholder="Ex: Amendoada, Quadrada..."
                      value={nailShape}
                      onChange={(e) => setNailShape(e.target.value)}
                      className="w-full rounded-lg border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-xs text-[#F8F5F2]"
                    />
                    <datalist id="nail-shapes-list">
                      {NAIL_SHAPES.map((shape) => (
                        <option key={shape} value={shape} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#B5A89F] mb-1">Esmaltes / Cores Favoritas</label>
                    <input
                      type="text"
                      placeholder="Ex: Renda, Nude, Vermelho..."
                      value={favoriteColors}
                      onChange={(e) => setFavoriteColors(e.target.value)}
                      className="w-full rounded-lg border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-xs text-[#F8F5F2]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-amber-300/90 mb-1">Alergias / Sensibilidades</label>
                  <input
                    type="text"
                    placeholder="Ex: Monômero, acetona, látex..."
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    className="w-full rounded-lg border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-xs text-[#F8F5F2]"
                  />
                </div>
              </div>

              {/* Package & Loyalty */}
              <div className="rounded-xl border border-[#5C3D2E]/70 bg-[#120F0E]/60 p-3.5 space-y-3">
                <p className="text-xs font-semibold text-[#F3C3A3]">Pacote de Sessões &amp; Fidelidade</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-1">
                    <label className="block text-[11px] text-[#B5A89F] mb-1">Nome do Pacote</label>
                    <input
                      type="text"
                      placeholder="Ex: 4 Mãos + 2 Pés"
                      value={packageLabel}
                      onChange={(e) => setPackageLabel(e.target.value)}
                      className="w-full rounded-lg border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-xs text-[#F8F5F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#B5A89F] mb-1">Sessões Restantes</label>
                    <input
                      type="number"
                      min="0"
                      value={packageCredits}
                      onChange={(e) => setPackageCredits(e.target.value)}
                      className="w-full rounded-lg border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-xs text-[#F8F5F2] font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#B5A89F] mb-1">Selos Fidelidade (0–10)</label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      value={loyaltyCount}
                      onChange={(e) => setLoyaltyCount(e.target.value)}
                      className="w-full rounded-lg border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-xs text-[#F8F5F2] font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-[#F8F5F2] cursor-pointer">
                <input
                  type="checkbox"
                  checked={vip}
                  onChange={(e) => setVip(e.target.checked)}
                  className="accent-[#D88C63]"
                />
                <span>Marcar como VIP</span>
              </label>
              <div>
                <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                  Observações / Preferências Gerais
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-sm text-[#F8F5F2]"
                />
              </div>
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

      {/* Modal: History + Technical Card + Loyalty + Package */}
      {detailClient && (() => {
        const stats = getStatsForClient(detailClient);
        const loyalty = Math.max(0, detailClient.loyaltyCount || 0);
        const credits = Math.max(0, detailClient.packageCredits || 0);
        const waFiado = stats.fiadoPending > 0
          ? buildWhatsAppLink(
              detailClient.whatsapp,
              buildPendingChargeMessage(
                detailClient.name,
                stats.fiadoPending,
                profile.title,
                undefined,
                undefined,
                profile.pixKey,
              ),
            )
          : null;

        return (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
            <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl copper-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#F8F5F2]">
                    {detailClient.name}
                  </h3>
                  <p className="text-xs text-[#B5A89F]">
                    {detailClient.whatsapp ? formatBrazilPhone(detailClient.whatsapp) : 'Sem WhatsApp'}
                    {detailClient.birthday ? ` · Aniversário: ${detailClient.birthday}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailClientId(null)}
                  className="p-2 rounded-lg text-[#B5A89F] hover:bg-[#261F1B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {(detailClient.nailShape || detailClient.favoriteColors || detailClient.allergies || detailClient.notes) && (
                <div className="bg-[#120F0E] border border-[#5C3D2E]/60 rounded-xl p-3.5 space-y-1.5 text-xs">
                  {detailClient.allergies && (
                    <p className="flex items-center gap-1.5 text-amber-300 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>Alergia: {detailClient.allergies}</span>
                    </p>
                  )}
                  {detailClient.nailShape && (
                    <p className="text-[#B5A89F]">
                      Formato favorito: <strong className="text-[#F8F5F2]">{detailClient.nailShape}</strong>
                    </p>
                  )}
                  {detailClient.favoriteColors && (
                    <p className="text-[#B5A89F]">
                      Esmaltes / Cores: <strong className="text-[#F8F5F2]">{detailClient.favoriteColors}</strong>
                    </p>
                  )}
                  {detailClient.notes && <p className="text-[#F8F5F2] pt-1">{detailClient.notes}</p>}
                </div>
              )}

              {/* Interactive Loyalty Card */}
              <div className="bg-[#120F0E] border border-[#5C3D2E]/60 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#F3C3A3]">
                    <Award className="w-4 h-4 text-[#D88C63]" />
                    Cartão Fidelidade ({Math.min(10, loyalty)}/10)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void quickAdjustClient(detailClient, {
                          loyaltyCount: Math.max(0, loyalty - 1),
                        })
                      }
                      className="px-2 py-0.5 rounded border border-[#5C3D2E] text-[#B5A89F] hover:text-[#F8F5F2] cursor-pointer"
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void quickAdjustClient(detailClient, {
                          loyaltyCount: loyalty + 1,
                        })
                      }
                      className="px-2 py-0.5 rounded border border-[#D88C63]/50 bg-[#D88C63]/15 text-[#F3C3A3] cursor-pointer"
                    >
                      +1
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-10 gap-1.5">
                  {Array.from({ length: 10 }, (_, idx) => {
                    const filled = idx < loyalty;
                    return (
                      <div
                        key={idx}
                        className={`h-7 rounded-lg border flex items-center justify-center text-[10px] font-bold tabular-nums ${
                          filled
                            ? 'border-[#D88C63] bg-[#D88C63] text-[#120F0E]'
                            : 'border-[#5C3D2E]/60 bg-[#1E1916] text-[#8C583E]'
                        }`}
                      >
                        {idx + 1}
                      </div>
                    );
                  })}
                </div>
                {loyalty >= 10 && (
                  <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                    <span className="text-emerald-400 font-semibold">
                      Cartão completo! Cortesia disponível
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void quickAdjustClient(detailClient, {
                          loyaltyCount: Math.max(0, loyalty - 10),
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                    >
                      Resgatar e Zerar
                    </button>
                  </div>
                )}
              </div>

              {/* Package Credits */}
              <div className="bg-[#120F0E] border border-[#5C3D2E]/60 rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="inline-flex items-center gap-1.5 font-semibold text-[#F3C3A3]">
                    <Package className="w-4 h-4 text-[#D88C63]" />
                    <span>{detailClient.packageLabel || 'Pacote de Sessões'}</span>
                  </p>
                  <p className="text-[#B5A89F] tabular-nums">
                    {credits} {credits === 1 ? 'sessão restante' : 'sessões restantes'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void quickAdjustClient(detailClient, {
                        packageCredits: Math.max(0, credits - 1),
                      })
                    }
                    className="px-2.5 py-1 rounded-lg border border-[#5C3D2E] text-[#B5A89F] cursor-pointer"
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void quickAdjustClient(detailClient, {
                        packageCredits: credits + 1,
                      })
                    }
                    className="px-2.5 py-1 rounded-lg border border-[#D88C63]/50 bg-[#D88C63]/15 text-[#F3C3A3] cursor-pointer"
                  >
                    +1
                  </button>
                </div>
              </div>

              {stats.fiadoPending > 0 && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-amber-300">
                      Fiado em aberto: {formatCurrency(stats.fiadoPending)}
                    </p>
                    <p className="text-amber-200/80">Dê baixa pela Agenda ou Caixa.</p>
                  </div>
                  {waFiado && (
                    <a
                      href={waFiado}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 border border-amber-400/50 px-3 py-1.5 text-xs font-semibold text-amber-200 shrink-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Cobrar
                    </a>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#F3C3A3]">
                  Histórico de atendimentos e cobranças
                </p>
                {stats.history.length === 0 ? (
                  <p className="text-xs text-[#8C583E] py-4 text-center">
                    Nenhum atendimento registrado ainda.
                  </p>
                ) : (
                  <div className="divide-y divide-[#5C3D2E]/40 border border-[#5C3D2E]/60 bg-[#120F0E] rounded-xl">
                    {stats.history
                      .slice()
                      .reverse()
                      .map((h) => (
                        <div key={h.id} className="p-3 flex items-center justify-between text-xs gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#F8F5F2] truncate">{h.serviceName}</p>
                            <p className="text-[#B5A89F] tabular-nums">
                              {formatDateBr(h.dateIso)} às {h.timeStr}
                              {h.professionalName ? ` · ${h.professionalName}` : ''}
                              {h.status === 'completed'
                                ? h.paymentPending
                                  ? ' · Em aberto (Fiado)'
                                  : h.usedPackageCredit
                                    ? ' · Pacote'
                                    : ' · Pago'
                                : ' · Agendado'}
                            </p>
                          </div>
                          <span className="font-mono font-bold tabular-nums text-[#F3C3A3] shrink-0">
                            {formatCurrency(h.price)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
