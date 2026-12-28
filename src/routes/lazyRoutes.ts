import { lazy, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { stripBase } from '@/lib/appPaths';

// As áreas com login (Portal do Membro e painel) ficam em pedaços separados do
// site público: quem só visita o site não baixa o código delas. Cada função
// abaixo baixa um pedaço; o navegador reaproveita o que já baixou.
const loadLogin = () => import('@/pages/auth/LoginPage');
const loadAdminLayout = () => import('@/layouts/AdminLayout');
const loadDashboardIndex = () => import('@/pages/dashboard/DashboardIndex');
const loadMemberLogin = () => import('@/pages/member/MemberLoginPage');
const loadMemberActivation = () => import('@/pages/member/MemberActivationPage');
const loadMemberLayout = () => import('@/layouts/MemberLayout');
const loadMemberPortal = () => import('@/pages/member/MemberPortalPage');
const loadLeadership = () => import('@/pages/member/leadership/LeadershipPages');

export const LoginPage = lazy(() => loadLogin().then((module) => ({ default: module.LoginPage })));
export const AdminLayout = lazy(() => loadAdminLayout().then((module) => ({ default: module.AdminLayout })));
export const DashboardIndex = lazy(() => loadDashboardIndex().then((module) => ({ default: module.DashboardIndex })));
export const MemberLoginPage = lazy(() => loadMemberLogin().then((module) => ({ default: module.MemberLoginPage })));
export const MemberActivationPage = lazy(() => loadMemberActivation().then((module) => ({ default: module.MemberActivationPage })));
export const MemberLayout = lazy(() => loadMemberLayout().then((module) => ({ default: module.MemberLayout })));
export const MemberPortalPage = lazy(() => loadMemberPortal().then((module) => ({ default: module.MemberPortalPage })));
export const LeadershipHub = lazy(() => loadLeadership().then((module) => ({ default: module.LeadershipHub })));
export const LeadershipMinistry = lazy(() => loadLeadership().then((module) => ({ default: module.LeadershipMinistry })));
export const LeadershipDiaconato = lazy(() => loadLeadership().then((module) => ({ default: module.LeadershipDiaconato })));
export const LeadershipClass = lazy(() => loadLeadership().then((module) => ({ default: module.LeadershipClass })));
export const LeadershipDepartment = lazy(() => loadLeadership().then((module) => ({ default: module.LeadershipDepartment })));
export const AdminLeadershipClass = lazy(() => loadLeadership().then((module) => ({ default: module.AdminLeadershipClass })));

function quiet(loaders: Array<() => Promise<unknown>>) {
  loaders.forEach((load) => { void load().catch(() => undefined); });
}

/**
 * Adianta o download da área para onde a pessoa está indo, para a tela abrir
 * sem espera. Uma falha aqui não importa: a rota tenta de novo ao abrir.
 */
export function preloadArea(path: string) {
  if (path === '/login' || path.startsWith('/dashboard')) {
    quiet([loadLogin, loadAdminLayout, loadDashboardIndex]);
  } else if (path === '/membro/ativar') {
    quiet([loadMemberActivation]);
  } else if (path.startsWith('/membro/lideranca')) {
    quiet([loadMemberLayout, loadLeadership]);
  } else if (path.startsWith('/membro') && path !== '/membro/app') {
    quiet([loadMemberLogin, loadMemberLayout, loadMemberPortal]);
  }
}

// Abrindo direto no Portal ou no painel, o download começa junto com a
// conferência do login, atrás da tela de abertura.
preloadArea(stripBase(window.location.pathname));

/** Acompanha a navegação e adianta o download da área seguinte. */
export function AreaPreloader() {
  const { pathname } = useLocation();
  useEffect(() => { preloadArea(pathname); }, [pathname]);
  return null;
}
