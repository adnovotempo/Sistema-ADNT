import { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useCalmMotion } from '@/lib/motion';
import { Reveal } from '@/components/public/Scrolly';
import { YouTubePlayer } from '@/components/public/YouTubePlayer';
import type { SiteContent } from '@/services/siteContent';

/** Transmissão ou vídeo mais recente, que cresce ao entrar na tela. */
export function Messages({ site }: { site: SiteContent }) {
  const ref = useRef<HTMLDivElement>(null);
  const calm = useCalmMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.86, 1]);
  const opacity = useTransform(scrollYProgress, [0, 0.5], [0.4, 1]);
  const url = site.live_url || site.videos[0]?.url;
  if (!url) return null;

  return (
    <section id="videos" className="scroll-mt-[76px] overflow-clip bg-surface-950 py-24 text-white lg:py-32">
      <div className="container-page">
        <Reveal className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="eyebrow text-primary-300">Cultos e mensagens</p>
            <h2 className="mt-7 font-serif text-[clamp(2.6rem,5.4vw,4.75rem)] font-semibold leading-[1] tracking-[-0.012em]">
              Separe um tempo<br />para ouvir a Palavra.
            </h2>
          </div>
          <div className="max-w-sm lg:text-right">
            <p className="text-sm leading-7 text-surface-300">Assista à transmissão e acompanhe os vídeos da nossa igreja.</p>
            <Link to="/videos" className="group mt-4 inline-flex items-center gap-3 text-sm font-bold text-white">
              Ver todos os vídeos <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>
        </Reveal>
        <motion.div ref={ref} style={calm ? { opacity } : { scale, opacity }} className="mt-12 origin-top overflow-hidden rounded-3xl shadow-[0_40px_120px_-30px_rgb(236_87_39/0.45)] ring-1 ring-white/10">
          <YouTubePlayer key={url} url={url} title={site.live_url ? 'Transmissão da AD Novo Tempo' : site.videos[0].titulo} />
        </motion.div>
      </div>
    </section>
  );
}
