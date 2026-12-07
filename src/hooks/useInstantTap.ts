import { useRef, type TouchEvent } from 'react';

/**
 * No celular, o primeiro toque enquanto a tela ainda está rolando só para a
 * rolagem e o navegador não dispara o clique. Estes eventos de toque executam
 * a ação já nesse primeiro toque (e evitam o clique duplicado depois).
 * Teclado e mouse continuam usando o clique normal.
 */
export function useInstantTap() {
  const start = useRef<{ x: number; y: number } | null>(null);
  return (action: () => void) => ({
    onTouchStart: (event: TouchEvent) => {
      const touch = event.touches[0];
      start.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
    },
    onTouchEnd: (event: TouchEvent) => {
      const origin = start.current;
      start.current = null;
      const touch = event.changedTouches[0];
      // Arrastar o dedo não conta como toque.
      if (!origin || !touch || Math.hypot(touch.clientX - origin.x, touch.clientY - origin.y) > 10) return;
      event.preventDefault();
      action();
    },
  });
}
