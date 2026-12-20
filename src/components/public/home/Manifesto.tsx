import { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useCalmMotion } from '@/lib/motion';
import { ScrollWords } from '@/components/public/Scrolly';

const STATEMENT = 'Cremos em uma fé vivida todos os dias: na adoração, no ensino das Escrituras, na comunhão e no cuidado com o próximo.';
const ACCENTS = ['adoração', 'ensino das Escrituras', 'comunhão', 'cuidado com o próximo'];

/** A declaração da igreja, que se acende palavra por palavra com a rolagem. */
export function Manifesto() {
  const ref = useRef<HTMLElement>(null);
  const calm = useCalmMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.75', 'end end'] });
  const closing = useTransform(scrollYProgress, [0.8, 0.94], [0, 1]);
  const rule = useTransform(scrollYProgress, [0.05, 0.9], [0, 1]);

  return (
    <section id="fe" ref={ref} className="relative h-[240vh] scroll-mt-[76px] bg-paper">
      <div className="sticky top-0 flex h-[100svh] items-center pt-[76px]">
        <div className="container-page">
          <p className="eyebrow text-primary-700">Nossa igreja</p>
          <p className="mt-8 max-w-6xl font-serif text-[clamp(2.1rem,5.6vw,4.9rem)] font-semibold leading-[1.04] tracking-[-0.012em] text-surface-950">
            <ScrollWords text={STATEMENT} accents={ACCENTS} progress={scrollYProgress} from={0.06} to={0.78} />
          </p>
          <div className="mt-10 flex items-center gap-6">
            <motion.span aria-hidden="true" style={calm ? { opacity: rule } : { scaleX: rule }} className="hidden h-px w-40 origin-left bg-primary-500 sm:block" />
            <motion.div style={{ opacity: closing }}>
              <Link to="/igreja" className="group inline-flex items-center gap-3 text-sm font-bold text-primary-700">
                Conheça nossa história <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
