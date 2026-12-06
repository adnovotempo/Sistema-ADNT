import { Outlet, useLocation } from 'react-router-dom';
import { Suspense, useEffect, useState } from 'react';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { PageTransition } from '@/components/common/PageTransition';
import { enableAdminAppManifest } from '@/lib/memberApp';
import { AdminBottomNavigation } from '@/components/layout/AdminBottomNavigation';
import { isStandaloneDisplay } from '@/lib/appPaths';

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  // No aplicativo instalado a navegação fica em abas, como no Portal do Membro.
  const [standalone] = useState(isStandaloneDisplay);
  // Este layout só aparece para quem tem acesso administrativo: só essas
  // pessoas podem instalar o aplicativo da área administrativa.
  useEffect(() => enableAdminAppManifest(), []);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setSidebarOpen(false); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);
  return <div className="flex min-h-screen bg-surface-50">
    <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
    <div className="flex min-w-0 flex-1 flex-col">
      <Header onMenuClick={() => setSidebarOpen(true)} />
      <main className={`flex-1${standalone ? ' pb-24 lg:pb-0' : ''}`}><Suspense fallback={<div className="route-fallback"><LoadingScreen message="Carregando módulo..." /></div>}><PageTransition transitionKey={pathname}><Outlet /></PageTransition></Suspense></main>
    </div>
    {standalone && <AdminBottomNavigation onMenu={() => setSidebarOpen(true)} />}
  </div>;
}
