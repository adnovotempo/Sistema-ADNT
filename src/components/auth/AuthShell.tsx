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
  /** Nome da área no celular, onde o painel escuro não aparece. */
  mobileTitle: string;
  eyebrow: string;
  /** Frase do painel escuro; `accent` é o trecho final, em laranja. */
  title: string;
  accent: string;
  description: string;
  footnote: string;
  /** Conteúdo da coluna do formulário. */
  children: ReactNode;
}

/**
 * Moldura das telas de acesso (administrativo e Portal do Membro). No
 * computador, o painel escuro com a identidade do site fica ao lado do
 * formulário; no celular aparece só o formulário, para entrar sem rolar a tela.
 */
export function AuthShell({ area, mobileTitle, eyebrow, title, accent, description, footnote, children }: AuthShellProps) {
  const calm = useCalmMotion();
  const rise = (delay: number) => ({
    initial: { opacity: 0, y: calm ? 0 : 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.8, ease: EASE_OUT, delay },
  });

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[0.92fr_1.08fr]">
      <section className="relative isolate hidden overflow-hidden bg-surface-950 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-[16%] -right-[34%] -z-10 aspect-square w-[104%]">
          <motion.div className="relative h-full w-full" initial={{ opacity: 0, scale: calm ? 1 : 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.6, ease: EASE_OUT, delay: 0.1 }}>
            <div className="absolute inset-[6%] rounded-full bg-[radial-gradient(closest-side,rgb(236_87_39/0.28),rgb(236_87_39/0.07)_55%,transparent)]" />
            <div className="absolute inset-0 animate-spin-slow"><ClockDial /></div>
          </motion.div>
        </div>

        <Link to="/" className="relative flex w-fit items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary-400">
          <img src={LOGO_URL} alt="" className="h-12 w-auto object-contain brightness-0 invert" />
          <span><span className="block font-display font-extrabold">AD Novo Tempo</span><span className="block text-xs text-surface-400">{area}</span></span>
        </Link>

        <div className="relative max-w-md pb-10">
          <motion.p {...rise(0.15)} className="eyebrow text-primary-400">{eyebrow}</motion.p>
          <motion.h1 {...rise(0.25)} className="mt-6 font-serif text-5xl font-semibold leading-[1.04] tracking-tight xl:text-6xl">{title} <span className="text-primary-400">{accent}</span></motion.h1>
          <motion.p {...rise(0.4)} className="mt-6 text-sm leading-7 text-surface-300">{description}</motion.p>
        </div>

        <p className="relative text-xs text-surface-500">{footnote}</p>
      </section>

      <section className="flex items-center justify-center px-5 py-8 sm:px-8 lg:py-12">
        <div className="stagger w-full max-w-md">
          {!isStandaloneDisplay() && <Link to="/" className="-mt-3 mb-4 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-surface-600 transition hover:text-primary-700 lg:mb-9"><ArrowLeft size={16} />Voltar ao site</Link>}
          <div className="mb-7 flex items-center gap-3 lg:hidden">
            <img src={LOGO_URL} alt="AD Novo Tempo" className="h-11 w-auto object-contain" />
            <p className="font-display text-lg font-extrabold text-surface-950">{mobileTitle}</p>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
