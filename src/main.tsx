import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppErrorBoundary } from '@/components/common/AppErrorBoundary';
import { EnvironmentConfigurationScreen } from '@/components/common/EnvironmentConfigurationScreen';
import { hasSupabaseConfiguration } from '@/lib/supabase';
import App from './App.tsx';
import './index.css';

const preventMultiTouchZoom = (event: TouchEvent) => {
  if (event.touches.length > 1) event.preventDefault();
};

const preventGestureZoom = (event: Event) => event.preventDefault();

document.addEventListener('touchmove', preventMultiTouchZoom, { passive: false });
document.addEventListener('gesturestart', preventGestureZoom, { passive: false });
document.addEventListener('gesturechange', preventGestureZoom, { passive: false });

const rootElement = document.getElementById('root');

if (!rootElement) throw new Error('Elemento raiz da aplicação não encontrado.');

const root = createRoot(rootElement);

root.render(
  <StrictMode>
    {hasSupabaseConfiguration ? (
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    ) : (
      <EnvironmentConfigurationScreen />
    )}
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').then((registration) => registration?.update()).catch(() => {
      // A instalação offline é opcional; uma falha não deve interromper a aplicação.
    });
  });
}
