import { assetUrl } from '@/lib/appPaths';

// O manifesto de cada aplicativo só é colocado nas páginas dele: o do Portal
// do Membro dentro do portal e na página pública de instalação (/membro/app),
// e o da área administrativa só para quem tem acesso a ela. Sem manifesto, o
// navegador não oferece a instalação no restante do site público.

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

const APPS = {
  member: { manifest: '/membro.webmanifest', title: 'Portal ADNT', statusBar: 'default', icon: '/icons/icon-192.png' },
  admin: { manifest: '/admin.webmanifest', title: 'Gestão ADNT', statusBar: 'black', icon: '/icons/admin-192.png' },
} as const;

function enableAppManifest(app: keyof typeof APPS): () => void {
  const config = APPS[app];
  document.head.querySelectorAll(`[${MANAGED}]`).forEach((element) => element.remove());
  addHeadElement('link', { rel: 'manifest', href: assetUrl(config.manifest) });
  // O ícone do iPhone é o da página: troca pelo do aplicativo e devolve depois.
  const touchIcon = document.head.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  const originalIcon = touchIcon?.getAttribute('href') ?? null;
  touchIcon?.setAttribute('href', assetUrl(config.icon));
  addHeadElement('meta', { name: 'mobile-web-app-capable', content: 'yes' });
  addHeadElement('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  addHeadElement('meta', { name: 'apple-mobile-web-app-title', content: config.title });
  addHeadElement('meta', { name: 'apple-mobile-web-app-status-bar-style', content: config.statusBar });
  return () => {
    document.head.querySelectorAll(`[${MANAGED}]`).forEach((element) => element.remove());
    if (touchIcon && originalIcon !== null) touchIcon.setAttribute('href', originalIcon);
    clearInstallPrompt();
  };
}

/** Torna a página atual instalável como "Portal do Membro". Devolve a limpeza. */
export function enableMemberAppManifest(): () => void { return enableAppManifest('member'); }

/** Torna a página instalável como o aplicativo da área administrativa. Devolve a limpeza. */
export function enableAdminAppManifest(): () => void { return enableAppManifest('admin'); }
