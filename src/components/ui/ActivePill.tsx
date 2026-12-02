import { motion, useReducedMotion } from 'framer-motion';

/** Fundo do item ativo, que desliza de uma aba para a outra. */
export function ActivePill({ id, className = '' }: { id: string; className?: string }) {
  const reduce = useReducedMotion();
  return <motion.span aria-hidden="true" layoutId={id} className={`absolute inset-0 -z-10 ${className}`} transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 38 }} />;
}
