import { ArrowRight, Clock3, MapPin, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Reveal } from '@/components/public/Scrolly';
import { WeeklyServices } from '@/components/public/WeeklyServices';
import type { FixedService } from '@/services/siteContent';
import type { Congregacao } from '@/types/congregation';
import type { PublicAgendaEvent } from '@/types/agenda';
import { AGENDA_TYPE_LABELS } from '@/types/agenda';
import { formatCongregationLabel } from '@/utils/format';

const zone = { timeZone: 'America/Sao_Paulo' } as const;
const dayNumber = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', ...zone });
const monthShort = new Intl.DateTimeFormat('pt-BR', { month: 'short', ...zone });
const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', ...zone });
const hour = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', ...zone });

interface UpcomingProps {
  events: PublicAgendaEvent[];
  services: FixedService[];
  congregacoes: Congregacao[];
}

/** Os cultos fixos da semana e os próximos encontros publicados na agenda. */
export function Upcoming({ events, services, congregacoes }: UpcomingProps) {
  return (
    <section id="agenda" className="scroll-mt-[76px] bg-paper py-24 lg:py-32">
      <div className="container-page">
        <Reveal className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow text-primary-700">Agenda</p>
            <h2 className="mt-7 font-serif text-[clamp(2.6rem,4.6vw,4rem)] font-semibold leading-[1.02] tracking-[-0.012em] text-surface-950">Próximos encontros</h2>
          </div>
          <Link to="/agenda" className="group inline-flex items-center gap-3 text-sm font-bold text-primary-700">
            Ver a agenda completa <ArrowRight size={17} className="transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </Reveal>
        {services.length > 0 && (
          <Reveal className="mt-12">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-surface-500">Toda semana</p>
            <WeeklyServices services={services} congregacoes={congregacoes} className="mt-5" />
          </Reveal>
        )}
        {events.length > 0 && <ol className="mt-12 border-t border-surface-950/10">
          {events.map((event, index) => {
            const start = new Date(event.data_inicio);
            return (
              <li key={event.id}>
                <Reveal delay={index * 0.08}>
                  <Link to="/agenda" className="group grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2 border-b border-surface-950/10 py-7 transition-colors duration-300 hover:bg-white/70 sm:grid-cols-[7rem_1fr_auto] sm:gap-x-10 sm:px-4">
                    <div className="row-span-2 text-center sm:row-span-1">
                      <p className="font-serif text-6xl font-semibold leading-none tabular-nums text-surface-950 transition-colors duration-300 group-hover:text-primary-600">{dayNumber.format(start)}</p>
                      <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.22em] text-primary-700">{monthShort.format(start).replace('.', '')}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-surface-500">
                        {event.destaque && <Star size={12} className="fill-primary-500 text-primary-500" />}
                        {AGENDA_TYPE_LABELS[event.tipo]} · {formatCongregationLabel(event.congregacao_nome_curto, event.congregacao_nome)}
                      </p>
                      <h3 className="mt-2 font-display text-xl font-bold text-surface-950 sm:text-2xl">{event.titulo}</h3>
                    </div>
                    <div className="col-start-2 space-y-1 text-sm text-surface-600 sm:col-start-3 sm:text-right">
                      <p className="flex items-center gap-2 capitalize sm:justify-end"><Clock3 size={14} className="text-primary-600" />{weekday.format(start)}{event.dia_inteiro ? '' : ` · ${hour.format(start)}`}</p>
                      {event.local && <p className="flex items-center gap-2 sm:justify-end"><MapPin size={14} className="text-primary-600" />{event.local}</p>}
                    </div>
                  </Link>
                </Reveal>
              </li>
            );
          })}
        </ol>}
      </div>
    </section>
  );
}
