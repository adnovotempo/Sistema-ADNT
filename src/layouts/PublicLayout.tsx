import { preloadArea } from '@/routes/lazyRoutes';
import { LOGO_URL } from '@/lib/appPaths';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { PageTransition } from '@/components/common/PageTransition';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { DATA_PROTECTION_CONTACT, LEGAL_ENTITY } from '@/config/legal';
import { ArrowRight, Church, Menu, ShieldCheck, Smartphone, UserRound, X } from 'lucide-react';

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

/** Ao encostar no botão, adianta o download da área para a tela abrir sem espera. */
const warm = (path: string) => ({
  onPointerEnter: () => preloadArea(path),
  onFocus: () => preloadArea(path),
  onTouchStart: () => preloadArea(path),
});

export function PublicLayout() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  // Na página inicial o cabeçalho começa transparente sobre o topo escuro e
  // ganha fundo assim que a página rola.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  const overHero = location.pathname === '/' && !scrolled && !open;
  return (
    <div className="flex min-h-screen flex-col bg-white text-surface-900">
      <header className={`sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-500 ${overHero ? 'border-transparent bg-transparent' : `border-surface-200/70 bg-white/85 backdrop-blur-xl ${scrolled ? 'shadow-[0_8px_30px_-18px_rgb(16_24_40/0.35)]' : ''}`}`}>
        <div className="container-page flex h-[76px] items-center justify-between">
          <Link to="/" className="flex items-center gap-3" onClick={() => setOpen(false)}>
            <img src={LOGO_URL} alt="AD Novo Tempo" className="h-11 w-auto object-contain transition-transform duration-300 hover:scale-105" />
            <span className="hidden whitespace-nowrap leading-tight sm:block">
              <span className={`block font-display text-sm font-extrabold transition-colors duration-500 ${overHero ? 'text-white' : 'text-surface-950'}`}>AD Novo Tempo</span>
              <span className={`block text-[11px] font-medium transition-colors duration-500 ${overHero ? 'text-surface-300' : 'text-surface-500'}`}>Assembleia de Deus</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 lg:flex">
            {links.map((link) => (
              <NavLink
                key={link.path}
                to={link.path}
                end={link.path === '/'}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-semibold transition-colors duration-300 xl:px-3 ${overHero ? (isActive ? 'bg-white/10 text-white' : 'text-surface-200 hover:bg-white/10 hover:text-white') : isActive ? 'bg-primary-50 text-primary-700' : 'text-surface-600 hover:bg-surface-100 hover:text-surface-950'}`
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
              {...warm('/membro/login')}
              className={`${loginButtonBase} sheen h-9 whitespace-nowrap rounded-full bg-primary-600 px-3.5 text-xs text-white shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-700 hover:shadow-glow active:translate-y-0 active:bg-primary-800`}
            >
              <UserRound size={15} />
              <span>Área do membro</span>
              <ArrowRight size={15} />
            </button>
            <button type="button" onClick={() => navigate('/membro/app')} title="Baixar o aplicativo" aria-label="Baixar o aplicativo" className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors duration-300 ${overHero ? 'border-white/25 text-surface-200 hover:border-white/60 hover:bg-white/10 hover:text-white' : 'border-surface-300 text-surface-500 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700'}`}><Smartphone size={16} /></button>
            <button type="button" onClick={() => navigate('/login')} {...warm('/login')} title="Acesso administrativo" aria-label="Acesso administrativo" className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors duration-300 ${overHero ? 'border-white/25 text-surface-200 hover:border-white/60 hover:bg-white/10 hover:text-white' : 'border-surface-300 text-surface-500 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700'}`}><ShieldCheck size={16} /></button>
          </div>
          <button
            type="button"
            className={`flex h-11 w-11 items-center justify-center rounded-lg transition-colors duration-300 lg:hidden ${overHero ? 'text-white hover:bg-white/10' : 'text-surface-700 hover:bg-surface-100'}`}
            aria-label={open ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        {open && (
          <div className="animate-fade-in-up border-t border-surface-200 bg-white px-4 py-4 shadow-card lg:hidden">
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
                {...warm('/membro/login')}
                className={`${loginButtonBase} mt-3 h-10 w-full rounded-lg bg-primary-600 px-4 text-sm text-white shadow-soft hover:bg-primary-700`}
              >
                <UserRound size={16} />
                <span>Área do membro</span>
                <ArrowRight size={15} />
              </button>
              <button type="button" onClick={() => { setOpen(false); navigate('/membro/app'); }} className={`${loginButtonBase} h-10 w-full rounded-lg border border-primary-200 bg-primary-50 px-4 text-sm text-primary-800 hover:bg-primary-100`}><Smartphone size={16} />Baixar o aplicativo</button>
              <button type="button" onClick={() => { setOpen(false); navigate('/login'); }} {...warm('/login')} className={`${loginButtonBase} h-10 w-full rounded-lg border border-surface-300 px-4 text-sm text-surface-600 hover:bg-surface-50 hover:text-surface-950`}><ShieldCheck size={16} />Acesso administrativo</button>
            </nav>
          </div>
        )}
      </header>
      <main className="flex-1">
        <PageTransition transitionKey={location.pathname}><Outlet /></PageTransition>
      </main>
      <footer className="border-t border-surface-200 bg-surface-950 text-white">
        <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <div className="flex items-center gap-3">
              <img src={LOGO_URL} alt="" className="h-10 w-auto object-contain brightness-0 invert" />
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
            <div className="mt-2.5 flex flex-col text-sm text-surface-400">
              {links.slice(1).map((link) => (
                <Link key={link.path} to={link.path} className="py-1.5 transition hover:text-white">
                  {link.label}
                </Link>
              ))}
              <Link to="/membro/app" className="py-1.5 transition hover:text-white">Aplicativo</Link>
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-400">Igreja</p>
            <p className="mt-4 text-sm leading-6 text-surface-400">
              {LEGAL_ENTITY.name}
              <br />CNPJ {LEGAL_ENTITY.cnpj}
            </p>
            <p className="mt-3 text-xs leading-5 text-surface-500">{LEGAL_ENTITY.address}</p>
            <p className="mt-4 flex items-center gap-2 text-xs text-surface-500">
              <Church size={14} /> Mococa e Casa Branca
            </p>
            <p className="mt-4 text-xs leading-5 text-surface-500">
              Privacidade e dados pessoais: {DATA_PROTECTION_CONTACT.role}{' '}
              <a href={DATA_PROTECTION_CONTACT.phoneHref} className="font-semibold text-surface-300 transition hover:text-white">{DATA_PROTECTION_CONTACT.phone}</a>
            </p>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="container-page flex flex-col gap-3 py-5 text-xs text-surface-500 md:flex-row md:items-center md:justify-between">
            <span>© {new Date().getFullYear()} {LEGAL_ENTITY.shortName} · Todos os direitos reservados</span>
            <LegalLinks className="text-surface-400 [&_a:hover]:text-white" />
            <span>Fé que acolhe. Serviço que transforma.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
