import { useEffect } from 'react';
import { HeartHandshake, LogOut } from 'lucide-react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { MemberBottomNavigation } from '@/components/layout/MemberBottomNavigation';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { PageTransition } from '@/components/common/PageTransition';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { useAuth } from '@/hooks/useAuth';
import { useMember } from '@/hooks/useMember';
import { LOGO_URL, isStandaloneDisplay } from '@/lib/appPaths';
import { enableMemberAppManifest } from '@/lib/memberApp';

export function MemberLayout() {
  const { logout } = useAuth();
  const { profile } = useMember();
  const navigate = useNavigate();
  const location = useLocation();
  const displayName = profile?.pessoa.nome_preferencial || profile?.pessoa.nome_completo || 'Membro';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'M';
  const standalone = isStandaloneDisplay();

  // Só com o membro autenticado no portal a página passa a ser instalável.
  useEffect(() => enableMemberAppManifest(), []);

  const handleLogout = async () => {
    await logout();
    navigate('/membro/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-surface-50 pb-[calc(88px+env(safe-area-inset-bottom))] md:pb-0">
      <header className="sticky top-0 z-40 border-b border-surface-200/80 bg-white/85 backdrop-blur-xl" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="container-page flex min-h-[68px] items-center justify-between gap-4 py-2.5">
          <Link to="/membro" className="group flex items-center gap-3">
            <img src={LOGO_URL} alt="AD Novo Tempo" className="h-10 w-auto object-contain transition-transform duration-300 group-hover:scale-105" />
            <div className="leading-tight">
              <p className="font-display text-sm font-extrabold text-surface-950">AD Novo Tempo</p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary-600">Portal do Membro</p>
            </div>
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-3">
            <NotificationBell />
            <div className="hidden items-center gap-2.5 rounded-full border border-surface-200 bg-white py-1 pl-1 pr-3 text-sm font-semibold text-surface-700 shadow-soft sm:flex">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-primary-700 text-xs font-bold text-white">{initial}</span>
              <span className="max-w-[160px] truncate">{displayName}</span>
            </div>
            <button type="button" onClick={() => void handleLogout()} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-surface-600 transition hover:bg-surface-100 hover:text-surface-950 active:scale-95"><LogOut size={17} /><span className="hidden sm:inline">Sair</span></button>
          </div>
        </div>
      </header>
      <MemberBottomNavigation />
      <main><PageTransition transitionKey={`${location.pathname}${location.search}`}><Outlet /></PageTransition></main>
      <footer className="mt-12 border-t border-surface-200 bg-white">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-surface-500 md:flex-row md:items-center md:justify-between">
          <span className="flex items-center gap-2"><HeartHandshake size={15} className="text-primary-600" />Informação, comunhão e contribuição em um só lugar.</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <LegalLinks />
            {standalone
              ? null
              : <Link to="/" className="font-semibold hover:text-primary-700">Voltar ao site da igreja</Link>}
          </div>
        </div>
      </footer>
    </div>
  );
}
