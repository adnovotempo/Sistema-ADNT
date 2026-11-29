import { useEffect, useState } from 'react';
import { ChevronDown, LogOut, Menu, RefreshCw, Settings, UserCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GlobalSearch } from '@/components/layout/GlobalSearch';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useAuth } from '@/hooks/useAuth';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useToast } from '@/hooks/useToast';
import { formatRole } from '@/utils/format';

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const {
    congregacoes, congregacaoAtualId, setCongregacaoAtual,
    loading, error, refreshCongregacoes,
  } = useCongregation();
  const { session, logout } = useAuth();
  const { usuario } = useCurrentUser();
  const { showToast } = useToast();
  const [profileOpen, setProfileOpen] = useState(false);
  const displayName = usuario?.nome_exibicao || session?.user.name || session?.user.email || 'Usuário';
  const avatarLetter = displayName.charAt(0).toUpperCase();

  useEffect(() => {
    const close = () => setProfileOpen(false);
    if (!profileOpen) return;
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [profileOpen]);

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    showToast('Sessão encerrada com segurança.', 'success');
  };

  return <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between gap-3 border-b border-surface-200/70 bg-white/80 px-4 backdrop-blur-xl sm:px-6">
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <button type="button" aria-label="Abrir menu" onClick={onMenuClick} className="rounded-lg p-2 text-surface-700 hover:bg-surface-100 lg:hidden"><Menu size={21} /></button>
      <GlobalSearch />
    </div>
    <div className="flex shrink-0 items-center gap-3">
      <NotificationBell />
      <div className="hidden items-center gap-2 lg:flex">
        <span className="text-xs font-medium text-surface-500">Congregação</span>
        {loading ? <span className="h-9 w-36 animate-pulse rounded-lg bg-surface-100" /> : error ? <Button size="sm" variant="outline" onClick={() => void refreshCongregacoes()}><RefreshCw size={14} />Tentar novamente</Button> : <Select uiSize="sm" value={congregacaoAtualId ?? ''} onChange={(event) => setCongregacaoAtual(event.target.value)} className="max-w-[190px] font-semibold">{congregacoes.map((congregacao) => <option key={congregacao.id} value={congregacao.id}>{congregacao.nome_curto || congregacao.nome}</option>)}</Select>}
      </div>
      <div className="relative">
        <button type="button" aria-expanded={profileOpen} onClick={(event) => { event.stopPropagation(); setProfileOpen((open) => !open); }} className="flex items-center gap-2 rounded-xl p-1.5 pr-2 transition hover:bg-surface-100">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 text-sm font-bold text-white shadow-soft">{avatarLetter}</span>
          <span className="hidden text-left sm:block"><span className="block max-w-[130px] truncate text-xs font-bold text-surface-900">{displayName}</span><span className="block text-[11px] text-surface-500">{usuario ? formatRole(usuario.role) : 'Verificando acesso'}</span></span>
          <ChevronDown size={15} className="hidden text-surface-400 sm:block" />
        </button>
        {profileOpen && <div className="absolute right-0 top-12 w-64 origin-top-right animate-scale-in rounded-xl border border-surface-200 bg-white p-2 shadow-elevated"><div className="border-b border-surface-100 px-3 py-2"><p className="truncate text-sm font-bold text-surface-900">{displayName}</p><p className="mt-0.5 truncate text-xs text-surface-500">{session?.user.email}</p></div><div className="mt-1"><div className="flex items-center gap-2 px-3 py-2 text-xs text-surface-600"><UserCircle2 size={15} />{usuario ? formatRole(usuario.role) : 'Acesso em verificação'}</div><Link to="/dashboard/configuracoes" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-surface-700 transition hover:bg-surface-100 hover:text-primary-700"><Settings size={15} />Configurações</Link><button type="button" onClick={() => void handleLogout()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-error-700 transition hover:bg-error-50"><LogOut size={15} />Sair da conta</button></div></div>}
      </div>
    </div>
  </header>;
}
