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
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  icon: LucideIcon;
  path: string;
  requiredPermission?: string;
  enabled: boolean;
  locked: boolean;
  group?: NavGroup['id'];
}

export interface NavGroup {
  id: 'igreja' | 'grupos' | 'lideranca' | 'ensino' | 'administrativo';
  label: string;
  icon: LucideIcon;
}

export const NAV_GROUPS: NavGroup[] = [
  { id: 'igreja', label: 'Igreja', icon: Church },
  { id: 'grupos', label: 'Grupos', icon: Folder },
  { id: 'lideranca', label: 'Liderança', icon: HandHeart },
  { id: 'ensino', label: 'Ensino', icon: GraduationCap },
  { id: 'administrativo', label: 'Administrativo', icon: Building2 },
];

export const NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    icon: LayoutDashboard,
    path: '/dashboard',
    enabled: true,
    locked: false,
  },
  {
    label: 'Pessoas',
    group: 'igreja',
    icon: Users,
    path: '/dashboard/pessoas',
    requiredPermission: 'pessoas.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Famílias',
    group: 'igreja',
    icon: HeartHandshake,
    path: '/dashboard/familias',
    requiredPermission: 'pessoas.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Departamentos',
    group: 'igreja',
    icon: Building2,
    path: '/dashboard/departamentos',
    requiredPermission: 'departamentos.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Louvor',
    group: 'grupos',
    icon: Music2,
    path: '/dashboard/louvor',
    requiredPermission: 'louvor.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Coral',
    group: 'grupos',
    icon: Music,
    path: '/dashboard/coral',
    requiredPermission: 'coral.visualizar',
    enabled: true,
    locked: false,
  },
  { label: 'Visitantes', group: 'igreja', icon: Users, path: '/dashboard/visitantes', requiredPermission: 'visitantes.visualizar', enabled: true, locked: false },
  { label: 'Diaconato', group: 'lideranca', icon: HandHeart, path: '/dashboard/diaconato', requiredPermission: 'diaconato.visualizar', enabled: true, locked: false },
  {
    label: 'Pré-cadastros',
    group: 'igreja',
    icon: ClipboardList,
    path: '/dashboard/pre-cadastros',
    requiredPermission: 'pre_cadastros.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Cartões de membro',
    group: 'administrativo',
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
    label: 'Financeiro',
    group: 'administrativo',
    icon: Wallet,
    path: '/dashboard/financeiro',
    requiredPermission: 'financeiro.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Patrimônio',
    group: 'administrativo',
    icon: Archive,
    path: '/dashboard/patrimonio',
    requiredPermission: 'patrimonio.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Agenda',
    group: 'administrativo',
    icon: CalendarDays,
    path: '/dashboard/agenda',
    requiredPermission: 'agenda.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Comunicação',
    group: 'grupos',
    icon: Megaphone,
    path: '/dashboard/comunicacao',
    requiredPermission: 'comunicacao.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Documentos',
    group: 'administrativo',
    icon: FileText,
    path: '/dashboard/documentos',
    requiredPermission: 'documentos.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Relatórios',
    group: 'administrativo',
    icon: BarChart3,
    path: '/dashboard/relatorios',
    requiredPermission: 'relatorios.visualizar',
    enabled: true,
    locked: false,
  },
  {
    label: 'Configurações',
    group: 'administrativo',
    icon: Settings,
    path: '/dashboard/configuracoes',
    enabled: true,
    locked: false,
  },
];
