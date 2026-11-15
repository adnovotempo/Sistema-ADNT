import { Outlet } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
export function AdminLayout() { const [sidebarOpen, setSidebarOpen] = useState(false); useEffect(() => { const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setSidebarOpen(false); }; window.addEventListener('keydown', handleKey); return () => window.removeEventListener('keydown', handleKey); }, []); return <div className="flex min-h-screen bg-surface-50"><Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} /><div className="flex min-w-0 flex-1 flex-col"><Header onMenuClick={() => setSidebarOpen(true)} /><main className="flex-1"><Outlet /></main></div></div>; }
