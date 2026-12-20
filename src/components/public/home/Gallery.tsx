import { useLayoutEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useScroll, useTransform } from 'framer-motion';
import { useCalmMotion } from '@/lib/motion';
import { Reveal } from '@/components/public/Scrolly';
import type { MediaItem } from '@/services/siteContent';

/**
 * Fotos da comunidade. Em telas largas a faixa corre de lado enquanto a página
 * desce; no celular (ou com "reduzir movimento") vira uma faixa de arrastar.
 */
export function Gallery({ photos }: { photos: MediaItem[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const reduce = useCalmMotion();
  const [distance, setDistance] = useState(0);
  const travel = useMotionValue(0);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] });
  const x = useTransform([scrollYProgress, travel], ([progress, total]: number[]) => -progress * total);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const measure = () => {
      const wide = window.matchMedia('(min-width: 1024px) and (min-height: 620px)').matches;
      const next = wide ? Math.max(0, track.scrollWidth - window.innerWidth) : 0;
      travel.set(next);
      setDistance(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [photos.length, travel]);

  const pinned = !reduce && distance > 0;

  return (
    <section id="fotos" ref={sectionRef} className="relative scroll-mt-[76px] bg-white" style={pinned ? { height: `calc(100vh + ${distance}px)` } : undefined}>
      <div className={pinned ? 'sticky top-0 flex h-screen flex-col justify-center overflow-clip pt-[76px]' : 'py-24 lg:py-32'}>
        <div className="container-page">
          <Reveal>
            <p className="eyebrow text-primary-700">Nossa comunidade</p>
            <h2 className="mt-7 font-serif text-[clamp(2.6rem,4.6vw,4rem)] font-semibold leading-[1.02] tracking-[-0.012em] text-surface-950">Momentos que compartilhamos</h2>
          </Reveal>
        </div>
        <div className={pinned ? 'mt-10' : 'scrollbar-none mt-10 snap-x snap-mandatory overflow-x-auto'}>
          <motion.div
            ref={trackRef}
            style={pinned ? { x } : undefined}
            className="flex w-max gap-5 px-4 sm:gap-7 sm:px-6 lg:px-[max(2rem,calc((100vw-80rem)/2+2rem))]"
          >
            {photos.map((photo, index) => (
              <figure key={photo.url + index} className={`group w-[76vw] max-w-[25rem] shrink-0 snap-center ${pinned && index % 2 === 1 ? 'translate-y-10' : ''}`}>
                <div className="overflow-hidden rounded-[1.75rem] bg-surface-100">
                  <img src={photo.url} alt={photo.titulo} loading="lazy" className={`w-full object-cover transition-transform duration-700 ease-spring group-hover:scale-[1.04] ${pinned ? 'h-[46vh]' : 'aspect-[4/5]'}`} />
                </div>
                <figcaption className="mt-4 flex items-baseline gap-3 text-sm text-surface-600">
                  <span className="font-serif text-xl font-semibold tabular-nums text-primary-600">{String(index + 1).padStart(2, '0')}</span>
                  {photo.titulo}
                </figcaption>
              </figure>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
