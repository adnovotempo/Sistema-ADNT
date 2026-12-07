import { GraduationCap, House, Menu, ShoppingBag, Users } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useInstantTap } from '@/hooks/useInstantTap';
import { ActivePill } from '@/components/ui/ActivePill';
import { usePermissions } from '@/hooks/usePermissions';

/** Abas do aplicativo instalado da área administrativa (no navegador fica o menu lateral). */
export function AdminBottomNavigation({ onMenu }: { onMenu: () => void }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tap = useInstantTap();
  const { hasPermission } = usePermissions();
  const tabs = [
    { id: 'inicio', label: 'Início', icon: House, to: '/dashboard', show: true },
    { id: 'pessoas', label: 'Pessoas', icon: Users, to: '/dashboard/pessoas', show: hasPermission('pessoas.visualizar') },
    { id: 'ensino', label: 'EBD', icon: GraduationCap, to: '/dashboard/ensino', show: hasPermission('ensino.visualizar') },
    { id: 'loja', label: 'Loja', icon: ShoppingBag, to: '/dashboard/loja', show: hasPermission('loja.visualizar') },
  ].filter((tab) => tab.show);
  const current = tabs.slice(1).find((tab) => pathname.includes(tab.to))?.id ?? (/\/dashboard\/?$/.test(pathname) || pathname.includes('/dashboard/lideranca') ? 'inicio' : '');
  const columns = ['grid-cols-2', 'grid-cols-3', 'grid-cols-4', 'grid-cols-5'][tabs.length - 1];

  return <motion.nav layoutRoot aria-label="Navegação do aplicativo" className="fixed inset-x-0 bottom-0 z-30 border-t border-surface-200 bg-white/95 px-3 pt-2 shadow-[0_-4px_24px_rgba(0,0,0,0.06)] backdrop-blur-lg lg:hidden" style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}>
    <div className={`mx-auto grid max-w-xl gap-1 ${columns}`}>
      {tabs.map(({ id, label, icon: Icon, to }) => {
        const active = current === id;
        return <Link key={id} to={to} {...tap(() => navigate(to))} aria-current={active ? 'page' : undefined} className={`relative isolate flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl text-[10.5px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-700 ${active ? 'text-primary-800' : 'text-surface-500 hover:bg-surface-50'}`}>{active && <ActivePill id="admin-aba" className="rounded-2xl bg-primary-50" />}<Icon size={22} strokeWidth={active ? 2.5 : 1.7} /><span>{label}</span></Link>;
      })}
      <button type="button" onClick={onMenu} {...tap(onMenu)} className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl text-[10.5px] font-bold text-surface-500 transition hover:bg-surface-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-700"><Menu size={22} strokeWidth={1.7} /><span>Menu</span></button>
    </div>
  </motion.nav>;
}
