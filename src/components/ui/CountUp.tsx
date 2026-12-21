import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Na renderização fora do navegador não há pintura a antecipar.
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const DURATION = 900;

interface CountUpProps {
  value: number;
  format: (value: number) => string;
}

/**
 * Número que conta até o valor ao entrar na tela e acompanha as mudanças
 * seguintes. Com "reduzir movimento" ativo no aparelho, aparece pronto.
 */
export function CountUp({ value, format }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const current = useRef(value);
  const started = useRef(false);
  const [shown, setShown] = useState(value);

  useBeforePaint(() => {
    const element = ref.current;
    const show = (next: number) => { current.current = next; setShown(next); };
    const from = started.current ? current.current : 0;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('motion-full');
    if (!element || calm || from === value || typeof IntersectionObserver === 'undefined') {
      started.current = true;
      show(value);
      return;
    }

    let frame = 0;
    show(from);
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      started.current = true;
      // O relógio do quadro pode estar atrás do instante atual: a contagem parte do primeiro quadro.
      let begin: number | null = null;
      const tick = (now: number) => {
        begin ??= now;
        const progress = Math.min(1, (now - begin) / DURATION);
        show(Math.round(from + (value - from) * (1 - (1 - progress) ** 4)));
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    observer.observe(element);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [value]);

  return <span ref={ref}>{format(shown)}</span>;
}
