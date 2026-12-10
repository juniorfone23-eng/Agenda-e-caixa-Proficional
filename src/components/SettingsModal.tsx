import React, { useState } from 'react';
import { Camera, Check, Edit3, Plus, Trash2, Users, X } from 'lucide-react';
import {
  ACCENT_PALETTES,
  type AccentPalette,
  type Professional,
  type StudioProfile,
} from '../types';
import {
  compressImageToBase64,
  compressSquareLogoToBase64,
  formatMoneyInput,
  formatMoneyTyping,
  parseMoneyInput,
  resolveCoverPhotoSrc,
} from '../utils/format';

interface Props {
  open: boolean;
  onClose: () => void;
  profile: StudioProfile;
  accent: AccentPalette;
  professionals: Professional[];
  onSaveProfile: (next: StudioProfile) => Promise<void>;
  onSaveProfessional: (prof: Omit<Professional, 'id'> & { id?: string }) => Promise<void>;
  onDeleteProfessional: (id: string) => Promise<void>;
}

const WEEKDAYS = [
  { idx: 0, label: 'Dom' },
  { idx: 1, label: 'Seg' },
  { idx: 2, label: 'Ter' },
  { idx: 3, label: 'Qua' },
  { idx: 4, label: 'Qui' },
  { idx: 5, label: 'Sex' },
  { idx: 6, label: 'Sáb' },
];

