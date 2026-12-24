// Em que aparelho e navegador a página de instalação do aplicativo foi aberta.

export type InstallDevice = 'android' | 'ios' | 'desktop';

export function detectInstallDevice(): InstallDevice {
  const agent = navigator.userAgent;
  if (/android/i.test(agent)) return 'android';
  // O iPad se apresenta como Mac: a diferença é a tela de toque.
  if (/iphone|ipad|ipod/i.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  // Android com "versão para computador" ligada se apresenta como Linux de mesa.
  if (/Linux/i.test(agent) && !/CrOS/i.test(agent) && navigator.maxTouchPoints > 1) return 'android';
  return 'desktop';
}

/**
 * Página aberta por dentro de outro aplicativo (Instagram, Facebook, TikTok…).
 * Esses navegadores embutidos não instalam aplicativos: é preciso abrir no
 * Chrome ou no Safari.
 */
export function isInAppBrowser(): boolean {
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|Snapchat|; wv\)/i.test(navigator.userAgent);
}

/** Chrome, Firefox ou Edge no iPhone: o botão Compartilhar fica em outro lugar. */
export function isIosAlternativeBrowser(): boolean {
  return /CriOS|FxiOS|EdgiOS|OPiOS/i.test(navigator.userAgent);
}

/** Endereço que faz o Android abrir a página no Chrome a partir de outro aplicativo. */
export function chromeIntentUrl(url: string): string {
  const target = new URL(url);
  return `intent://${target.host}${target.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(target.toString())};end`;
}
