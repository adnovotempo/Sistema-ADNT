import { ArrowUpRight, RefreshCw, WalletCards } from 'lucide-react';
import { LOGO_URL } from '@/lib/appPaths';
import type { MemberCard } from '@/types/membership';

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

/** Cartão de membro resumido na página inicial do Portal. */
export function MemberCardSummary({ card, loading, error, onRetry, onOpen }: { card: MemberCard | null; loading: boolean; error: boolean; onRetry: () => void; onOpen: () => void }) {
  const valid = card?.status === 'emitido' && card.valido_ate >= today();
  return <div className="relative mt-6 overflow-hidden rounded-3xl bg-surface-950 p-6 text-white shadow-elevated sm:p-7">
    <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary-600/25 blur-3xl" />
    <div className="relative flex items-start justify-between gap-4">
      <div><p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-300">Cartão de membro</p><p className="mt-1 text-sm text-surface-400">AD Novo Tempo</p></div>
      <img src={LOGO_URL} alt="" className="h-10 w-auto object-contain brightness-0 invert" />
    </div>
    {loading ? <div className="relative mt-8 h-16 animate-pulse rounded-xl bg-white/10" />
      : error ? <div className="relative mt-8"><p className="text-sm text-surface-300">Não foi possível carregar seu cartão.</p><button type="button" onClick={onRetry} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-white hover:underline"><RefreshCw size={15} />Tentar novamente</button></div>
        : !card ? <div className="relative mt-8 flex items-center gap-3 text-sm text-surface-300"><WalletCards size={20} className="shrink-0" />Seu cartão ainda não foi emitido. A secretaria avisa quando estiver pronto.</div>
          : <>
            <dl className="relative mt-8 grid grid-cols-2 gap-4">
              <div><dt className="text-[13px] text-surface-400">Código</dt><dd className="mt-1 whitespace-nowrap font-display text-lg font-bold tabular-nums sm:text-2xl">ADNT-{String(card.numero).padStart(6, '0')}</dd></div>
              <div><dt className="text-[13px] text-surface-400">Vencimento</dt><dd className="mt-1 whitespace-nowrap font-display text-lg font-bold tabular-nums sm:text-2xl">{card.valido_ate.split('-').reverse().join('/')}</dd></div>
            </dl>
            <div className="relative mt-6 flex flex-wrap items-center justify-between gap-3">
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${valid ? 'bg-success-500/15 text-success-300' : 'bg-warning-500/15 text-warning-300'}`}>{valid ? 'Válido' : 'Renovação necessária'}</span>
              <button type="button" onClick={onOpen} className="inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-surface-950 transition duration-200 hover:bg-primary-50 active:scale-[0.98]">Ver cartão completo<ArrowUpRight size={16} /></button>
            </div>
          </>}
  </div>;
}
