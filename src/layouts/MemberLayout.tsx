import { MemberBottomNavigation } from '@/components/layout/MemberBottomNavigation';
import { HeartHandshake, LogOut, UserRound } from 'lucide-react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useMember } from '@/hooks/useMember';
import { NotificationBell } from '@/components/layout/NotificationBell';

export function MemberLayout() {
  const { logout } = useAuth();
  const { profile } = useMember();
  const navigate = useNavigate();
  const displayName = profile?.pessoa.nome_preferencial || profile?.pessoa.nome_completo || 'Membro';

  const handleLogout = async () => {
    await logout();
    navigate('/membro/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-surface-50 pb-[calc(88px+env(safe-area-inset-bottom))] md:pb-0">
      <header className="border-b border-surface-200 bg-white">
        <div className="container-page flex min-h-[76px] items-center justify-between gap-4 py-3">
          <Link to="/membro" className="flex items-center gap-3">
            <img src="/Logo_AD_Novo_Tempo_transparente.png" alt="AD Novo Tempo" className="h-11 w-auto object-contain" />
            <div>
              <p className="font-display text-sm font-extrabold text-surface-950">AD Novo Tempo</p>
              <p className="text-[11px] font-medium text-surface-500">Portal do Membro</p>
            </div>
          </Link>
          <div className="flex items-center gap-2 sm:gap-4">
            <NotificationBell />
            <div className="hidden items-center gap-2 text-sm text-surface-600 sm:flex"><UserRound size={17} /><span>{displayName}</span></div>
            <button type="button" onClick={() => void handleLogout()} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-surface-600 hover:bg-surface-100 hover:text-surface-950"><LogOut size={17} />Sair</button>
          </div>
        </div>
      </header>
      <MemberBottomNavigation />
      <main><Outlet /></main>
      <footer className="hidden md:block mt-12 border-t border-surface-200 bg-white">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-surface-500 sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-2"><HeartHandshake size={15} className="text-primary-600" />Informação, comunhão e contribuição em um só lugar.</span>
          <Link to="/" className="font-semibold hover:text-primary-700">Voltar ao site da igreja</Link>
        </div>
      </footer>
    </div>
  );
}
