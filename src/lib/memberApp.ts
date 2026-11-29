import { assetUrl } from '@/lib/appPaths';

// O manifesto do aplicativo só é colocado na página depois que o membro entra
// no Portal do Membro. Sem manifesto, o navegador não oferece a instalação do
// site público nem do painel administrativo.

export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<(event: InstallPromptEvent | null) => void>();

function notify() { listeners.forEach((listener) => listener(deferredPrompt)); }

/** Registra cedo o aviso de instalação do Chrome/Edge para não perdê-lo. */
export function captureInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => { deferredPrompt = null; notify(); });
}

export function getInstallPrompt() { return deferredPrompt; }
export function clearInstallPrompt() { deferredPrompt = null; notify(); }
export function subscribeInstallPrompt(listener: (event: InstallPromptEvent | null) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const MANAGED = 'data-member-app';

function addHeadElement(tag: 'link' | 'meta', attributes: Record<string, string>) {
  const element = document.createElement(tag);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  element.setAttribute(MANAGED, '');
  document.head.appendChild(element);
}

/** Torna a página atual instalável como "Portal do Membro". Devolve a limpeza. */
export function enableMemberAppManifest(): () => void {
  if (!document.head.querySelector(`[${MANAGED}]`)) {
    addHeadElement('link', { rel: 'manifest', href: assetUrl('/membro.webmanifest') });
    addHeadElement('meta', { name: 'mobile-web-app-capable', content: 'yes' });
    addHeadElement('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
    addHeadElement('meta', { name: 'apple-mobile-web-app-title', content: 'Portal ADNT' });
    addHeadElement('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'default' });
  }
  return () => {
    document.head.querySelectorAll(`[${MANAGED}]`).forEach((element) => element.remove());
    clearInstallPrompt();
  };
}
