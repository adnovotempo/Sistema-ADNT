import { HandHeart, House, Radio, ShieldCheck, Users, WalletCards } from 'lucide-react';
import { useLeaderships } from '@/hooks/useLeaderships';
import { motion } from 'framer-motion';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ActivePill } from '@/components/ui/ActivePill';

const MEMBER_TABS = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'cartao', label: 'Cartão', icon: WalletCards },
  { id: 'contribua', label: 'Contribua', icon: HandHeart },
  { id: 'grupos', label: 'Grupos', icon: Users },
  { id: 'canal', label: 'Canal', icon: Radio },
] as const;

export function MemberBottomNavigation() {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const { items } = useLeaderships();
  // A aba Liderança só aparece para quem cuida de algum grupo.
  const tabs = [...MEMBER_TABS.map((tab) => ({ ...tab, to: `/membro?aba=${tab.id}` })), ...(items.length ? [{ id: 'lideranca', label: 'Liderança', icon: ShieldCheck, to: '/membro/lideranca' }] : [])];
  const aba = params.get('aba');
  const current = pathname.includes('/membro/lideranca') ? 'lideranca' : aba === 'canal' && ['coral', 'louvor'].includes(params.get('canal') ?? '') ? 'grupos' : aba || 'home';
  return <motion.nav layoutRoot aria-label="Navegação do membro" className="fixed inset-x-0 bottom-0 z-40 border-t border-surface-200 bg-white/95 px-3 pt-2 shadow-[0_-4px_24px_rgba(0,0,0,0.06)] backdrop-blur-lg md:sticky md:top-0 md:border-b md:border-t-0 md:shadow-none" style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}>
    <div className={`mx-auto grid max-w-xl gap-1 ${tabs.length === 6 ? 'grid-cols-6' : 'grid-cols-5'}`}>{tabs.map(({ id, label, icon: Icon, to }) => {
      const active = current === id || (id === 'home' && !tabs.some(tab => tab.id === current));
      return <Link key={id} to={to} aria-current={active ? 'page' : undefined} className={`relative isolate flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl text-[10.5px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-700 ${active ? 'text-primary-800' : 'text-surface-500 hover:bg-surface-50'}`}>{active && <ActivePill id="portal-aba" className="rounded-2xl bg-primary-50" />}<Icon size={22} strokeWidth={active ? 2.5 : 1.7} /><span>{label}</span></Link>;
    })}</div>
  </motion.nav>;
}
