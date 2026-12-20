import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Reveal } from '@/components/public/Scrolly';
import { LOGO_URL } from '@/lib/appPaths';

/** Convite final da página. */
export function Invite() {
  return (
    <section id="visite" className="relative scroll-mt-[76px] overflow-clip bg-gradient-to-br from-primary-600 via-primary-700 to-primary-800 py-24 text-white lg:py-36">
      <img src={LOGO_URL} alt="" aria-hidden="true" className="pointer-events-none absolute -right-10 top-1/2 h-[135%] w-auto -translate-y-1/2 opacity-[0.11] brightness-0 invert lg:right-[6%]" />
      <div className="container-page relative">
        <Reveal>
          <p className="eyebrow text-white">Venha nos visitar</p>
          <h2 className="mt-7 max-w-4xl font-serif text-[clamp(3rem,7.4vw,6.5rem)] font-semibold leading-[0.96] tracking-[-0.012em]">
            Será uma alegria receber você.
          </h2>
        </Reveal>
        <Reveal delay={0.15} className="mt-11 flex flex-wrap gap-4">
          <Link to="/congregacoes" className="cta cta-light group h-[52px] px-7">
            Encontre uma congregação <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
          <Link to="/contato" className="cta cta-outline-light h-[52px] px-7">Fale conosco</Link>
        </Reveal>
      </div>
    </section>
  );
}
