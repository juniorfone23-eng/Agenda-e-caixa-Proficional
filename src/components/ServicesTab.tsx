import React, { useMemo, useState } from 'react';
import { Briefcase, Check, Edit3, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import type { AccentPalette, ServiceItem } from '../types';
import { formatCurrency, formatMoneyInput, formatMoneyTyping, parseMoneyInput } from '../utils/format';

interface Props {
  accent: AccentPalette;
  services: ServiceItem[];
  onSaveService: (service: Omit<ServiceItem, 'id'> & { id?: string }) => Promise<void>;
  onDeleteService: (id: string) => Promise<void>;
}

const DEFAULT_CATEGORIES = [
  'Manicure & Pedicure',
  'Esmaltação em Gel',
  'Blindagem & Banho de Gel',
  'Alongamento',
  'Manutenção & Remoção',
  'Nail Art & Decoração',
  'Spa dos Pés & Mãos',
  'Combos & Pacotes',
  'Sobrancelhas',
  'Cílios',
  'Depilação & Estética',
  'Cabelo & Escova',
  'Geral',
];

interface SuggestedServiceTemplate {
  key: string;
  name: string;
  category: string;
  durationMinutes: number;
  price: number;
}

const SUGGESTED_SERVICES: SuggestedServiceTemplate[] = [
  { key: 'manicure', name: 'Manicure Tradicional', category: 'Manicure & Pedicure', durationMinutes: 45, price: 40 },
  { key: 'pedicure', name: 'Pedicure Tradicional', category: 'Manicure & Pedicure', durationMinutes: 45, price: 45 },
  { key: 'mao_pe', name: 'Combo Mão + Pé Tradicional', category: 'Combos & Pacotes', durationMinutes: 90, price: 80 },
  { key: 'esm_gel_mao', name: 'Esmaltação em Gel (Mãos)', category: 'Esmaltação em Gel', durationMinutes: 60, price: 75 },
  { key: 'esm_gel_pe', name: 'Esmaltação em Gel (Pés)', category: 'Esmaltação em Gel', durationMinutes: 60, price: 80 },
  { key: 'blindagem', name: 'Blindagem / Banho de Gel', category: 'Blindagem & Banho de Gel', durationMinutes: 75, price: 95 },
  { key: 'fibra', name: 'Alongamento Fibra de Vidro', category: 'Alongamento', durationMinutes: 150, price: 180 },
  { key: 'gel_moldado', name: 'Alongamento em Gel Moldado / F1', category: 'Alongamento', durationMinutes: 135, price: 165 },
  { key: 'manutencao', name: 'Manutenção de Alongamento', category: 'Manutenção & Remoção', durationMinutes: 90, price: 110 },
  { key: 'remocao', name: 'Remoção Segura + Hidratação', category: 'Manutenção & Remoção', durationMinutes: 40, price: 50 },
  { key: 'nail_art', name: 'Nail Art / Encapsulada (Adicional)', category: 'Nail Art & Decoração', durationMinutes: 20, price: 15 },
  { key: 'spa_pes', name: 'Spa dos Pés (Plástica + Esfoliação)', category: 'Spa dos Pés & Mãos', durationMinutes: 50, price: 70 },
  { key: 'sobrancelha', name: 'Design de Sobrancelhas', category: 'Sobrancelhas', durationMinutes: 30, price: 45 },
  { key: 'lash', name: 'Lash Lifting', category: 'Cílios', durationMinutes: 60, price: 110 },
];

export const ServicesTab: React.FC<Props> = ({
  accent,
  services,
  onSaveService,
  onDeleteService,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [category, setCategory] = useState(DEFAULT_CATEGORIES[0]);
  const [customCategoryMode, setCustomCategoryMode] = useState(false);

  const [catalogOpen, setCatalogOpen] = useState(false);
  const [selectedTemplates, setSelectedTemplates] = useState<string[]>([]);
  const [importingCatalog, setImportingCatalog] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const s of services) {
      set.add(s.category || 'Geral');
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [services]);

  const allCategoryOptions = useMemo(
    () => Array.from(new Set([...DEFAULT_CATEGORIES, ...categories])),
    [categories],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (categoryFilter !== 'all' && (s.category || 'Geral') !== categoryFilter) {
        return false;
      }
      if (q) {
        return (
          s.name.toLowerCase().includes(q) ||
          (s.category || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [services, categoryFilter, search]);

  const grouped = useMemo(() => {
    const map = new Map<string, ServiceItem[]>();
    for (const s of filtered) {
      const cat = s.category || 'Geral';
      const arr = map.get(cat) || [];
      arr.push(s);
      map.set(cat, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
  }, [filtered]);

  const openNew = () => {
    setEditingId(undefined);
    setName('');
    setPrice('');
    setDurationMinutes('60');
    const initialCat = categoryFilter !== 'all' ? categoryFilter : DEFAULT_CATEGORIES[0];
    setCategory(initialCat);
    setCustomCategoryMode(!allCategoryOptions.includes(initialCat));
    setModalOpen(true);
  };

  const openEdit = (srv: ServiceItem) => {
    setEditingId(srv.id);
    setName(srv.name);
    setPrice(formatMoneyInput(srv.price, true));
    setDurationMinutes(String(srv.durationMinutes || 30));
    const srvCat = srv.category || 'Geral';
    setCategory(srvCat);
    setCustomCategoryMode(!allCategoryOptions.includes(srvCat));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onSaveService({
      id: editingId,
      name: name.trim(),
      price: parseMoneyInput(price),
      durationMinutes: Math.max(5, Number(durationMinutes) || 30),
      category: category.trim() || 'Geral',
    });
    setModalOpen(false);
  };

  const existingNamesSet = useMemo(
    () => new Set(services.map((s) => s.name.trim().toLowerCase())),
    [services],
  );

  const openCatalog = () => {
    const missingKeys = SUGGESTED_SERVICES.filter(
      (t) => !existingNamesSet.has(t.name.trim().toLowerCase()),
    ).map((t) => t.key);
    setSelectedTemplates(missingKeys.slice(0, 8));
    setCatalogOpen(true);
  };

  const toggleTemplate = (key: string) => {
    setSelectedTemplates((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleImportCatalog = async () => {
    if (selectedTemplates.length === 0) return;
    setImportingCatalog(true);
    try {
      const toCreate = SUGGESTED_SERVICES.filter(
        (t) =>
          selectedTemplates.includes(t.key) &&
          !existingNamesSet.has(t.name.trim().toLowerCase()),
      );
      for (const tpl of toCreate) {
        await onSaveService({
          name: tpl.name,
          category: tpl.category,
          durationMinutes: tpl.durationMinutes,
          price: tpl.price,
        });
      }
      setCatalogOpen(false);
    } finally {
      setImportingCatalog(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#B5A89F] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar serviço ou categoria..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-[#5C3D2E] bg-[#1E1916] pl-10 pr-4 py-2.5 text-sm text-[#F8F5F2] placeholder:text-[#8C583E]"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openCatalog}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3.5 py-2.5 text-xs font-semibold text-[#F3C3A3] hover:border-[#D88C63] transition cursor-pointer whitespace-nowrap min-h-[42px]"
          >
            <Sparkles className="w-4 h-4 text-[#D88C63]" />
            <span>Modelos Prontos</span>
          </button>
          <button
            type="button"
            onClick={openNew}
            style={{ background: `linear-gradient(135deg, ${accent.primary} 0%, ${accent.hover} 100%)` }}
            className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-[#120F0E] hover:brightness-105 transition cursor-pointer whitespace-nowrap min-h-[42px] shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Serviço</span>
          </button>
        </div>
      </div>

      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
              categoryFilter === 'all'
                ? 'border-[#D88C63] bg-[#D88C63]/20 text-[#F3C3A3]'
                : 'border-[#5C3D2E] bg-[#1E1916] text-[#B5A89F] hover:text-[#F8F5F2]'
            }`}
          >
            Todas ({services.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                categoryFilter === cat
                  ? 'border-[#D88C63] bg-[#D88C63]/20 text-[#F3C3A3]'
                  : 'border-[#5C3D2E] bg-[#1E1916] text-[#B5A89F] hover:text-[#F8F5F2]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {grouped.length === 0 ? (
        <div className="copper-card rounded-[20px] p-10 text-center space-y-4">
          <Briefcase className="w-8 h-8 text-[#D88C63] mx-auto" />
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-[#F8F5F2]">
              Nenhum serviço cadastrado
            </p>
            <p className="text-xs text-[#B5A89F] max-w-md mx-auto">
              Adicione seus procedimentos manualmente ou importe os modelos prontos de manicure, alongamento, esmaltação em gel e spa dos pés.
            </p>
          </div>
          <button
            type="button"
            onClick={openCatalog}
            className="copper-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Escolher Modelos Prontos</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(([catName, items]) => (
            <section key={catName} className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="font-display text-sm font-semibold text-[#F3C3A3]">{catName}</h3>
                <span className="text-xs text-[#B5A89F] tabular-nums">
                  {items.length} {items.length === 1 ? 'serviço' : 'serviços'}
                </span>
              </div>

              <div className="copper-card rounded-[20px] divide-y divide-[#5C3D2E]/40 overflow-hidden">
                {items.map((srv) => (
                  <div
                    key={srv.id}
                    className="flex items-center justify-between gap-4 p-4 hover:bg-[#261F1B]/60 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F8F5F2] truncate">{srv.name}</p>
                      <p className="text-xs text-[#B5A89F] tabular-nums">
                        Duração: {srv.durationMinutes} min
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-bold tabular-nums text-[#F3C3A3]">
                        {formatCurrency(srv.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEdit(srv)}
                        className="p-2 rounded-lg text-[#B5A89F] hover:text-[#F3C3A3] hover:bg-[#261F1B] cursor-pointer"
                        aria-label="Editar serviço"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {confirmDeleteId === srv.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            void onDeleteService(srv.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium cursor-pointer"
                        >
                          Confirmar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(srv.id)}
                          className="p-2 rounded-lg text-[#8C583E] hover:text-rose-400 hover:bg-[#261F1B] cursor-pointer"
                          aria-label="Excluir serviço"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Modal: New / Edit Service */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl copper-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F8F5F2]">
                {editingId ? 'Editar Serviço' : 'Novo Serviço'}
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
                <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                  Nome do Serviço
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Manicure + Pedicure / Alongamento em Gel"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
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
                    placeholder="120,00"
                    value={price}
                    onChange={(e) => setPrice(formatMoneyTyping(e.target.value))}
                    onBlur={() => setPrice((prev) => (prev.trim() ? formatMoneyInput(prev) : ''))}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B5A89F] mb-1">
                    Duração (min)
                  </label>
                  <input
                    type="number"
                    required
                    min="5"
                    step="5"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2] font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#B5A89F]">Categoria</label>
                <select
                  value={customCategoryMode ? '__custom__' : category}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__custom__') {
                      setCustomCategoryMode(true);
                      setCategory('');
                    } else {
                      setCustomCategoryMode(false);
                      setCategory(val);
                    }
                  }}
                  className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                >
                  {allCategoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="__custom__">+ Outra categoria (digitar)...</option>
                </select>
                {customCategoryMode && (
                  <input
                    type="text"
                    required
                    placeholder="Digite o nome da nova categoria"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#5C3D2E] bg-[#120F0E] px-3 py-2.5 text-sm text-[#F8F5F2]"
                  />
                )}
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

      {/* Modal: Suggested Starter Services Catalog */}
      {catalogOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl copper-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F8F5F2]">
                  Modelos Prontos de Beleza
                </h3>
                <p className="text-xs text-[#B5A89F]">
                  Selecione os procedimentos para adicionar (depois você pode ajustar os preços).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCatalogOpen(false)}
                className="p-2 rounded-lg text-[#B5A89F] hover:bg-[#261F1B] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#B5A89F] tabular-nums">
                {selectedTemplates.length} selecionado(s)
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedTemplates(
                      SUGGESTED_SERVICES.filter(
                        (t) => !existingNamesSet.has(t.name.trim().toLowerCase()),
                      ).map((t) => t.key),
                    )
                  }
                  className="text-[#D88C63] hover:text-[#F3C3A3] font-medium cursor-pointer"
                >
                  Marcar disponíveis
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTemplates([])}
                  className="text-[#B5A89F] hover:text-[#F8F5F2] cursor-pointer"
                >
                  Limpar
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto rounded-xl border border-[#5C3D2E] bg-[#120F0E] divide-y divide-[#5C3D2E]/40">
              {SUGGESTED_SERVICES.map((tpl) => {
                const alreadyExists = existingNamesSet.has(tpl.name.trim().toLowerCase());
                const checked = selectedTemplates.includes(tpl.key);
                return (
                  <label
                    key={tpl.key}
                    className={`flex items-center justify-between gap-3 px-3.5 py-3 text-xs ${
                      alreadyExists ? 'opacity-50 cursor-not-allowed' : 'hover:bg-[#1E1916] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        disabled={alreadyExists}
                        checked={alreadyExists || checked}
                        onChange={() => toggleTemplate(tpl.key)}
                        className="accent-[#D88C63]"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#F8F5F2] truncate">{tpl.name}</p>
                        <p className="text-[11px] text-[#B5A89F] truncate">
                          {tpl.category} · {tpl.durationMinutes} min
                          {alreadyExists ? ' · Já cadastrado' : ''}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-[#F3C3A3] shrink-0">
                      {formatCurrency(tpl.price)}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCatalogOpen(false)}
                className="rounded-xl border border-[#5C3D2E] px-4 py-2.5 text-xs font-medium text-[#B5A89F] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={importingCatalog || selectedTemplates.length === 0}
                onClick={() => void handleImportCatalog()}
                className="copper-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>
                  {importingCatalog
                    ? 'Adicionando...'
                    : `Adicionar (${selectedTemplates.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
