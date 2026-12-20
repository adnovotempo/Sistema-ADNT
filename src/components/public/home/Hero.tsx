import { useRef } from 'react';
import { ArrowRight, CalendarDays, MapPin, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useCalmMotion } from '@/lib/motion';
import { EASE_OUT, MaskedLine } from '@/components/public/Scrolly';
import { LOGO_URL } from '@/lib/appPaths';
import { imageUrl, type SiteContent } from '@/services/siteContent';

const shortcuts = [
  { to: '/agenda', icon: CalendarDays, title: 'Cultos e encontros', text: 'Confira nossa programação' },
  { to: '/congregacoes', icon: MapPin, title: 'Encontre uma congregação', text: 'Será uma alegria receber você' },
  { to: '/videos', icon: Play, title: 'Vídeos e transmissões', text: 'A Palavra também em sua casa' },
];

/** Cada frase do título em sua linha; títulos longos ficam em um bloco só. */
function titleLines(title: string) {
  const parts = title.match(/[^.!?]+[.!?]*/g)?.map((part) => part.trim()).filter(Boolean) ?? [];
  return parts.length >= 2 && parts.length <= 3 ? parts : [title];
}

const TICKS = Array.from({ length: 60 }, (_, index) => index);

/** Mostrador de relógio em volta da chama: o "tempo" de Novo Tempo. */
function Dial() {
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full" fill="none">
      <circle cx="200" cy="200" r="197" stroke="white" strokeOpacity="0.07" />
      <circle cx="200" cy="200" r="148" stroke="white" strokeOpacity="0.05" />
      {TICKS.map((tick) => {
        const major = tick % 5 === 0;
        return (
          <line
            key={tick}
            x1="200" x2="200" y1={major ? 14 : 18} y2="28"
            stroke={tick === 0 ? '#ec5727' : 'white'}
            strokeOpacity={tick === 0 ? 1 : major ? 0.4 : 0.16}
            strokeWidth={tick === 0 ? 2.5 : 1.25}
            strokeLinecap="round"
            transform={`rotate(${tick * 6} 200 200)`}
          />
        );
      })}
    </svg>
  );
}

