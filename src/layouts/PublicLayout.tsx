import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ArrowRight, Church, Menu, ShieldCheck, UserRound, X } from 'lucide-react';

const links = [
  { label: 'Início', path: '/' },
  { label: 'A igreja', path: '/igreja' },
  { label: 'Congregações', path: '/congregacoes' },
  { label: 'Missões', path: '/missoes' },
  { label: 'Agenda', path: '/agenda' },
  { label: 'Vídeos', path: '/videos' },
  { label: 'Contato', path: '/contato' },
];

const loginButtonBase =
  'inline-flex items-center justify-center gap-2 font-semibold transition focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55';

export function PublicLayout() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen flex-col bg-white text-surface-900">
      <header className="sticky top-0 z-40 border-b border-surface-200/80 bg-white/95 backdrop-blur">
        <div className="container-page flex h-[76px] items-center justify-between">
          <Link to="/" className="flex items-center gap-3" onClick={() => setOpen(false)}>
            <img src="/Logo_AD_Novo_Tempo_transparente.png" alt="AD Novo Tempo" className="h-11 w-auto object-contain" />
            <span className="hidden leading-tight sm:block">
              <span className="block font-display text-sm font-extrabold text-surface-950">AD Novo Tempo</span>
              <span className="block text-[11px] font-medium text-surface-500">Assembleia de Deus</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 lg:flex">
            {links.map((link) => (
              <NavLink
                key={link.path}
                to={link.path}
                end={link.path === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-2.5 py-2 text-sm font-semibold transition ${isActive ? 'bg-primary-50 text-primary-700' : 'text-surface-600 hover:bg-surface-100 hover:text-surface-950'}`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            <button
              type="button"
              onClick={() => navigate('/membro/login')}
              className={`${loginButtonBase} h-9 rounded-lg bg-primary-600 px-3 text-xs text-white shadow-soft hover:bg-primary-700 active:bg-primary-800`}
            >
              <UserRound size={15} />
              <span>Área do membro</span>
              <ArrowRight size={15} />
            </button>
            <button type="button" onClick={() => navigate('/login')} title="Acesso administrativo" aria-label="Acesso administrativo" className="flex h-9 w-9 items-center justify-center rounded-lg border border-surface-300 text-surface-500 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700"><ShieldCheck size={16} /></button>
          </div>
          <button
            type="button"
            className="rounded-lg p-2 text-surface-700 hover:bg-surface-100 lg:hidden"
            aria-label={open ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        {open && (
          <div className="border-t border-surface-200 bg-white px-4 py-4 shadow-card lg:hidden">
            <nav className="container-page flex flex-col gap-1">
              {links.map((link) => (
                <NavLink
                  key={link.path}
                  to={link.path}
                  end={link.path === '/'}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-3 text-sm font-semibold ${isActive ? 'bg-primary-50 text-primary-700' : 'text-surface-700'}`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/membro/login');
                }}
                className={`${loginButtonBase} mt-3 h-10 w-full rounded-lg bg-primary-600 px-4 text-sm text-white shadow-soft hover:bg-primary-700`}
              >
                <UserRound size={16} />
                <span>Área do membro</span>
                <ArrowRight size={15} />
              </button>
              <button type="button" onClick={() => { setOpen(false); navigate('/login'); }} className={`${loginButtonBase} h-10 w-full rounded-lg border border-surface-300 px-4 text-sm text-surface-600 hover:bg-surface-50 hover:text-surface-950`}><ShieldCheck size={16} />Acesso administrativo</button>
            </nav>
          </div>
        )}
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-surface-200 bg-surface-950 text-white">
        <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <div className="flex items-center gap-3">
              <img src="/Logo_AD_Novo_Tempo_transparente.png" alt="" className="h-10 w-auto object-contain brightness-0 invert" />
              <div>
                <p className="font-display font-bold">AD Novo Tempo</p>
                <p className="text-xs text-surface-400">Assembleia de Deus</p>
              </div>
            </div>
            <p className="mt-5 max-w-xs text-sm leading-6 text-surface-400">
              Uma comunidade de fé, comunhão e serviço, vivendo o evangelho com propósito.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-400">Navegação</p>
            <div className="mt-4 flex flex-col gap-2 text-sm text-surface-400">
              {links.slice(1).map((link) => (
                <Link key={link.path} to={link.path} className="transition hover:text-white">
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-400">Igreja</p>
            <p className="mt-4 text-sm leading-6 text-surface-400">
              Igreja Evangélica Assembleia de Deus — Novo Tempo.
            </p>
            <p className="mt-5 flex items-center gap-2 text-xs text-surface-500">
              <Church size={14} /> Mococa e Casa Branca
            </p>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="container-page flex flex-col gap-2 py-5 text-xs text-surface-500 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} AD Novo Tempo</span>
            <span>Fé que acolhe. Serviço que transforma.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
