import React, { useState } from 'react';
import { Download, PlusSquare, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface Props {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<Props> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3.5 py-2 text-xs font-medium text-[#F3C3A3] hover:bg-[#261F1B] transition whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
        title="Instalar aplicativo no dispositivo"
      >
        <Download className="w-4 h-4 text-[#D88C63]" />
        <span>{compact ? 'Instalar' : 'Instalar App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-[#5C3D2E] bg-[#1E1916] px-3.5 py-2 text-xs font-medium text-[#F3C3A3] hover:bg-[#261F1B] transition whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
        >
          <Download className="w-4 h-4 text-[#D88C63]" />
          <span>{compact ? 'Instalar' : 'Instalar no iPhone'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
            <div className="w-full max-w-sm rounded-t-3xl sm:rounded-2xl copper-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-[#F8F5F2]">
                  Instalar no iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-2 rounded-lg text-[#B5A89F] hover:bg-[#261F1B] cursor-pointer"
                  aria-label="Fechar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-3 text-sm text-[#B5A89F]">
                <li className="flex items-start gap-3">
                  <Share className="w-5 h-5 shrink-0 text-[#D88C63] mt-0.5" />
                  <span>
                    1. Toque no botão <strong className="text-[#F8F5F2]">Compartilhar</strong> na barra do Safari.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <PlusSquare className="w-5 h-5 shrink-0 text-[#D88C63] mt-0.5" />
                  <span>
                    2. Role para baixo e toque em <strong className="text-[#F8F5F2]">Adicionar à Tela de Início</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full copper-btn-primary rounded-xl py-2.5 text-sm font-bold transition cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
