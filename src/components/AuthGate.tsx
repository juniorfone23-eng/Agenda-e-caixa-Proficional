import React from 'react';
import { BarChart3, Calendar, ShieldCheck, Smartphone, Wallet } from 'lucide-react';
import { APP_ICON_PATH } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface Props {
  onLogin: () => void;
  authError: string | null;
}

export const AuthGate: React.FC<Props> = ({ onLogin, authError }) => {
  return (
    <div className="min-h-screen bg-[#120F0E] text-[#F8F5F2] flex flex-col justify-between p-6 md:p-10">
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src={APP_ICON_PATH}
            alt="Agenda & Caixa Pro"
            className="w-10 h-10 rounded-xl border border-[#5C3D2E] object-cover"
            referrerPolicy="no-referrer"
          />
          <span className="font-display text-base sm:text-lg font-bold tracking-tight whitespace-nowrap text-[#F8F5F2]">
            AGENDA &amp; CAIXA PRO
          </span>
        </div>
        <PWAInstallButton />
      </header>

      <main className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center my-10">
        <div className="lg:col-span-7 space-y-6">
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#F8F5F2] leading-tight [text-wrap:balance]">
            Controle total de atendimentos, clientes e caixa para manicures e beleza.
          </h1>
          <p className="text-base text-[#B5A89F] max-w-xl leading-relaxed">
            Entre com a mesma conta Google do seu aplicativo Android para sincronizar horários, carteira de clientes, caixa mensal e relatórios em qualquer computador ou iPhone.
          </p>

          {authError && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200">
              {authError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={onLogin}
              className="copper-btn-primary inline-flex items-center justify-center gap-3 rounded-2xl px-6 py-3.5 text-sm font-bold transition cursor-pointer min-h-[48px]"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>Entrar com Google</span>
            </button>
            <div className="flex items-center gap-2 text-xs text-[#B5A89F]">
              <ShieldCheck className="w-4 h-4 text-[#D88C63]" />
              <span>Sincronizado com sua nuvem e backup local</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 copper-card rounded-[20px] p-6 space-y-5">
          <div className="flex items-center gap-4 border-b border-[#5C3D2E]/60 pb-4">
            <img
              src={APP_ICON_PATH}
              alt="Agenda & Caixa Pro"
              className="w-14 h-14 rounded-2xl border border-[#5C3D2E] object-cover shrink-0"
              referrerPolicy="no-referrer"
            />
            <div>
              <h2 className="font-display text-base font-bold text-[#F8F5F2]">
                AGENDA &amp; CAIXA PRO
              </h2>
              <p className="text-xs text-[#B5A89F]">
                Android · iPhone (Safari PWA) · Computador
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Calendar className="w-5 h-5 text-[#D88C63] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#F8F5F2]">Agenda &amp; Horários Livres</p>
                <p className="text-xs text-[#B5A89F]">
                  Visão diária e semanal, bloqueios, múltiplos serviços e lembretes no WhatsApp.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Wallet className="w-5 h-5 text-[#D88C63] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#F8F5F2]">Caixa &amp; Valores a Receber</p>
                <p className="text-xs text-[#B5A89F]">
                  Resumo mensal, curva de evolução financeira e lançamentos recorrentes.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <BarChart3 className="w-5 h-5 text-[#D88C63] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#F8F5F2]">Clientes, Serviços &amp; Relatórios</p>
                <p className="text-xs text-[#B5A89F]">
                  Histórico de atendimentos, comissões da equipe e backup em JSON, CSV e PDF.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Smartphone className="w-5 h-5 text-[#D88C63] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#F8F5F2]">Instalável como App (PWA)</p>
                <p className="text-xs text-[#B5A89F]">
                  Fixe na tela inicial do iPhone ou na área de trabalho com funcionamento fluido.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto text-xs text-[#B5A89F]/80 flex flex-wrap items-center justify-between gap-4 border-t border-[#5C3D2E]/50 pt-4">
        <span>Agenda &amp; Caixa Pro</span>
        <span>Nuvem Firebase em tempo real + Cache local</span>
      </footer>
    </div>
  );
};
