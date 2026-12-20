import { useRef } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { useCalmMotion } from '@/lib/motion';
import { Reveal } from '@/components/public/Scrolly';
import { CHURCH_VALUES, type ChurchValue } from '@/config/churchValues';

const TONES = [
  { card: 'bg-paper text-surface-950 ring-1 ring-black/[0.06]', icon: 'bg-white text-primary-700 ring-1 ring-black/[0.06]', note: 'border-primary-500 text-surface-600', body: 'text-surface-600' },
  { card: 'bg-surface-950 text-white', icon: 'bg-white/[0.08] text-primary-300 ring-1 ring-white/10', note: 'border-primary-500 text-surface-300', body: 'text-surface-300' },
  { card: 'bg-white text-surface-950 shadow-elevated ring-1 ring-black/[0.07]', icon: 'bg-primary-50 text-primary-700', note: 'border-primary-500 text-surface-600', body: 'text-surface-600' },
  { card: 'bg-gradient-to-br from-primary-600 via-primary-700 to-primary-800 text-white', icon: 'bg-white/15 text-white ring-1 ring-white/25', note: 'border-white/60 text-white/90', body: 'text-white/90' },
];

function ValueCard({ value, index, total, progress, shrink }: { value: ChurchValue; index: number; total: number; progress: MotionValue<number>; shrink: boolean }) {
  const tone = TONES[index % TONES.length];
  const Icon = value.icon;
  // Os cartões de trás encolhem um pouco à medida que os seguintes chegam.
  const scale = useTransform(progress, [index / total, 1], [1, 1 - (total - 1 - index) * 0.035]);
  return (
    <div
      className="[@media(min-height:620px)]:sticky"
      style={{ top: `calc(${index * 16}px + 6.25rem)` }}
    >
      <motion.article
        style={shrink ? { scale } : undefined}
        className={`relative flex min-h-[420px] origin-top flex-col justify-between overflow-hidden rounded-[2rem] p-8 sm:p-11 [@media(min-height:620px)]:h-[62vh] [@media(min-height:620px)]:max-h-[620px] ${tone.card}`}
      >
        <Icon aria-hidden="true" strokeWidth={0.5} className="pointer-events-none absolute -bottom-14 -right-10 h-[19rem] w-[19rem] opacity-[0.09]" />
        <div className="relative flex items-center justify-between">
          <span className={`flex h-12 w-12 items-center justify-center rounded-full ${tone.icon}`}><Icon size={21} /></span>
          <span className="text-xs font-semibold tabular-nums tracking-[0.2em] opacity-60">{index + 1} / {total}</span>
        </div>
        <div className="relative">
          <h3 className="font-serif text-[clamp(3.4rem,8vw,6.25rem)] font-semibold leading-[0.95] tracking-[-0.012em]">{value.title}</h3>
          <p className={`mt-5 max-w-md text-base leading-8 sm:text-lg ${tone.body}`}>{value.text}</p>
          {value.note && <p className={`mt-4 max-w-md border-l-2 pl-4 text-sm leading-7 ${tone.note}`}>{value.note}</p>}
        </div>
      </motion.article>
    </div>
  );
}

/** Os valores da igreja em cartões que se empilham com a rolagem. */
export function Values() {
  const ref = useRef<HTMLDivElement>(null);
  const calm = useCalmMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const total = CHURCH_VALUES.length;

  return (
    <section id="valores" className="scroll-mt-[76px] bg-white py-24 lg:py-32">
      <div className="container-page grid gap-12 lg:grid-cols-[0.74fr_1.26fr] lg:gap-16">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <Reveal>
            <p className="eyebrow text-primary-700">Nossos valores</p>
            <h2 className="mt-7 font-serif text-[clamp(2.6rem,4.6vw,4rem)] font-semibold leading-[1.02] tracking-[-0.012em] text-surface-950">
              Firmados na Palavra.<br />Presentes na vida.
            </h2>
            <p className="mt-6 max-w-sm text-base leading-8 text-surface-600">
              Quatro valores orientam a caminhada da AD Novo Tempo, dentro e fora do templo.
            </p>
          </Reveal>
        </div>
        <div ref={ref} className="space-y-5">
          {CHURCH_VALUES.map((value, index) => (
            <ValueCard key={value.title} value={value} index={index} total={total} progress={scrollYProgress} shrink={!calm} />
          ))}
        </div>
      </div>
    </section>
  );
}