export const SettingsModal: React.FC<Props> = ({
  open,
  onClose,
  profile,
  professionals,
  onSaveProfile,
  onSaveProfessional,
  onDeleteProfessional,
}) => {
  const [section, setSection] = useState<'studio' | 'schedule' | 'team'>('studio');
  const [draft, setDraft] = useState<StudioProfile>(profile);
  const [monthlyGoalStr, setMonthlyGoalStr] = useState('');
  const [saving, setSaving] = useState(false);

  const [editingProfId, setEditingProfId] = useState<string | undefined>(undefined);
  const [profName, setProfName] = useState('');
  const [profSpecialty, setProfSpecialty] = useState('');
  const [profCommission, setProfCommission] = useState('40');
  const [profActive, setProfActive] = useState(true);
  const [showProfForm, setShowProfForm] = useState(false);

  React.useEffect(() => {
    if (open) {
      setDraft(profile);
      setMonthlyGoalStr(formatMoneyInput(profile.monthlyGoal || 0, true));
    }
  }, [open, profile]);

  if (!open) return null;

  const coverSrc = resolveCoverPhotoSrc(draft.coverPhotoBase64);
  const logoSrc = resolveCoverPhotoSrc(draft.logoPhotoBase64);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const base64 = await compressImageToBase64(file);
    setDraft((prev) => ({ ...prev, coverPhotoBase64: base64 }));
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const base64 = await compressSquareLogoToBase64(file);
    setDraft((prev) => ({ ...prev, logoPhotoBase64: base64 }));
  };

  const toggleClosedWeekday = (dayIdx: number) => {
    const current = draft.closedWeekdays || [];
    const exists = current.some((d) => Number(d) === dayIdx);
    const next = exists
      ? current.filter((d) => Number(d) !== dayIdx)
      : [...current, dayIdx];
    setDraft((prev) => ({ ...prev, closedWeekdays: next }));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({
        ...draft,
        address: (draft.address || '').trim(),
        pixKey: (draft.pixKey || '').trim(),
        cancellationPolicy: (draft.cancellationPolicy || '').trim(),
        monthlyGoal: parseMoneyInput(monthlyGoalStr),
        returnCycleDays: Math.max(1, Number(draft.returnCycleDays) || 21),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const openNewProf = () => {
    setEditingProfId(undefined);
    setProfName('');
    setProfSpecialty('');
    setProfCommission('40');
    setProfActive(true);
    setShowProfForm(true);
  };

  const openEditProf = (p: Professional) => {
    setEditingProfId(p.id);
    setProfName(p.name);
    setProfSpecialty(p.specialty);
    setProfCommission(String(p.commissionPercent));
    setProfActive(p.active);
    setShowProfForm(true);
  };

  const handleSaveProf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profName.trim()) return;
    await onSaveProfessional({
      id: editingProfId,
      name: profName.trim(),
      specialty: profSpecialty.trim(),
      commissionPercent: Number(profCommission) || 0,
      colorKey: draft.accentKey || 'copper',
      active: profActive,
    });
    setShowProfForm(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl copper-card p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-[#F8F5F2]">
              Perfil do Estúdio &amp; Equipe
            </h3>
            <p className="text-xs text-[#B5A89F]">Salvo localmente neste aparelho</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#B5A89F] hover:bg-[#261F1B] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="inline-flex rounded-xl border border-[#5C3D2E] bg-[#120F0E] p-1">
          <button
            type="button"
            onClick={() => setSection('studio')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              section === 'studio'
                ? 'bg-[#D88C63]/20 text-[#F3C3A3]'
                : 'text-[#B5A89F]'
            }`}
          >
            Perfil e Aparência
          </button>
          <button
            type="button"
            onClick={() => setSection('schedule')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              section === 'schedule'
                ? 'bg-[#D88C63]/20 text-[#F3C3A3]'
                : 'text-[#B5A89F]'
            }`}
          >
            Horários
          </button>
          <button
            type="button"
            onClick={() => setSection('team')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              section === 'team'
                ? 'bg-[#D88C63]/20 text-[#F3C3A3]'
                : 'text-[#B5A89F]'
            }`}
          >
            Equipe ({professionals.length})
          </button>
        </div>

        {section !== 'team' ? (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            {section === 'studio' ? (
              <>
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#B5A89F]">
                    Foto de Capa do Estúdio
                  </label>
                  <div className="relative h-36 rounded-2xl border border-[#5C3D2E] overflow-hidden bg-[#120F0E] flex items-center justify-center">
                    {coverSrc ? (
                      <img
                        src={coverSrc}
                        alt="Capa do Estúdio"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="text-xs text-[#8C583E]">Nenhuma foto de capa</span>
                    )}
                    <div className="absolute bottom-2 right-2 flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1916]/90 border border-[#5C3D2E] px-3 py-1.5 text-xs font-medium text-[#F3C3A3] shadow cursor-pointer">
                        <Camera className="w-3.5 h-3.5 text-[#D88C63]" />
                        <span>Alterar capa</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handleCoverUpload(e)}
                          className="hidden"
                        />
                      </label>
                      {coverSrc && (
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, coverPhotoBase64: '' }))}
                          className="rounded-xl bg-rose-600/90 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <div className="shrink-0">
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                      Logo do Estúdio (1:1)
                    </label>
                    <div className="relative w-24 h-24 aspect-square rounded-2xl border border-[#5C3D2E] bg-[#120F0E] overflow-hidden flex items-center justify-center group">
                      {logoSrc ? (
                        <img
                          src={logoSrc}
                          alt="Logo do Estúdio"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="text-center px-2 space-y-1">
                          <Camera className="w-5 h-5 text-[#D88C63] mx-auto" />
                          <span className="block text-[10px] font-medium text-[#8C583E]">
                            Logo 1:1
                          </span>
                        </div>
                      )}
                      <label
                        title="Enviar logo 1:1"
                        className="absolute inset-0 flex items-end justify-center p-1.5 bg-black/0 hover:bg-black/45 transition cursor-pointer"
                      >
                        <span className="rounded-lg bg-[#1E1916]/90 border border-[#5C3D2E] px-2 py-0.5 text-[10px] font-medium text-[#F3C3A3] opacity-90 group-hover:opacity-100">
                          {logoSrc ? 'Trocar' : 'Enviar'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handleLogoUpload(e)}
                          className="hidden"
                        />
                      </label>
                      {logoSrc && (
                        <button
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, logoPhotoBase64: '' }))}
                          aria-label="Remover logo"
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600/95 text-white flex items-center justify-center cursor-pointer shadow"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 w-full space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                        Nome do Espaço
                      </label>
                      <input
                        type="text"
                        required
                        value={draft.title}
                        onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                        className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                        Slogan / Subtítulo
                      </label>
                      <input
                        type="text"
                        value={draft.slogan}
                        onChange={(e) => setDraft((p) => ({ ...p, slogan: e.target.value }))}
                        className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                      Chave Pix (usada em recibos e cobranças)
                    </label>
                    <input
                      type="text"
                      placeholder="CPF, celular, e-mail ou chave aleatória"
                      value={draft.pixKey || ''}
                      onChange={(e) => setDraft((p) => ({ ...p, pixKey: e.target.value }))}
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                      Meta Mensal de Faturamento (R$)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="5.000,00"
                      value={monthlyGoalStr}
                      onChange={(e) => setMonthlyGoalStr(formatMoneyTyping(e.target.value))}
                      onBlur={() =>
                        setMonthlyGoalStr((prev) => (prev.trim() ? formatMoneyInput(prev) : ''))
                      }
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                    Endereço do Espaço / Salão (incluído nos lembretes)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Rua das Flores, 120 - Sala 4"
                    value={draft.address || ''}
                    onChange={(e) => setDraft((p) => ({ ...p, address: e.target.value }))}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                    Política de Atraso / Cancelamento (anexada no WhatsApp)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Ex: Tolerância de 15 min de atraso. Cancelamentos com até 24h de antecedência."
                    value={draft.cancellationPolicy || ''}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, cancellationPolicy: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-sm text-[#F8F5F2]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1.5">
                    Cor de Destaque Metálica
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {ACCENT_PALETTES.map((pal) => {
                      const active = draft.accentKey === pal.key;
                      return (
                        <button
                          key={pal.key}
                          type="button"
                          onClick={() => setDraft((p) => ({ ...p, accentKey: pal.key }))}
                          title={pal.label}
                          style={{ backgroundColor: pal.primary }}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-[#120F0E] cursor-pointer border border-[#F3C3A3]/40"
                        >
                          {active && <Check className="w-4 h-4 stroke-[3]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">Início</label>
                    <input
                      type="time"
                      value={draft.workStartTime}
                      onChange={(e) => setDraft((p) => ({ ...p, workStartTime: e.target.value }))}
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-sm text-[#F8F5F2] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">Fim</label>
                    <input
                      type="time"
                      value={draft.workEndTime}
                      onChange={(e) => setDraft((p) => ({ ...p, workEndTime: e.target.value }))}
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-sm text-[#F8F5F2] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">Pausa Início</label>
                    <input
                      type="time"
                      value={draft.breakStartTime}
                      onChange={(e) => setDraft((p) => ({ ...p, breakStartTime: e.target.value }))}
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-sm text-[#F8F5F2] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">Pausa Fim</label>
                    <input
                      type="time"
                      value={draft.breakEndTime}
                      onChange={(e) => setDraft((p) => ({ ...p, breakEndTime: e.target.value }))}
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2 text-sm text-[#F8F5F2] tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                      Intervalo da Grade (min)
                    </label>
                    <select
                      value={draft.slotIntervalMinutes}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, slotIntervalMinutes: Number(e.target.value) }))
                      }
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                    >
                      <option value={15}>15 min</option>
                      <option value={20}>20 min</option>
                      <option value={30}>30 min</option>
                      <option value={45}>45 min</option>
                      <option value={60}>60 min</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                      Antecedência Lembrete (min)
                    </label>
                    <input
                      type="number"
                      min="15"
                      step="15"
                      value={draft.reminderMinutes}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, reminderMinutes: Number(e.target.value) || 60 }))
                      }
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                      Ciclo de Retorno (dias)
                    </label>
                    <input
                      type="number"
                      min="7"
                      max="90"
                      value={draft.returnCycleDays ?? 21}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          returnCycleDays: Number(e.target.value) || 21,
                        }))
                      }
                      className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1.5">
                    Dias Fechados
                  </label>
                  <div className="grid grid-cols-7 gap-1.5">
                    {WEEKDAYS.map((w) => {
                      const closed = (draft.closedWeekdays || []).some(
                        (d) => Number(d) === w.idx,
                      );
                      return (
                        <button
                          key={w.idx}
                          type="button"
                          onClick={() => toggleClosedWeekday(w.idx)}
                          className={`rounded-xl border py-2 text-xs font-medium cursor-pointer ${
                            closed
                              ? 'border-rose-500/60 bg-rose-950/40 text-rose-300'
                              : 'border-[#5C3D2E] text-[#B5A89F]'
                          }`}
                        >
                          {w.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            <div className="flex items-center justify-between gap-3 border-t border-[#5C3D2E]/50 pt-4">
              <span className="text-[11px] text-[#B5A89F]">
                Exporte backups periódicos em Relatórios
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#5C3D2E] px-4 py-2.5 text-xs font-medium text-[#B5A89F] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="copper-btn-primary rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#B5A89F]">
                Gerencie profissionais e percentuais de comissão automática.
              </p>
              <button
                type="button"
                onClick={openNewProf}
                className="copper-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar
              </button>
            </div>

            {showProfForm && (
              <form
                onSubmit={handleSaveProf}
                className="rounded-xl border border-[#5C3D2E] bg-[#120F0E] p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Nome"
                    value={profName}
                    onChange={(e) => setProfName(e.target.value)}
                    className="rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3 py-2 text-sm text-[#F8F5F2]"
                  />
                  <input
                    type="text"
                    placeholder="Especialidade (ex: Manicure, Nail Designer)"
                    value={profSpecialty}
                    onChange={(e) => setProfSpecialty(e.target.value)}
                    className="rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3 py-2 text-sm text-[#F8F5F2]"
                  />
                  <input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Comissão (%)"
                    value={profCommission}
                    onChange={(e) => setProfCommission(e.target.value)}
                    className="rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3 py-2 text-sm text-[#F8F5F2] font-mono tabular-nums"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-[#F8F5F2] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={profActive}
                      onChange={(e) => setProfActive(e.target.checked)}
                      className="accent-[#D88C63]"
                    />
                    Profissional ativo na agenda
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowProfForm(false)}
                      className="px-3 py-1.5 text-xs rounded-lg border border-[#5C3D2E] text-[#B5A89F] cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="copper-btn-primary px-4 py-1.5 text-xs font-bold rounded-lg cursor-pointer"
                    >
                      Salvar
                    </button>
                  </div>
                </div>
              </form>
            )}

            {professionals.length === 0 ? (
              <div className="rounded-xl border border-[#5C3D2E]/60 p-6 text-center space-y-2">
                <Users className="w-6 h-6 text-[#D88C63] mx-auto" />
                <p className="text-xs text-[#B5A89F]">Nenhum profissional cadastrado.</p>
              </div>
            ) : (
              <div className="rounded-xl border border-[#5C3D2E]/60 divide-y divide-[#5C3D2E]/40">
                {professionals.map((p) => (
                  <div key={p.id} className="flex items-center justify-between p-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#F8F5F2]">
                        {p.name} {!p.active && <span className="text-[#8C583E]">(Inativo)</span>}
                      </p>
                      <p className="text-[#B5A89F]">
                        {p.specialty || 'Profissional'} · Comissão {p.commissionPercent}%
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditProf(p)}
                        className="p-2 rounded-lg text-[#B5A89F] hover:text-[#F3C3A3] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteProfessional(p.id)}
                        className="p-2 rounded-lg text-[#8C583E] hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
