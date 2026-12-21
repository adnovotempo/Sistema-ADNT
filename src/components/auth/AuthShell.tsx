import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ClockDial } from '@/components/public/ClockDial';
import { EASE_OUT } from '@/components/public/Scrolly';
import { LOGO_URL, isStandaloneDisplay } from '@/lib/appPaths';
import { useCalmMotion } from '@/lib/motion';

interface AuthShellProps {
  /** Linha abaixo do nome da igreja, ao lado do logotipo. */
  area: string;
  eyebrow: string;
  /** Frase do painel escuro; `accent` é o trecho final, em laranja. */
  title: string;
  accent: string;
  description: string;
  footnote: string;
  /** Conteúdo da coluna do formulário. */
  children: ReactNode;
}

/** Moldura das telas de acesso (administrativo e Portal do Membro), com a identidade do site. */
export function AuthShell({ area, eyebrow, title, accent, description, footnote, children }: AuthShellProps) {
  const calm = useCalmMotion();
  const rise = (delay: number) => ({
    initial: { opacity: 0, y: calm ? 0 : 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.8, ease: EASE_OUT, delay },
  });

  return (
    <main className="grid min-h-screen grid-rows-[auto_1fr] bg-white lg:grid-cols-[0.92fr_1.08fr] lg:grid-rows-1">
      <section className="relative isolate overflow-hidden bg-surface-950 px-5 pb-9 pt-6 text-white sm:px-8 lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-14">
        <div aria-hidden="true" className="pointer-events-none absolute -right-[30%] -top-[36%] -z-10 aspect-square w-[82%] sm:-right-[12%] sm:-top-[60%] sm:w-[56%] lg:-bottom-[16%] lg:-right-[34%] lg:top-auto lg:w-[104%]">
          <motion.div className="relative h-full w-full" initial={{ opacity: 0, scale: calm ? 1 : 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.6, ease: EASE_OUT, delay: 0.1 }}>
            <div className="absolute inset-[6%] rounded-full bg-[radial-gradient(closest-side,rgb(236_87_39/0.28),rgb(236_87_39/0.07)_55%,transparent)]" />
            <div className="absolute inset-0 animate-spin-slow"><ClockDial /></div>
          </motion.div>
        </div>

        <Link to="/" className="relative flex w-fit items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary-400">
          <img src={LOGO_URL} alt="" className="h-10 w-auto object-contain brightness-0 invert lg:h-12" />
          <span><span className="block font-display font-extrabold">AD Novo Tempo</span><span className="block text-xs text-surface-400">{area}</span></span>
        </Link>

        <div className="relative mt-9 max-w-md lg:mt-0 lg:pb-10">
          <motion.p {...rise(0.15)} className="eyebrow text-primary-400">{eyebrow}</motion.p>
          <motion.h1 {...rise(0.25)} className="mt-4 font-serif text-[2.15rem] font-semibold leading-[1.04] tracking-tight sm:text-5xl lg:mt-6 xl:text-6xl">{title} <span className="text-primary-400">{accent}</span></motion.h1>
          <motion.p {...rise(0.4)} className="mt-4 hidden text-sm leading-7 text-surface-300 sm:block lg:mt-6">{description}</motion.p>
        </div>

        <p className="relative hidden text-xs text-surface-500 lg:block">{footnote}</p>
      </section>

      <section className="flex items-start justify-center px-5 py-9 sm:px-8 lg:items-center lg:py-12">
        <div className="stagger w-full max-w-md">
          {!isStandaloneDisplay() && <Link to="/" className="mb-9 inline-flex items-center gap-2 text-sm font-semibold text-surface-600 transition hover:text-primary-700 lg:mb-12"><ArrowLeft size={16} />Voltar ao site</Link>}
          {children}
        </div>
      </section>
    </main>
  );
}
