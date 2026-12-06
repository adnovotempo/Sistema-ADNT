import { Outlet, useLocation } from 'react-router-dom';
import { Suspense, useEffect, useState } from 'react';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { PageTransition } from '@/components/common/PageTransition';
import { enableAdminAppManifest } from '@/lib/memberApp';

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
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
      <main className="flex-1"><Suspense fallback={<div className="route-fallback"><LoadingScreen message="Carregando módulo..." /></div>}><PageTransition transitionKey={pathname}><Outlet /></PageTransition></Suspense></main>
    </div>
  </div>;
}
