import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { todayIsoDate } from '@/utils/date';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const HOURS = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, '0'));
const YEARS_PER_PAGE = 12;

const toIso = (date: Date) => date.toISOString().slice(0, 10);
const fromIso = (iso: string) => new Date(`${iso}T00:00:00Z`);

interface CalendarPopoverProps {
  open: boolean;
  anchorRef: RefObject<HTMLElement>;
  mode: 'date' | 'datetime' | 'time';
  /** AAAA-MM-DD ou vazio. */
  date: string;
  /** HH:MM ou vazio. */
  time?: string;
  min?: string;
  max?: string;
  onDate?: (iso: string) => void;
  onTime?: (time: string) => void;
  onClose: (returnFocus: boolean) => void;
}

export function CalendarPopover({ open, anchorRef, mode, date, time = '', min, max, onDate, onTime, onClose }: CalendarPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [position, setPosition] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const [cursor, setCursor] = useState(() => date || todayIsoDate());
  const [view, setView] = useState<'days' | 'months' | 'years'>('days');
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const width = mode === 'date' ? 296 : mode === 'time' ? 168 : 424;

  const place = useCallback(() => {
    const rect = anchorRef.current?.getBoundingClientRect();
    if (!rect) return;
    const height = mode === 'time' ? 250 : 360;
    const above = window.innerHeight - rect.bottom < height && rect.top > window.innerHeight - rect.bottom;
    setPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.min(width, window.innerWidth - 16) - 8)),
      ...(above ? { bottom: Math.max(8, Math.min(window.innerHeight - rect.top + 6, window.innerHeight - height - 8)) } : { top: Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - height - 8)) }),
    });
  }, [anchorRef, mode, width]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const initial = date || (max && max < todayIsoDate() ? max : todayIsoDate());
    setCursor(initial); setView('days');
    // Só ao abrir: depois disso quem conduz é a navegação do calendário.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !position) return;
    const root = popoverRef.current;
    root?.querySelectorAll<HTMLElement>('[data-time-column]').forEach((column) => {
      const selected = column.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (selected) column.scrollTop = selected.offsetTop - column.clientHeight / 2 + selected.clientHeight / 2;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, Boolean(position)]);

  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!popoverRef.current?.contains(target) && !anchorRef.current?.contains(target)) closeRef.current(false);
    };
    const handleKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      closeRef.current(true);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey, true);
    return () => { document.removeEventListener('mousedown', handlePointer); document.removeEventListener('keydown', handleKey, true); };
  }, [anchorRef, open]);

  const current = fromIso(cursor);
  const year = current.getUTCFullYear();
  const month = current.getUTCMonth();
  const blocked = (iso: string) => Boolean((min && iso < min) || (max && iso > max));
  const focusCursor = () => requestAnimationFrame(() => popoverRef.current?.querySelector<HTMLElement>('[data-cursor="true"]')?.focus());

  const moveMonths = (amount: number) => {
    const lastDay = new Date(Date.UTC(year, month + amount + 1, 0)).getUTCDate();
    setCursor(toIso(new Date(Date.UTC(year, month + amount, Math.min(current.getUTCDate(), lastDay)))));
  };
  const step = (direction: 1 | -1) => moveMonths(direction * (view === 'days' ? 1 : view === 'months' ? 12 : 12 * YEARS_PER_PAGE));

  const handleGridKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const days = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (days) {
      event.preventDefault();
      setCursor(toIso(new Date(current.getTime() + days * 86400000)));
      focusCursor();
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      moveMonths(event.key === 'PageUp' ? -1 : 1);
      focusCursor();
    }
  };

  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const days = Array.from({ length: 42 }, (_, index) => toIso(new Date(Date.UTC(year, month, index - firstWeekday + 1))));
  const firstYear = year - ((year % YEARS_PER_PAGE) + YEARS_PER_PAGE) % YEARS_PER_PAGE;
  const today = todayIsoDate();
  const [hour = '', minute = ''] = time.split(':');
  const minutes = minute && !MINUTES.includes(minute) ? [...MINUTES, minute].sort() : MINUTES;
  const above = position?.bottom !== undefined;
  const hidden = { opacity: 0, scale: reduce ? 1 : 0.96, y: reduce ? 0 : above ? 8 : -8 };
  const optionClass = (selected: boolean) => `rounded-lg text-sm transition-colors duration-150 disabled:cursor-not-allowed disabled:text-surface-300 disabled:hover:bg-transparent ${selected ? 'bg-primary-600 font-semibold text-white' : 'text-surface-700 hover:bg-primary-50 hover:text-primary-800'}`;

  return createPortal(<AnimatePresence>{open && position && <motion.div
    key="calendar" ref={popoverRef} role="dialog" aria-label={mode === 'time' ? 'Escolher horário' : 'Escolher data'}
    initial={hidden} animate={{ opacity: 1, scale: 1, y: 0 }}
    exit={{ ...hidden, pointerEvents: 'none', transition: { duration: 0.14, ease: 'easeIn' } }}
    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    className="fixed z-[120] flex overflow-hidden rounded-2xl border border-surface-200 bg-white shadow-elevated"
    style={{ ...position, width, maxWidth: 'calc(100vw - 16px)', transformOrigin: above ? 'bottom left' : 'top left' }}
  >
    {mode !== 'time' && <div className="min-w-0 flex-1 p-3">
      <div className="mb-2 flex items-center justify-between gap-1">
        <button type="button" aria-label="Anterior" onClick={() => step(-1)} className="flex h-9 w-9 items-center justify-center rounded-lg text-surface-600 transition hover:bg-surface-100"><ChevronLeft size={18} /></button>
        <button type="button" aria-live="polite" onClick={() => setView(view === 'years' ? 'days' : 'years')} className="h-9 rounded-lg px-3 text-sm font-bold text-surface-900 transition hover:bg-surface-100">
          {view === 'years' ? `${firstYear} – ${firstYear + YEARS_PER_PAGE - 1}` : view === 'months' ? year : `${MONTHS[month]} ${year}`}
        </button>
        <button type="button" aria-label="Próximo" onClick={() => step(1)} className="flex h-9 w-9 items-center justify-center rounded-lg text-surface-600 transition hover:bg-surface-100"><ChevronRight size={18} /></button>
      </div>
      {view === 'days' && <>
        <div aria-hidden="true" className="grid grid-cols-7 text-center text-[11px] font-semibold text-surface-500">{WEEKDAYS.map((day, index) => <span key={index} className="py-1.5">{day}</span>)}</div>
        <div className="grid grid-cols-7 gap-0.5" onKeyDown={handleGridKey}>{days.map((iso) => {
          const selected = iso === date;
          const outside = Number(iso.slice(5, 7)) !== month + 1;
          return <button key={iso} type="button" data-cursor={iso === cursor} tabIndex={iso === cursor ? 0 : -1} disabled={blocked(iso)} aria-pressed={selected} aria-label={`${Number(iso.slice(8))} de ${MONTHS[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`} onClick={() => { setCursor(iso); onDate?.(iso); if (mode === 'date') onClose(true); }} className={`h-9 ${optionClass(selected)} ${outside && !selected ? 'opacity-40' : ''} ${iso === today && !selected ? 'font-bold text-primary-700 ring-1 ring-inset ring-primary-300' : ''}`}>{Number(iso.slice(8))}</button>;
        })}</div>
        <div className="mt-2 flex justify-between border-t border-surface-100 pt-2 text-sm font-semibold">
          <button type="button" onClick={() => { onDate?.(''); onClose(true); }} className="rounded-lg px-3 py-1.5 text-surface-600 transition hover:bg-surface-100">Limpar</button>
          {mode === 'date'
            ? <button type="button" disabled={blocked(today)} onClick={() => { onDate?.(today); onClose(true); }} className="rounded-lg px-3 py-1.5 text-primary-700 transition hover:bg-primary-50 disabled:opacity-40">Hoje</button>
            : <button type="button" onClick={() => onClose(true)} className="rounded-lg px-3 py-1.5 text-primary-700 transition hover:bg-primary-50">Pronto</button>}
        </div>
      </>}
      {view === 'months' && <div className="grid grid-cols-3 gap-1.5">{MONTHS.map((name, index) => <button key={name} type="button" onClick={() => { moveMonths(index - month); setView('days'); }} className={`h-12 ${optionClass(index === month)}`}>{name.slice(0, 3)}</button>)}</div>}
      {view === 'years' && <div className="grid grid-cols-3 gap-1.5">{Array.from({ length: YEARS_PER_PAGE }, (_, index) => firstYear + index).map((value) => <button key={value} type="button" onClick={() => { moveMonths((value - year) * 12); setView('months'); }} className={`h-12 ${optionClass(value === year)}`}>{value}</button>)}</div>}
    </div>}
    {mode !== 'date' && <div className={`flex shrink-0 gap-1 p-2 ${mode === 'datetime' ? 'w-32 border-l border-surface-100' : 'w-full'}`} style={{ height: mode === 'time' ? 240 : 348 }}>
      {([['Hora', HOURS, hour, (value: string) => onTime?.(`${value}:${minute || '00'}`)], ['Minuto', minutes, minute, (value: string) => onTime?.(`${hour || '00'}:${value}`)]] as const).map(([label, options, selected, choose]) => <div key={label} data-time-column role="group" aria-label={label} className="scrollbar-none relative flex min-w-0 flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain">
        {options.map((option) => <button key={option} type="button" aria-pressed={option === selected} aria-label={`${label} ${option}`} onClick={() => choose(option)} className={`h-9 shrink-0 tabular-nums ${optionClass(option === selected)}`}>{option}</button>)}
      </div>)}
    </div>}
  </motion.div>}</AnimatePresence>, document.body);
}
