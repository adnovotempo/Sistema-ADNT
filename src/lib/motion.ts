import { useReducedMotion } from 'framer-motion';

const STORAGE_KEY = 'adnt-movimento';

/**
 * Quem está em um aparelho com "reduzir movimento" (no Windows, "Mostrar
 * animações" desligado) pode ver o site com todos os efeitos abrindo qualquer
 * página com ?movimento=completo. A escolha vale até fechar a aba;
 * ?movimento=reduzido desfaz.
 */
function readFullMotion(): boolean {
  try {
    const choice = new URLSearchParams(window.location.search).get('movimento');
    if (choice === 'completo') sessionStorage.setItem(STORAGE_KEY, 'completo');
    if (choice === 'reduzido') sessionStorage.removeItem(STORAGE_KEY);
    return sessionStorage.getItem(STORAGE_KEY) === 'completo';
  } catch {
    return false;
  }
}

export const FULL_MOTION = readFullMotion();
// As regras de "reduzir movimento" do index.css deixam de valer com esta classe.
if (FULL_MOTION) document.documentElement.classList.add('motion-full');

/**
 * Verdadeiro quando o aparelho pede menos movimento: os efeitos trocam
 * deslocamento, zoom e giro por esmaecimento e mudança de cor.
 */
export function useCalmMotion(): boolean {
  return Boolean(useReducedMotion()) && !FULL_MOTION;
}
