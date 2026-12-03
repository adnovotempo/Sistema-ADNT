import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';

interface DrawerProps { open: boolean; title: string; subtitle?: string; onClose: () => void; children: ReactNode; footer?: ReactNode }

/** Painel lateral no computador e tela cheia no celular. */
export function Drawer({ open, title, subtitle, onClose, children, footer }: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => panelRef.current?.focus());
    const handleKey = (event: KeyboardEvent) => {
      // Uma lista ou calendário aberto por cima trata o próprio Esc.
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('[role="listbox"]')) closeRef.current();
      if (event.key !== 'Tab' || !panelRef.current?.contains(document.activeElement)) return;
      const items = [...panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled):not([tabindex="-1"]), textarea:not(:disabled)')];
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => { window.removeEventListener('keydown', handleKey); document.body.style.overflow = overflow; previous?.focus(); };
  }, [open]);

  return createPortal(<AnimatePresence>{open && <motion.div key="drawer" className="fixed inset-0 z-[60] flex justify-end bg-surface-950/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <motion.div ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} initial={{ x: reduce ? 0 : 48 }} animate={{ x: 0 }} exit={{ x: reduce ? 0 : 48 }} transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }} className="flex h-[100dvh] w-full flex-col bg-white shadow-elevated outline-none focus-visible:ring-0 focus-visible:ring-offset-0 sm:max-w-xl">
      <header className="flex items-start justify-between gap-3 border-b border-surface-100 px-5 py-4 sm:px-6" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
        <div className="min-w-0"><h2 className="break-words text-xl font-bold text-surface-950">{title}</h2>{subtitle && <p className="mt-1 text-sm text-surface-600">{subtitle}</p>}</div>
        <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-lg p-2 text-surface-500 transition hover:bg-surface-100 hover:text-surface-900"><X size={20} /></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">{children}</div>
      {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-surface-100 px-5 py-4 sm:px-6" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>{footer}</footer>}
    </motion.div>
  </motion.div>}</AnimatePresence>, document.body);
}
