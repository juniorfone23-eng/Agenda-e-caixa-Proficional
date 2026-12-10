import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Erro inesperado na aplicação.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error) {
        readable = `Erro de permissão ou dados (${parsed.operationType || 'operação'}): ${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#120F0E] p-6">
          <div className="max-w-md w-full rounded-2xl copper-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#F8F5F2]">
              Algo interrompeu a sincronização
            </h2>
            <p className="text-sm text-[#B5A89F] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="copper-btn-primary w-full py-2.5 px-4 rounded-xl text-sm font-bold transition cursor-pointer"
            >
              Recarregar aplicativo
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
