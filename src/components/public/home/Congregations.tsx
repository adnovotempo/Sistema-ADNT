import { ArrowRight, ArrowUpRight, MapPin, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Reveal } from '@/components/public/Scrolly';
import type { Congregacao } from '@/types/congregation';
import { formatCongregationLabel, formatLocation } from '@/utils/format';

interface CongregationsProps {
  congregacoes: Congregacao[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function Congregations({ congregacoes, loading, error, onRetry }: CongregationsProps) {
  return (
    <section id="congregacoes" className="scroll-mt-[76px] bg-paper py-24 lg:py-32">
      <div className="container-page">
        <Reveal className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow text-primary-700">Perto de você</p>
            <h2 className="mt-7 font-serif text-[clamp(2.6rem,4.6vw,4rem)] font-semibold leading-[1.02] tracking-[-0.012em] text-surface-950">Encontre sua congregação</h2>
          </div>
          <Link to="/congregacoes" className="group inline-flex items-center gap-3 text-sm font-bold text-primary-700">
            Ver endereços <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </Reveal>

        {loading ? (
          <div role="status" aria-label="Carregando congregações" className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="skeleton h-72 rounded-[2rem]" />
            <div className="skeleton h-72 rounded-[2rem]" />
          </div>
        ) : error ? (
          <div className="mt-12 rounded-[2rem] bg-white p-8 ring-1 ring-black/[0.06]">
            <p role="alert" className="text-sm text-surface-600">Não foi possível carregar as congregações agora.</p>
            <button type="button" onClick={onRetry} className="cta cta-dark mt-5 h-11"><RefreshCw size={15} />Tentar novamente</button>
          </div>
        ) : (
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {congregacoes.map((congregacao, index) => (
              <Reveal key={congregacao.id} delay={(index % 2) * 0.12}>
                <Link
                  to="/congregacoes"
                  className="group relative flex h-full min-h-[19rem] flex-col justify-between overflow-hidden rounded-[2rem] bg-white p-8 ring-1 ring-black/[0.06] transition-all duration-500 ease-spring hover:-translate-y-1.5 hover:shadow-elevated hover:ring-primary-300 sm:p-10"
                >
                  <span aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary-500/0 blur-3xl transition-colors duration-700 group-hover:bg-primary-500/15" />
                  <div className="relative flex items-start justify-between gap-4">
                    <p className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.22em] text-surface-500">
                      <MapPin size={15} className="text-primary-600" />
                      {formatLocation(congregacao.cidade, congregacao.estado)}
                    </p>
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-100 text-surface-700 transition-all duration-500 ease-spring group-hover:rotate-45 group-hover:bg-primary-600 group-hover:text-white"><ArrowUpRight size={20} /></span>
                  </div>
                  <div className="relative mt-10">
                    <h3 className="font-serif text-[clamp(2.6rem,5vw,4rem)] font-semibold leading-[0.98] tracking-[-0.012em] text-surface-950">{formatCongregationLabel(congregacao.nome_curto, congregacao.nome)}</h3>
                    {congregacao.nome_curto && <p className="mt-4 max-w-sm text-sm leading-6 text-surface-500">{congregacao.nome}</p>}
                    <p className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-primary-700">Como chegar <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1" /></p>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
