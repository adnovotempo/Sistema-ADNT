// Caminhos do aplicativo independentes do endereço de publicação.
// No Netlify o sistema fica na raiz ("/"); no GitHub Pages (homologação) fica
// em "/Sistema-ADNT/". O Vite informa o prefixo em import.meta.env.BASE_URL.

export const APP_BASE = import.meta.env.BASE_URL || '/';

/** Prefixo usado pelo React Router (sem barra final; vazio na raiz). */
export const ROUTER_BASENAME = APP_BASE === '/' ? undefined : APP_BASE.replace(/\/$/, '');

/** Endereço de um arquivo da pasta public, por exemplo assetUrl('/icons/icon-192.png'). */
export function assetUrl(path: string): string {
  return `${APP_BASE}${path.replace(/^\/+/, '')}`;
}

/** Endereço absoluto de uma rota do sistema, para links copiados e QR codes. */
export function absoluteAppUrl(path: string): string {
  return new URL(assetUrl(path), window.location.origin).toString();
}

/** Logo leve (45 KB), para as telas: cabeçalhos, abertura, página inicial. */
export const LOGO_URL = assetUrl('/logo-adnt.png');
/** Logo em alta resolução (381 KB), só para o que vai para impressão: documentos e certificados. */
export const LOGO_PRINT_URL = assetUrl('/Logo_AD_Novo_Tempo_transparente.png');

/** Áreas instaláveis como aplicativo: o Portal do Membro e a área administrativa. */
export const MEMBER_APP_PATH = '/membro';
/** Página pública de instalação: fica dentro do endereço do Portal para o navegador oferecer a instalação. */
export const APP_DOWNLOAD_PATH = `${MEMBER_APP_PATH}/app`;
export const ADMIN_APP_PATH = '/dashboard';
/** Entrada da área administrativa dentro do aplicativo instalado. */
export const ADMIN_APP_LOGIN_PATH = '/dashboard/entrar';

/** Caminho da rota atual sem o prefixo de publicação. */
export function stripBase(pathname: string): string {
  if (ROUTER_BASENAME && pathname.startsWith(ROUTER_BASENAME)) return pathname.slice(ROUTER_BASENAME.length) || '/';
  return pathname;
}

export function isMemberAppPath(pathname: string): boolean {
  const path = stripBase(pathname);
  return path === MEMBER_APP_PATH || path.startsWith(`${MEMBER_APP_PATH}/`);
}

export function isAdminAppPath(pathname: string): boolean {
  const path = stripBase(pathname);
  return path === ADMIN_APP_PATH || path.startsWith(`${ADMIN_APP_PATH}/`);
}

export type InstalledApp = 'member' | 'admin';
const APP_KIND_KEY = 'adnt-aplicativo';

/**
 * Qual aplicativo instalado abriu esta janela. É decidido pelo endereço de
 * abertura (o start_url de cada manifesto) e guardado só nesta janela.
 */
export function installedAppKind(): InstalledApp {
  try {
    const saved = sessionStorage.getItem(APP_KIND_KEY);
    if (saved === 'member' || saved === 'admin') return saved;
  } catch { /* armazenamento indisponível: decide pelo endereço */ }
  const kind: InstalledApp = isAdminAppPath(window.location.pathname) ? 'admin' : 'member';
  try { sessionStorage.setItem(APP_KIND_KEY, kind); } catch { /* sem armazenamento */ }
  return kind;
}

/** Página inicial do aplicativo instalado que está aberto. */
export function installedAppHome(): string {
  return installedAppKind() === 'admin' ? ADMIN_APP_PATH : MEMBER_APP_PATH;
}

/** Verdadeiro quando o sistema foi aberto pelo ícone da tela de início. */
export function isStandaloneDisplay(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches
    || window.matchMedia('(display-mode: fullscreen)').matches
    || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

/** Páginas legais continuam acessíveis de dentro do aplicativo. */
export const LEGAL_PATHS = ['/privacidade', '/termos'] as const;

export function isAllowedInStandalone(pathname: string): boolean {
  const path = stripBase(pathname);
  if ((LEGAL_PATHS as readonly string[]).includes(path)) return true;
  return installedAppKind() === 'admin' ? isAdminAppPath(pathname) : isMemberAppPath(pathname);
}
