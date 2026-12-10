import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  FileJson,
  Printer,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type {
  AccentPalette,
  Appointment,
  CashEntry,
  Client,
  Professional,
  ServiceItem,
  StudioProfile,
} from '../types';
import { exportCashEntriesCsv, formatCurrency } from '../utils/format';

interface Props {
  profile: StudioProfile;
  accent: AccentPalette;
  appointments: Appointment[];
  cashEntries: CashEntry[];
  clients: Client[];
  services: ServiceItem[];
  professionals: Professional[];
  onExportBackupJson: () => void;
  onImportBackupJson: (rawJson: string) => Promise<{ imported: number }>;
}

export const ReportsTab: React.FC<Props> = ({
  profile,
  appointments,
  cashEntries,
  clients,
  services,
  professionals,
  onExportBackupJson,
  onImportBackupJson,
}) => {
  const [subTab, setSubTab] = useState<'analytics' | 'backup'>('analytics');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Monthly revenue evolution (last 6 months)
  const monthlyEvolution = useMemo(() => {
    const now = new Date();
    const months: Array<{ key: string; label: string; income: number; expense: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(d);
      months.push({ key, label: label.replace('.', ''), income: 0, expense: 0 });
    }
    for (const e of cashEntries) {
      const ym = e.dateIso.slice(0, 7);
      const bucket = months.find((m) => m.key === ym);
      if (bucket) {
        if (e.type === 'income') bucket.income += e.amount;
        else bucket.expense += e.amount;
      }
    }
    const maxVal = Math.max(100, ...months.map((m) => Math.max(m.income, m.expense)));
    return { months, maxVal };
  }, [cashEntries]);

  // Top services by revenue
  const topServices = useMemo(() => {
    const map = new Map<string, { name: string; count: number; total: number }>();
    for (const a of appointments) {
      if (a.status !== 'completed') continue;
      const key = a.serviceName || 'Atendimento';
      const cur = map.get(key) || { name: key, count: 0, total: 0 };
      cur.count += 1;
      cur.total += a.price || 0;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total).slice(0, 6);
  }, [appointments]);

  // Team Commission Payouts
  const commissionReport = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; count: number; gross: number; commission: number }
    >();
    for (const e of cashEntries) {
      if (e.type !== 'income' || !e.professionalName) continue;
      const key = e.professionalId || e.professionalName;
      const cur = map.get(key) || {
        id: key,
        name: e.professionalName,
        count: 0,
        gross: 0,
        commission: 0,
      };
      cur.count += 1;
      cur.gross += e.amount;
      cur.commission += e.commissionAmount || 0;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.gross - a.gross);
  }, [cashEntries]);

  // Overall KPI metrics
  const overall = useMemo(() => {
    const completed = appointments.filter((a) => a.status === 'completed');
    const totalRevenue = cashEntries
      .filter((c) => c.type === 'income')
      .reduce((acc, c) => acc + c.amount, 0);
    const avgTicket =
      completed.length > 0
        ? completed.reduce((acc, a) => acc + a.price, 0) / completed.length
        : 0;
    const completionRate =
      appointments.length > 0
        ? (completed.length / appointments.filter((a) => a.status !== 'cancelled').length || 0) * 100
        : 0;

    return {
      totalRevenue,
      avgTicket,
      completedCount: completed.length,
      completionRate: Math.min(100, Number.isFinite(completionRate) ? completionRate : 0),
    };
  }, [appointments, cashEntries]);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportStatus(null);
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await onImportBackupJson(text);
      setImportStatus(`Backup restaurado com sucesso (${res.imported} registros sincronizados).`);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Arquivo de backup inválido.',
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="inline-flex items-center rounded-xl border border-[#5C3D2E] bg-[#1E1916] p-1">
          <button
            type="button"
            onClick={() => setSubTab('analytics')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
              subTab === 'analytics'
                ? 'bg-[#D88C63]/20 text-[#F3C3A3] border border-[#D88C63]/40'
                : 'text-[#B5A89F] hover:text-[#F8F5F2]'
            }`}
          >
            Faturamento &amp; Equipe
          </button>
          <button
            type="button"
            onClick={() => setSubTab('backup')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer whitespace-nowrap ${
              subTab === 'backup'
                ? 'bg-[#D88C63]/20 text-[#F3C3A3] border border-[#D88C63]/40'
                : 'text-[#B5A89F] hover:text-[#F8F5F2]'
            }`}
          >
            Backup Local
          </button>
        </div>

        {subTab === 'analytics' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportCashEntriesCsv(cashEntries, 'relatorio-completo.csv')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3.5 py-2 text-xs font-medium text-[#F3C3A3] hover:border-[#D88C63] cursor-pointer min-h-[40px]"
            >
              <Download className="w-4 h-4 text-[#D88C63]" />
              <span>Exportar CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3.5 py-2 text-xs font-medium text-[#F3C3A3] hover:border-[#D88C63] cursor-pointer min-h-[40px]"
            >
              <Printer className="w-4 h-4 text-[#D88C63]" />
              <span>Imprimir / PDF</span>
            </button>
          </div>
        )}
      </div>

      {subTab === 'backup' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="copper-card rounded-[20px] p-6 space-y-4">
            <div className="flex items-center gap-3">
              <FileJson className="w-6 h-6 text-[#D88C63]" />
              <div>
                <h3 className="font-display text-base font-bold text-[#F8F5F2]">
                  Exportar Backup Completo
                </h3>
                <p className="text-xs text-[#B5A89F]">
                  Baixe um arquivo JSON com todos os seus dados salvos neste aparelho.
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-[#5C3D2E]/60 bg-[#120F0E] p-3 text-xs text-[#B5A89F] space-y-1 tabular-nums">
              <p>Clientes: <strong className="text-[#F8F5F2]">{clients.length}</strong></p>
              <p>Serviços: <strong className="text-[#F8F5F2]">{services.length}</strong></p>
              <p>Agendamentos: <strong className="text-[#F8F5F2]">{appointments.length}</strong></p>
              <p>Lançamentos de Caixa: <strong className="text-[#F8F5F2]">{cashEntries.length}</strong></p>
              <p>Profissionais: <strong className="text-[#F8F5F2]">{professionals.length}</strong></p>
            </div>
            <button
              type="button"
              onClick={onExportBackupJson}
              className="copper-btn-primary w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Backup (.json)</span>
            </button>
          </div>

          <div className="copper-card rounded-[20px] p-6 space-y-4">
            <div className="flex items-center gap-3">
              <Upload className="w-6 h-6 text-[#D88C63]" />
              <div>
                <h3 className="font-display text-base font-bold text-[#F8F5F2]">
                  Importar Backup
                </h3>
                <p className="text-xs text-[#B5A89F]">
                  Restaure dados de um arquivo .json diretamente para este aparelho.
                </p>
              </div>
            </div>

            <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#5C3D2E] bg-[#120F0E] p-6 text-center hover:border-[#D88C63] transition cursor-pointer">
              <Upload className="w-6 h-6 text-[#D88C63]" />
              <span className="text-xs font-semibold text-[#F3C3A3]">
                Selecionar arquivo de backup (.json)
              </span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
            </label>

            {importStatus && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{importStatus}</span>
              </div>
            )}
            {importError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-300">
                {importError}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'analytics' && (
        <div className="space-y-6">
          <div className="hidden print-only border-b border-slate-300 pb-4">
            <h1 className="text-xl font-bold">{profile.title} — Relatório de Faturamento</h1>
          </div>

          {/* 4-column summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="copper-card rounded-2xl p-4 space-y-1">
              <p className="text-xs text-[#B5A89F]">Faturamento Acumulado</p>
              <p className="font-mono text-xl font-bold tabular-nums text-[#F8F5F2]">
                {formatCurrency(overall.totalRevenue)}
              </p>
            </div>
            <div className="copper-card rounded-2xl p-4 space-y-1">
              <p className="text-xs text-[#B5A89F]">Ticket Médio</p>
              <p className="font-mono text-xl font-bold tabular-nums text-[#F3C3A3]">
                {formatCurrency(overall.avgTicket)}
              </p>
            </div>
            <div className="copper-card rounded-2xl p-4 space-y-1">
              <p className="text-xs text-[#B5A89F]">Atendimentos Pagos</p>
              <p className="font-mono text-xl font-bold tabular-nums text-emerald-400">
                {overall.completedCount}
              </p>
            </div>
            <div className="copper-card rounded-2xl p-4 space-y-1">
              <p className="text-xs text-[#B5A89F]">Taxa de Conclusão</p>
              <p className="font-mono text-xl font-bold tabular-nums text-[#D88C63]">
                {overall.completionRate.toFixed(0)}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 6-Month Copper Evolution Chart */}
            <div className="lg:col-span-7 copper-card rounded-[20px] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#D88C63]" />
                  <h3 className="font-display text-sm font-semibold text-[#F8F5F2]">
                    Evolução Semestral (6 meses)
                  </h3>
                </div>
                <span className="text-xs text-[#B5A89F]">Entradas vs Saídas</span>
              </div>

              <div className="grid grid-cols-6 gap-2 items-end h-48 pt-4">
                {monthlyEvolution.months.map((m) => {
                  const incH = Math.round((m.income / monthlyEvolution.maxVal) * 100);
                  const expH = Math.round((m.expense / monthlyEvolution.maxVal) * 100);
                  return (
                    <div key={m.key} className="flex flex-col items-center gap-2 h-full justify-end">
                      <div className="w-full flex items-end justify-center gap-1.5 h-36">
                        <div
                          className="w-4 sm:w-5 rounded-t transition-all"
                          style={{
                            height: `${Math.max(m.income > 0 ? 8 : 3, incH)}%`,
                            background: 'linear-gradient(180deg, #F3C3A3 0%, #D88C63 100%)',
                          }}
                          title={`Entradas: ${formatCurrency(m.income)}`}
                        />
                        <div
                          className="w-4 sm:w-5 rounded-t bg-rose-500/70 transition-all"
                          style={{ height: `${Math.max(m.expense > 0 ? 8 : 3, expH)}%` }}
                          title={`Saídas: ${formatCurrency(m.expense)}`}
                        />
                      </div>
                      <span className="text-[11px] font-medium capitalize text-[#B5A89F]">
                        {m.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Top Services */}
            <div className="lg:col-span-5 copper-card rounded-[20px] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#D88C63]" />
                <h3 className="font-display text-sm font-semibold text-[#F8F5F2]">
                  Serviços Mais Rentáveis
                </h3>
              </div>

              {topServices.length === 0 ? (
                <p className="text-xs text-[#B5A89F] py-8 text-center">
                  Conclua atendimentos na Agenda para gerar o ranking.
                </p>
              ) : (
                <div className="divide-y divide-[#5C3D2E]/40">
                  {topServices.map((s) => (
                    <div key={s.name} className="py-2.5 flex items-center justify-between text-xs gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#F8F5F2] truncate">{s.name}</p>
                        <p className="text-[#B5A89F] tabular-nums">
                          {s.count} {s.count === 1 ? 'atendimento' : 'atendimentos'}
                        </p>
                      </div>
                      <span className="font-mono font-bold tabular-nums text-[#F3C3A3] shrink-0">
                        {formatCurrency(s.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Team Commission Report */}
          {commissionReport.length > 0 && (
            <div className="copper-card rounded-[20px] p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#F8F5F2]">
                Repasses da Equipe (Comissões)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#5C3D2E]/60 text-[#B5A89F]">
                      <th className="py-2 pr-4 font-medium">Profissional</th>
                      <th className="py-2 px-4 font-medium text-right">Atendimentos</th>
                      <th className="py-2 px-4 font-medium text-right">Faturamento</th>
                      <th className="py-2 pl-4 font-medium text-right">Comissão a Repassar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#5C3D2E]/40">
                    {commissionReport.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2.5 pr-4 font-semibold text-[#F8F5F2]">{row.name}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#B5A89F]">
                          {row.count}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#F8F5F2]">
                          {formatCurrency(row.gross)}
                        </td>
                        <td className="py-2.5 pl-4 text-right font-mono font-bold tabular-nums text-[#F3C3A3]">
                          {formatCurrency(row.commission)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
