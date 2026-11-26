import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
    let readable = 'Ocorreu um erro inesperado ao processar esta operação.';
    if (error?.message?.includes('Quota exceeded')) {
      readable =
        'Limite diário de leitura do banco de dados atingido. A cota será redefinida amanhã.';
    } else if (
      error?.message?.includes('Missing or insufficient permissions') ||
      error?.message?.includes('permission-denied')
    ) {
      readable =
        'Acesso não autorizado para esta ação. Verifique se você está conectado com sua conta verificada.';
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-zinc-200 rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto mb-5 text-amber-800">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="font-display text-3xl font-bold text-zinc-900 mb-2">
              Algo interrompeu a sessão
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-zinc-900 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Recarregar aplicativo
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
