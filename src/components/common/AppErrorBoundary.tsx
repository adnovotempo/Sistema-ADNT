import { LOGO_URL } from '@/lib/appPaths';
import { isChunkLoadError, reloadOncePerBuild } from '@/lib/appUpdate';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Falha inesperada ao renderizar o sistema.', error, info);
    // Pedaço do sistema que sumiu depois de uma publicação: busca a versão nova.
    if (isChunkLoadError(error)) reloadOncePerBuild();
  }

  private reloadWithoutOldCache = async () => {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.update()));
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="flex min-h-screen items-center justify-center bg-surface-50 p-5">
        <section className="w-full max-w-lg rounded-2xl border border-surface-200 bg-white p-6 text-center shadow-card sm:p-8">
          <img
            src={LOGO_URL}
            alt="AD Novo Tempo"
            className="mx-auto h-20 w-auto object-contain"
          />
          <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.16em] text-primary-600">
            Recuperação do sistema
          </p>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-surface-950">
            Não foi possível abrir esta tela
          </h1>
          <p className="mt-3 text-sm leading-6 text-surface-600">
            Atualize a página para carregar a versão mais recente. Se o problema continuar, feche o sistema e abra de novo ou avise a secretaria.
          </p>
          <button
            type="button"
            onClick={() => void this.reloadWithoutOldCache()}
            className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-primary-700 px-5 text-sm font-bold text-white transition hover:bg-primary-800"
          >
            Atualizar e tentar novamente
          </button>
        </section>
      </main>
    );
  }
}
