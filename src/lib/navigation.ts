import {
  LayoutDashboard,
  Users,
  HeartHandshake,
  Building2,
  Church,
  Folder,
  GraduationCap,
  Wallet,
  Archive,
  CalendarDays,
  Megaphone,
  FileText,
  BarChart3,
  Settings,
  Music2,
  ClipboardList,
  HandHeart,
  CreditCard,
  Music,
  ShoppingBag,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  icon: LucideIcon;
  path: string;
  requiredPermission?: string;
  /** Basta uma destas permissões (substitui requiredPermission). */
  anyOfPermissions?: string[];
  enabled: boolean;
  locked: boolean;
  group?: NavGroup['id'];
}

export interface NavGroup {
  id: 'secretaria' | 'ministerios' | 'ensino' | 'agenda' | 'financas' | 'gestao';
  label: string;
  icon: LucideIcon;
}

export const NAV_GROUPS: NavGroup[] = [
  { id: 'secretaria', label: 'Secretaria', icon: Folder },
  { id: 'ministerios', label: 'Ministérios', icon: Church },
  { id: 'ensino', label: 'Ensino', icon: GraduationCap },
  { id: 'agenda', label: 'Agenda e Comunicação', icon: CalendarDays },
  { id: 'financas', label: 'Finanças', icon: Wallet },
  { id: 'gestao', label: 'Gestão', icon: Building2 },
];

const ALL_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    icon: LayoutDashboard,
    path: '/dashboard',
    enabled: true,
    locked: false,
  },
  {
    label: 'Pessoas',
    group: 'secretaria',
    icon: Users,
    path: '/dashboard/pessoas',
    requiredPermission: 'pessoas.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Famílias',
    group: 'secretaria',
    icon: HeartHandshake,
    path: '/dashboard/familias',
    requiredPermission: 'pessoas.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Departamentos',
    group: 'ministerios',
    icon: Building2,
    path: '/dashboard/departamentos',
    requiredPermission: 'departamentos.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Louvor',
    group: 'ministerios',
    icon: Music2,
    path: '/dashboard/louvor',
    requiredPermission: 'louvor.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Coral',
    group: 'ministerios',
    icon: Music,
    path: '/dashboard/coral',
    requiredPermission: 'coral.visualizar',
    enabled: true,
    locked: false,
  },
  { label: 'Diaconato', group: 'ministerios', icon: HandHeart, path: '/dashboard/diaconato', requiredPermission: 'diaconato.visualizar', enabled: true, locked: false },
  {
    label: 'Pré-cadastros',
    group: 'secretaria',
    icon: ClipboardList,
    path: '/dashboard/pre-cadastros',
    requiredPermission: 'pre_cadastros.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Cartões de membro',
    group: 'secretaria',
    icon: CreditCard,
    path: '/dashboard/cartoes',
    requiredPermission: 'cartoes.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'EBD',
    group: 'ensino',
    icon: GraduationCap,
    path: '/dashboard/ensino',
    requiredPermission: 'ensino.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Loja',
    group: 'financas',
    icon: ShoppingBag,
    path: '/dashboard/loja',
    requiredPermission: 'loja.visualizar',
    // O superintendente cuida das revistas da EBD dentro da Loja.
    anyOfPermissions: ['loja.visualizar', 'ensino.gerenciar'],
    enabled: true,
    locked: false,
  },
  {
    label: 'Financeiro',
    group: 'financas',
    icon: Wallet,
    path: '/dashboard/financeiro',
    requiredPermission: 'financeiro.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Patrimônio',
    group: 'financas',
    icon: Archive,
    path: '/dashboard/patrimonio',
    requiredPermission: 'patrimonio.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Agenda',
    group: 'agenda',
    icon: CalendarDays,
    path: '/dashboard/agenda',
    requiredPermission: 'agenda.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Comunicação',
    group: 'agenda',
    icon: Megaphone,
    path: '/dashboard/comunicacao',
    requiredPermission: 'comunicacao.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Documentos',
    group: 'secretaria',
    icon: FileText,
    path: '/dashboard/documentos',
    requiredPermission: 'documentos.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Relatórios',
    group: 'gestao',
    icon: BarChart3,
    path: '/dashboard/relatorios',
    requiredPermission: 'relatorios.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Configurações',
    group: 'gestao',
    icon: Settings,
    path: '/dashboard/configuracoes',
    enabled: true,
    locked: false,
  },
];

/** Ordem do menu: dentro de cada seção, na ordem abaixo. */
const ORDER = ['/dashboard', '/dashboard/pessoas', '/dashboard/familias', '/dashboard/pre-cadastros', '/dashboard/cartoes', '/dashboard/documentos', '/dashboard/departamentos', '/dashboard/louvor', '/dashboard/coral', '/dashboard/diaconato', '/dashboard/ensino', '/dashboard/agenda', '/dashboard/comunicacao', '/dashboard/financeiro', '/dashboard/loja', '/dashboard/patrimonio', '/dashboard/relatorios', '/dashboard/configuracoes'];
export const NAV_ITEMS: NavItem[] = [
  ...ORDER.map((path) => ALL_ITEMS.find((item) => item.path === path)).filter((item): item is NavItem => Boolean(item)),
  ...ALL_ITEMS.filter((item) => !ORDER.includes(item.path)),
];

/** Se o item do menu aparece para quem tem estas permissões. */
export function canSeeNavItem(item: NavItem, has: (code: string) => boolean): boolean {
  if (item.anyOfPermissions?.length) return item.anyOfPermissions.some(has);
  return !item.requiredPermission || has(item.requiredPermission);
}
