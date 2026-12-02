import { useLayoutEffect, useRef, type ReactNode } from 'react';

interface PageTransitionProps {
  children: ReactNode;
  className?: string;
  /** A entrada é repetida quando este valor muda, sem remontar o conteúdo. */
  transitionKey: string;
}

/**
 * Entrada suave de páginas e abas. Usa a Web Animations API: nada é remontado
 * (os dados não recarregam) e nenhum transform permanece no contêiner, o que
 * quebraria modais com position: fixed.
 */
export function PageTransition({ children, className, transitionKey }: PageTransitionProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element?.animate) return;
    // Com 'reduzir movimento' ativo, apenas esmaece, sem deslocar.
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animation = element.animate(
      reduce ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
      { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    );
    return () => animation.cancel();
  }, [transitionKey]);

  return <div ref={ref} className={className}>{children}</div>;
}
