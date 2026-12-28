import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppErrorBoundary } from '@/components/common/AppErrorBoundary';
import { EnvironmentConfigurationScreen } from '@/components/common/EnvironmentConfigurationScreen';
import { hasSupabaseConfiguration } from '@/lib/supabase';
import { APP_BASE, assetUrl, installedAppHome, isAllowedInStandalone, isStandaloneDisplay } from '@/lib/appPaths';
import { captureInstallPrompt } from '@/lib/memberApp';
import { reloadOncePerBuild } from '@/lib/appUpdate';
import '@/lib/motion';
import App from './App.tsx';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import './index.css';

const preventMultiTouchZoom = (event: TouchEvent) => {
  if (event.touches.length > 1) event.preventDefault();
};

const preventGestureZoom = (event: Event) => event.preventDefault();

document.addEventListener('touchmove', preventMultiTouchZoom, { passive: false });
document.addEventListener('gesturestart', preventGestureZoom, { passive: false });
document.addEventListener('gesturechange', preventGestureZoom, { passive: false });

captureInstallPrompt();

// Depois de uma publicação, uma aba antiga pode pedir um pedaço do sistema que
// não existe mais: recarrega uma única vez para buscar a versão nova.
window.addEventListener('vite:preloadError', (event) => {
  if (reloadOncePerBuild()) event.preventDefault();
});

// Em modo aplicativo, cada ícone mostra só a sua área: o Portal do Membro ou
// a área administrativa. Instalações antigas abriam o site inteiro.
if (isStandaloneDisplay() && !isAllowedInStandalone(window.location.pathname)) {
  window.location.replace(assetUrl(installedAppHome()));
}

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
    void navigator.serviceWorker.register(assetUrl('/sw.js'), { scope: APP_BASE }).then((registration) => registration?.update()).catch(() => {
      // A instalação offline é opcional; uma falha não deve interromper a aplicação.
    });
  });
}
