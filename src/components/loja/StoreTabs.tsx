import { BookOpen, CalendarRange, PackageCheck, ShoppingBag } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { usePermissions } from '@/hooks/usePermissions';

/** Abas da área da Loja: itens e pedidos, catálogo de revistas, período/CPAD e entregas. */
export function StoreTabs() {
  const { hasPermission } = usePermissions();
  const store = hasPermission('loja.visualizar');
  const ebd = hasPermission('ensino.visualizar');
  const tabs = [
    ...(store ? [{ to: '/dashboard/loja', label: 'Itens e pedidos', icon: ShoppingBag }] : []),
    ...(store || ebd ? [{ to: '/dashboard/loja/revistas', label: 'Revistas da EBD', icon: BookOpen }] : []),
    ...(ebd ? [
      { to: '/dashboard/loja/pedidos-revistas', label: 'Período e CPAD', icon: CalendarRange },
      { to: '/dashboard/loja/controle-revistas', label: 'Entregas e cobranças', icon: PackageCheck },
    ] : []),
  ];
  if (tabs.length < 2) return null;
  return <nav aria-label="Áreas da Loja" className="scrollbar-none mb-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl bg-surface-200/60 p-1">
    {tabs.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end className={({ isActive }) => `flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600 ${isActive ? 'bg-white text-surface-950 shadow-card' : 'text-surface-600 hover:text-surface-950'}`}>
      <Icon size={16} />{label}
    </NavLink>)}
  </nav>;
}
