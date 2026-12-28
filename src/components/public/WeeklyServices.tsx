import { MapPin } from 'lucide-react';
import type { FixedService } from '@/services/siteContent';
import type { Congregacao } from '@/types/congregation';
import { WEEKDAY_LABELS } from '@/types/ensino';
import { formatCongregationLabel } from '@/utils/format';

const WEEKDAY_CODES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const todayCode = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'America/Sao_Paulo' });

interface WeeklyServicesProps {
  services: FixedService[];
  congregacoes: Congregacao[];
  className?: string;
}

/** Cultos que acontecem toda semana: aparecem mesmo sem evento cadastrado. */
export function WeeklyServices({ services, congregacoes, className = '' }: WeeklyServicesProps) {
  if (services.length === 0) return null;
  // Dia de hoje no horário de Brasília (0 = domingo), para marcar "Hoje".
  const today = WEEKDAY_CODES.indexOf(todayCode.format(new Date()));
  const placeOf = (id: string | null) => {
    const found = id ? congregacoes.find((item) => item.id === id) : undefined;
    return found ? formatCongregationLabel(found.nome_curto, found.nome) : null;
  };

  return (
    <ul className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${className}`}>
      {services.map((service, index) => {
        const place = placeOf(service.congregacao_id);
        return (
          <li key={`${service.dia}-${service.hora}-${index}`} className="flex items-center gap-4 rounded-2xl border border-surface-200 bg-white p-5 shadow-soft">
            <p className="shrink-0 font-serif text-4xl font-semibold leading-none tabular-nums text-surface-950">{service.hora}</p>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-primary-700">
                {WEEKDAY_LABELS[service.dia]}
                {service.dia === today && <span className="rounded-full bg-primary-600 px-2 py-0.5 text-[10px] tracking-[0.12em] text-white">Hoje</span>}
              </p>
              <h3 className="mt-1.5 font-display text-lg font-bold leading-snug text-surface-950">{service.titulo}</h3>
              {place && <p className="mt-1 flex items-center gap-1.5 text-sm text-surface-600"><MapPin size={14} className="shrink-0 text-primary-600" />{place}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
