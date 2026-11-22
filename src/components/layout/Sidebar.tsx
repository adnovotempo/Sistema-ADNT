import { useEffect, useState } from 'react';
import { ChevronDown, Lock, X } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { usePermissions } from '@/hooks/usePermissions';
import { NAV_GROUPS, NAV_ITEMS, type NavGroup, type NavItem } from '@/lib/navigation';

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
          `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
            isActive
              ? 'bg-primary-600 text-white shadow-soft'
              : 'text-surface-300 hover:bg-white/10 hover:text-white'
          }`
        }
      >
        <Icon size={18} />
        <span>{item.label}</span>
      </NavLink>
    );
  }

  return (
    <div
      className="group relative flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-surface-600"
      title={item.locked ? 'Módulo em preparação' : 'Você não possui permissão para este módulo'}
    >
      <Icon size={18} />
      <span className="flex-1">{item.label}</span>
      <Lock size={13} className="text-surface-600" />
    </div>
  );
}

function SidebarFolder({ group, onClose }: { group: NavGroup; onClose: () => void }) {
  const { hasPermission } = usePermissions();
  const { pathname } = useLocation();
  const items = NAV_ITEMS.filter((item) => item.group === group.id);
  const active = items.some((item) => pathname === item.path || pathname.startsWith(`${item.path}/`));
  const [expanded, setExpanded] = useState(active);
  const Icon = group.icon;

  useEffect(() => {
    if (active) setExpanded(true);
  }, [active, pathname]);

  return (
    <div>
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        aria-controls={`nav-folder-${group.id}`}
        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
          active ? 'bg-white/10 text-white' : 'text-surface-300 hover:bg-white/10 hover:text-white'
        }`}
      >
        <Icon size={18} />
        <span className="flex-1 text-left">{group.label}</span>
        <ChevronDown size={16} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>
      <div id={`nav-folder-${group.id}`} hidden={!expanded} className="ml-5 mt-1 space-y-1 border-l border-white/10 pl-2">
        {items.map((item) => (
          <SidebarItem
            key={item.path}
            item={item}
            allowed={!item.requiredPermission || hasPermission(item.requiredPermission)}
            onClose={onClose}
          />
        ))}
      </div>
    </div>
  );
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { hasPermission } = usePermissions();
  const mainItems = NAV_ITEMS.filter((item) => !item.group);
  const isAllowed = (item: NavItem) => !item.requiredPermission || hasPermission(item.requiredPermission);

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-surface-950/40 transition lg:hidden ${
          open ? 'visible opacity-100' : 'invisible opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col bg-surface-950 text-white transition-transform duration-300 lg:static lg:z-auto lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-6">
          <div className="flex items-center gap-3">
            <img
              src="/Logo_AD_Novo_Tempo_transparente.png"
              alt="AD Novo Tempo"
              className="h-10 w-auto object-contain brightness-0 invert"
            />
            <div>
              <p className="font-display text-sm font-extrabold">AD Novo Tempo</p>
              <p className="text-[10px] text-surface-400">Painel administrativo</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-surface-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Fechar menu"
          >
            <X size={19} />
          </button>
        </div>

        <nav className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-3 py-5">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-surface-500">
            Menu principal
          </p>
          <div className="space-y-1">
            {mainItems.map((item) => (
              <SidebarItem
                key={item.path}
                item={item}
                allowed={isAllowed(item)}
                onClose={onClose}
              />
            ))}
            {NAV_GROUPS.map((group) => (
              <SidebarFolder key={group.id} group={group} onClose={onClose} />
            ))}
          </div>
        </nav>

        <div className="shrink-0 border-t border-white/10 px-6 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-surface-500">
            Gestão integrada
          </p>
          <p className="mt-1 text-xs text-surface-400">AD Novo Tempo</p>
        </div>
      </aside>
    </>
  );
}
