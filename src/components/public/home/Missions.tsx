import { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Reveal } from '@/components/public/Scrolly';
import { YouTubePlayer } from '@/components/public/YouTubePlayer';
import { imageUrl, type SiteContent } from '@/services/siteContent';

const ARC = 'M 40 262 C 290 -42, 710 -42, 960 262';

/** O caminho de Mococa a Tete, desenhado conforme a rolagem. */
export function Missions({ site }: { site: SiteContent }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.9', 'end 0.55'] });
  const pathLength = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const distance = useTransform(scrollYProgress, [0.35, 0.6], [0, 1]);
  const arrival = useTransform(scrollYProgress, [0.9, 1], [0, 1]);
  const photo = site.missoes_fotos.find((item) => imageUrl(item.url));
  const video = site.missoes_videos[0];

  return (
    <section id="missoes" className="relative scroll-mt-[76px] overflow-clip bg-surface-950 py-24 text-white lg:py-32">
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 top-10 h-[34rem] w-[34rem] rounded-full bg-primary-600/15 blur-3xl" />
      <div className="container-page relative">
        <Reveal className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <div>
            <p className="eyebrow text-primary-300">Missões · Tete, Moçambique</p>
            <h2 className="mt-7 font-serif text-[clamp(2.8rem,6.2vw,5.5rem)] font-semibold leading-[0.98] tracking-[-0.012em]">
              O amor de Cristo<br />nos move.
            </h2>
          </div>
          <div className="max-w-md lg:justify-self-end">
            <p className="text-base leading-8 text-surface-300">Conheça o trabalho missionário que faz parte da caminhada da AD Novo Tempo.</p>
            <Link to="/missoes" className="cta cta-brand sheen group mt-7">
              Conheça o trabalho <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>
        </Reveal>

        <div ref={ref} className="mt-14 lg:mt-20">
          <div className="relative">
          <svg viewBox="0 0 1000 300" className="w-full" fill="none" aria-hidden="true">
            <path d={ARC} stroke="white" strokeOpacity="0.16" strokeWidth="2" strokeDasharray="2 12" strokeLinecap="round" />
            <motion.path d={ARC} stroke="#ec5727" strokeWidth="3.5" strokeLinecap="round" style={{ pathLength }} />
          </svg>
          <span aria-hidden="true" className="absolute left-[4%] top-[87.33%] h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-4 ring-white/15" />
          <motion.span aria-hidden="true" style={{ opacity: arrival }} className="absolute left-[96%] top-[87.33%] -ml-2 -mt-2 block h-4 w-4 rounded-full bg-primary-500 ring-8 ring-primary-500/25" />
          <motion.p style={{ opacity: distance }} className="absolute left-1/2 top-[42%] -translate-x-1/2 whitespace-nowrap font-serif text-xl font-semibold text-white sm:text-3xl lg:text-4xl">
            mais de 8 mil km
          </motion.p>
          </div>
          <div className="mt-5 flex justify-between gap-4 text-[11px] font-bold uppercase tracking-[0.2em] sm:text-xs">
            <p><span className="block text-white">Mococa</span><span className="mt-1 block text-surface-400">Brasil</span></p>
            <p className="text-right"><span className="block text-primary-300">Tete</span><span className="mt-1 block text-surface-400">Moçambique</span></p>
          </div>
        </div>

        {(photo || video) && (
          <Reveal className="mt-16 grid gap-6 md:grid-cols-2" y={40}>
            {photo && (
              <figure>
                <img className="aspect-video w-full rounded-3xl object-cover ring-1 ring-white/10" src={photo.url} alt={photo.titulo} loading="lazy" />
                <figcaption className="mt-3 text-sm font-semibold text-surface-200">{photo.titulo}</figcaption>
              </figure>
            )}
            {video && <YouTubePlayer key={video.url} url={video.url} title={video.titulo} />}
          </Reveal>
        )}
      </div>
    </section>
  );
}