export function Hero({ site }: { site: SiteContent }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useCalmMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const textY = useTransform(scrollYProgress, [0, 1], [0, -110]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.62], [1, 0]);
  const artY = useTransform(scrollYProgress, [0, 1], [0, 150]);
  const artScale = useTransform(scrollYProgress, [0, 1], [1, 1.16]);
  const dialTurn = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const cover = imageUrl(site.imagem_capa);
  const lines = titleLines(site.titulo);

  return (
    <section id="inicio" ref={ref} className="relative -mt-[76px] flex min-h-[100svh] flex-col overflow-clip bg-surface-950 text-white">
      {cover ? (
        <>
          <motion.img src={cover} alt="" aria-hidden="true" style={reduce ? undefined : { scale: artScale }} className="absolute inset-0 h-full w-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-surface-950 via-surface-950/80 to-surface-950/25" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-surface-950 via-transparent to-surface-950/60" />
        </>
      ) : (
        <div aria-hidden="true" className="pointer-events-none absolute right-[-34%] top-[46%] aspect-square w-[118vw] max-w-[720px] -translate-y-1/2 opacity-45 sm:right-[-12%] sm:w-[70vw] lg:right-[4%] lg:top-[47%] lg:w-[40vw] lg:max-w-[600px] lg:opacity-100">
          <motion.div
            className="h-full w-full"
            initial={{ opacity: 0, scale: reduce ? 1 : 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.6, ease: EASE_OUT, delay: 0.15 }}
          >
          <motion.div className="relative h-full w-full" style={reduce ? undefined : { y: artY, scale: artScale }}>
            <div className="absolute inset-[8%] rounded-full bg-[radial-gradient(closest-side,rgb(236_87_39/0.34),rgb(236_87_39/0.08)_55%,transparent)]" />
            <motion.div className="absolute inset-0" style={reduce ? undefined : { rotate: dialTurn }}>
              <div className="h-full w-full animate-spin-slow"><Dial /></div>
            </motion.div>
            <div className="absolute inset-0 flex items-center justify-center">
              <img src={LOGO_URL} alt="" className="h-[56%] w-auto animate-breathe object-contain drop-shadow-[0_0_56px_rgb(236_87_39/0.5)]" />
            </div>
          </motion.div>
          </motion.div>
        </div>
      )}

      <div className="container-page relative flex flex-1 items-center pb-14 pt-[calc(76px+3.5rem)]">
        <motion.div style={reduce ? { opacity: textOpacity } : { y: textY, opacity: textOpacity }} className="max-w-3xl">
          <motion.p
            className="eyebrow text-primary-300"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.1 }}
          >
            Assembleia de Deus Novo Tempo
          </motion.p>
          <h1 className="mt-7 font-serif text-[clamp(3.1rem,8.6vw,7rem)] font-semibold leading-[0.96] tracking-[-0.012em]">
            {lines.map((line, index) => (
              <MaskedLine key={index} delay={0.2 + index * 0.12} className={lines.length > 1 && index === lines.length - 1 ? 'text-primary-400' : ''}>
                {line}
              </MaskedLine>
            ))}
          </h1>
          <motion.p
            className="mt-8 max-w-xl text-base leading-8 text-surface-300 sm:text-lg"
            initial={{ opacity: 0, y: reduce ? 0 : 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.55, ease: EASE_OUT }}
          >
            {site.descricao}
          </motion.p>
          <motion.div
            className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-4"
            initial={{ opacity: 0, y: reduce ? 0 : 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.7, ease: EASE_OUT }}
          >
            <Link to="/congregacoes" className="cta cta-brand sheen group h-[52px] px-7">
              Venha nos visitar <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <Link to="/videos#ao-vivo" className="group inline-flex items-center gap-3 text-sm font-bold text-white">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 transition-all duration-300 group-hover:border-primary-400 group-hover:bg-primary-600"><Play size={15} className="translate-x-px fill-current" /></span>
              Acompanhe nossos cultos
            </Link>
          </motion.div>
        </motion.div>

        <div aria-hidden="true" className="absolute bottom-7 right-8 hidden items-center gap-3 text-[10px] font-bold uppercase tracking-[0.3em] text-surface-400 lg:flex">
          Role para conhecer
          <span className="relative block h-10 w-px overflow-hidden bg-white/15"><span className="absolute inset-x-0 top-0 h-1/2 animate-scroll-cue bg-primary-400" /></span>
        </div>
      </div>

      <motion.nav
        aria-label="Encontre o que procura"
        className="relative border-t border-white/10 bg-white/[0.03] backdrop-blur-md"
        initial={{ opacity: 0, y: reduce ? 0 : 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.9, ease: EASE_OUT }}
      >
        <div className="container-page grid sm:grid-cols-3">
          {shortcuts.map(({ to, icon: Icon, title, text }, index) => (
            <Link key={to} to={to} className={`group flex items-center gap-4 py-5 sm:py-6 ${index > 0 ? 'border-t border-white/10 sm:border-l sm:border-t-0 sm:pl-6' : ''} ${index < 2 ? 'sm:pr-6' : ''}`}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-primary-300 ring-1 ring-inset ring-white/10 transition-all duration-300 group-hover:bg-primary-600 group-hover:text-white"><Icon size={18} /></span>
              <span className="min-w-0">
                <span className="block text-sm font-bold">{title}</span>
                <span className="mt-0.5 block text-xs text-surface-400">{text}</span>
              </span>
              <ArrowRight size={16} className="ml-auto shrink-0 text-surface-500 transition-all duration-300 group-hover:translate-x-1 group-hover:text-white" />
            </Link>
          ))}
        </div>
      </motion.nav>
    </section>
  );
}
