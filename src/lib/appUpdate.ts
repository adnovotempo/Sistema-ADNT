/** Identificador da versão publicada que esta página está rodando. */
export const APP_BUILD: string = typeof __APP_BUILD__ === 'string' ? __APP_BUILD__ : 'local';

const CACHE_PATTERN = /^adnt-app-([a-z0-9]+)$/;

/** O identificador é o horário da montagem em base 36: número maior = versão mais nova. */
function buildNumber(cacheName: string): number {
  const match = CACHE_PATTERN.exec(cacheName);
  return match ? parseInt(match[1], 36) : Number.NaN;
}

/**
 * Diz se, entre os caches do aplicativo instalado (public/sw.js cria um por
 * versão, chamado adnt-app-<identificador>), existe um de versão mais nova que
 * a desta página. Não depende de o cache antigo já ter sido apagado.
 */
export function hasNewerBuild(cacheNames: readonly string[], currentBuild: string = APP_BUILD): boolean {
  const current = buildNumber(`adnt-app-${currentBuild}`);
  return cacheNames.some((name) => buildNumber(name) > current);
}

const RELOAD_KEY = 'adnt-recarregou';

/**
 * Recarrega a página no máximo uma vez por versão. Usado quando uma aba antiga
 * pede um pedaço do sistema que deixou de existir depois de uma publicação.
 * Devolve false quando já tentou nesta versão (para nunca entrar em laço).
 */
export function reloadOncePerBuild(): boolean {
  if (!canReloadForBuild()) return false;
  try {
    sessionStorage.setItem(RELOAD_KEY, APP_BUILD);
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * Diz se a recarga automática ainda pode ser tentada nesta versão. Sem
 * internet não adianta recarregar: a pessoa ficaria na tela de erro do navegador.
 */
export function canReloadForBuild(): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    return sessionStorage.getItem(RELOAD_KEY) !== APP_BUILD;
  } catch {
    return false;
  }
}

/** Erro típico de um pedaço do sistema que não pôde ser baixado. */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /dynamically imported module|Importing a module script failed|module script|not a valid JavaScript MIME type|Unable to preload CSS/i.test(message);
}
