import { LOGO_URL } from '@/lib/appPaths';

export function EnvironmentConfigurationScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-50 p-5">
      <section className="w-full max-w-lg rounded-2xl border border-surface-200 bg-white p-6 text-center shadow-card sm:p-8">
        <img
          src={LOGO_URL}
          alt="AD Novo Tempo"
          className="mx-auto h-20 w-auto object-contain"
        />
        <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.16em] text-primary-600">
          Configuração necessária
        </p>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-surface-950">
          O sistema não encontrou o arquivo de conexão
        </h1>
        <p className="mt-3 text-sm leading-6 text-surface-600">
          No computador, confirme o arquivo <code className="rounded bg-surface-100 px-1.5 py-0.5 font-bold">.env</code>.
          No Netlify, cadastre <strong>VITE_SUPABASE_URL</strong> e <strong>VITE_SUPABASE_ANON_KEY</strong> nas variáveis
          de ambiente e faça uma nova publicação sem o cache do build.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-primary-700 px-5 text-sm font-bold text-white transition hover:bg-primary-800"
        >
          Recarregar página
        </button>
      </section>
    </main>
  );
}
