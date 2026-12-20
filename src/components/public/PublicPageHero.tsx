import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { EASE_OUT, MaskedLine } from '@/components/public/Scrolly';
import { useCalmMotion } from '@/lib/motion';

interface PublicPageHeroProps {
  eyebrow: string;
  title: string;
  description?: string;
  children?: ReactNode;
}

/** Abertura escura das páginas internas do site, no mesmo tom da página inicial. */
export function PublicPageHero({ eyebrow, title, description, children }: PublicPageHeroProps) {
  const calm = useCalmMotion();
  return (
    <section className="relative overflow-clip bg-surface-950 text-white">
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-40 h-[30rem] w-[30rem] rounded-full bg-primary-600/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-1/2 hidden h-[26rem] w-[26rem] -translate-y-1/2 rounded-full border border-white/[0.07] lg:block" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-4 top-1/2 hidden h-[16rem] w-[16rem] -translate-y-1/2 rounded-full border border-white/[0.06] lg:block" />
      <div className="container-page relative py-16 sm:py-20 lg:py-24">
        <motion.p className="eyebrow text-primary-300" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.7 }}>{eyebrow}</motion.p>
        <h1 className="mt-6 max-w-4xl font-serif text-[clamp(2.9rem,6.4vw,5rem)] font-semibold leading-[0.98] tracking-[-0.012em]">
          <MaskedLine delay={0.08}>{title}</MaskedLine>
        </h1>
        {description && (
          <motion.p
            className="mt-6 max-w-2xl text-base leading-8 text-surface-300 sm:text-lg"
            initial={{ opacity: 0, y: calm ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.3, ease: EASE_OUT }}
          >
            {description}
          </motion.p>
        )}
        {children}
      </div>
    </section>
  );
}
