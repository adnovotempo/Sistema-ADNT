import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { useCalmMotion } from '@/lib/motion';

/** Curva de saída suave usada em todas as entradas do site. */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** Barra fina no topo que acompanha o avanço da leitura. */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 160, damping: 30, mass: 0.3 });
  return createPortal(
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-primary-600 via-primary-500 to-accent-400"
    />,
    document.body,
  );
}

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  /** Deslocamento inicial, em pixels. */
  y?: number;
}

/** Entrada única do bloco quando ele chega à tela. */
export function Reveal({ children, className, delay = 0, y = 32 }: RevealProps) {
  const reduce = useCalmMotion();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reduce ? 0 : y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: reduce ? 0.3 : 0.9, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

/** Linha de título que sobe por trás de uma máscara. */
export function MaskedLine({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduce = useCalmMotion();
  return (
    <span className="-mb-[0.14em] block overflow-hidden pb-[0.14em]">
      <motion.span
        className={`block ${className}`}
        initial={reduce ? { opacity: 0 } : { y: '112%' }}
        animate={reduce ? { opacity: 1 } : { y: 0 }}
        transition={{ duration: reduce ? 0.3 : 1.05, delay, ease: EASE_OUT }}
      >
        {children}
      </motion.span>
    </span>
  );
}

const bare = (word: string) => word.replace(/[.,:;!?]/g, '').toLowerCase();

function accentMask(words: string[], phrases: string[]) {
  const mask = words.map(() => false);
  phrases.forEach((phrase) => {
    const parts = phrase.split(' ').map(bare);
    for (let start = 0; start <= words.length - parts.length; start += 1) {
      if (parts.every((part, offset) => bare(words[start + offset]) === part)) {
        parts.forEach((_, offset) => { mask[start + offset] = true; });
      }
    }
  });
  return mask;
}

function ScrollWord({ word, accent, progress, range }: { word: string; accent: boolean; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.16, 1]);
  const [, core, punctuation] = word.match(/^(.*?)([.,:;!?]*)$/) ?? [word, word, ''];
  return (
    <motion.span style={{ opacity }}>
      <span className={accent ? 'text-primary-600' : undefined}>{core}</span>
      {punctuation}{' '}
    </motion.span>
  );
}

interface ScrollWordsProps {
  text: string;
  /** Trechos que recebem a cor da marca. */
  accents?: string[];
  progress: MotionValue<number>;
  /** Faixa do progresso em que a frase se acende. */
  from?: number;
  to?: number;
}

/** Frase cujas palavras se acendem, uma a uma, conforme a rolagem. */
export function ScrollWords({ text, accents = [], progress, from = 0, to = 1 }: ScrollWordsProps) {
  const words = text.split(' ');
  const mask = accentMask(words, accents);
  const step = (to - from) / words.length;
  return <>{words.map((word, index) => (
    <ScrollWord key={index} word={word} accent={mask[index]} progress={progress} range={[from + index * step, from + (index + 1.6) * step]} />
  ))}</>;
}

export interface Chapter {
  id: string;
  label: string;
}

/** Marcadores laterais dos capítulos da página, em telas largas. */
export function ChapterRail({ chapters }: { chapters: Chapter[] }) {
  const calm = useCalmMotion();
  const [active, setActive] = useState(chapters[0]?.id);
  const key = chapters.map((chapter) => chapter.id).join('|');

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => { if (entry.isIntersecting) setActive(entry.target.id); }),
      { rootMargin: '-45% 0px -45% 0px' },
    );
    key.split('|').forEach((id) => { const element = document.getElementById(id); if (element) observer.observe(element); });
    return () => observer.disconnect();
  }, [key]);

  return createPortal(
    <nav aria-label="Capítulos da página" className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 xl:block">
      <ol className="flex flex-col items-end">
        {chapters.map((chapter) => {
          const current = chapter.id === active;
          return (
            <li key={chapter.id}>
              <button
                type="button"
                aria-current={current ? 'true' : undefined}
                onClick={() => document.getElementById(chapter.id)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })}
                className="group flex items-center gap-2.5 rounded-full py-[7px] pl-3"
              >
                <span className="pointer-events-none translate-x-1 rounded-full bg-surface-950 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 shadow-elevated ring-1 ring-white/10 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
                  {chapter.label}
                </span>
                <span className={`h-[5px] rounded-full transition-all duration-500 ease-spring ${current ? 'w-7 bg-primary-500' : 'w-2.5 bg-surface-400/70 group-hover:w-4 group-hover:bg-primary-400'}`} />
              </button>
            </li>
          );
        })}
      </ol>
    </nav>,
    document.body,
  );
}
