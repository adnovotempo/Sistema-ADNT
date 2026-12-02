import { LOGO_URL } from '@/lib/appPaths';
import { motion } from 'framer-motion';
import { Lock, X } from 'lucide-react';
import { ActivePill } from '@/components/ui/ActivePill';
import { NavLink } from 'react-router-dom';
import { usePermissions } from '@/hooks/usePermissions';
import { NAV_GROUPS, NAV_ITEMS, type NavItem } from '@/lib/navigation';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

interface SidebarItemProps {
  item: NavItem;
  allowed: boolean;
  onClose: () => void;
}

function SidebarItem({ item, allowed, onClose }: SidebarItemProps) {
  const Icon = item.icon;

  if (item.enabled && allowed) {
    return (
      <NavLink
        to={item.path}
        end={item.path === '/dashboard'}
        onClick={onClose}
        className={({ isActive }) =>
          `group relative isolate flex h-[34px] items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary-400 focus-visible:ring-offset-0 ${
            isActive
              ? 'text-white'
              : 'text-surface-400 hover:bg-white/[0.05] hover:text-white active:bg-white/[0.09]'
          }`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && <ActivePill id="menu-ativo" className="rounded-lg bg-white/[0.09] before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r-full before:bg-primary-500" />}
            <Icon size={17} strokeWidth={1.9} className={`shrink-0 transition-colors duration-150 ${isActive ? 'text-primary-400' : 'text-surface-500 group-hover:text-surface-200'}`} />
            <span className="truncate">{item.label}</span>
          </>
        )}
      </NavLink>
    );
  }

  return (
    <div
      className="flex h-[34px] cursor-not-allowed items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium text-surface-600"
      title={item.locked ? 'Módulo em preparação' : 'Você não possui permissão para este módulo'}
    >
      <Icon size={17} className="shrink-0" />
      <span className="flex-1 truncate">{item.label}</span>
      <Lock size={12} className="text-surface-600" />
    </div>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <p className="mb-1 mt-4 px-3 text-[11px] font-medium text-surface-500">{children}</p>;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { hasPermission } = usePermissions();
  const mainItems = NAV_ITEMS.filter((item) => !item.group);
  const isAllowed = (item: NavItem) => !item.requiredPermission || hasPermission(item.requiredPermission);

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-surface-950/50 backdrop-blur-sm transition-opacity duration-300 lg:hidden ${
          open ? 'visible opacity-100' : 'invisible opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <motion.aside
        layoutRoot
        className={`fixed inset-y-0 left-0 z-50 flex w-[248px] shrink-0 flex-col bg-surface-950 text-white shadow-2xl transition-transform duration-300 ease-out-expo lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0 lg:shadow-none ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="relative flex h-[76px] shrink-0 items-center justify-between border-b border-white/[0.07] px-5">
          <div className="flex items-center gap-3">
            <img src={LOGO_URL} alt="AD Novo Tempo" className="h-10 w-auto object-contain brightness-0 invert" />
            <div>
              <p className="font-display text-sm font-extrabold">AD Novo Tempo</p>
              <p className="text-[10px] font-medium text-surface-400">Painel administrativo</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-surface-400 transition hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Fechar menu"
          >
            <X size={19} />
          </button>
        </div>

        <motion.nav layoutScroll aria-label="Menu do sistema" className="scrollbar-none relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-8 pt-4 [mask-image:linear-gradient(to_bottom,black_calc(100%-32px),transparent)]">
          <div className="space-y-0.5">
            {mainItems.map((item) => (
              <SidebarItem key={item.path} item={item} allowed={isAllowed(item)} onClose={onClose} />
            ))}
          </div>
          {NAV_GROUPS.map((group) => {
            const items = NAV_ITEMS.filter((item) => item.group === group.id);
            if (!items.length) return null;
            return (
              <div key={group.id}>
                <SectionTitle>{group.label}</SectionTitle>
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <SidebarItem key={item.path} item={item} allowed={isAllowed(item)} onClose={onClose} />
                  ))}
                </div>
              </div>
            );
          })}
        </motion.nav>
      </motion.aside>
    </>
  );
}
