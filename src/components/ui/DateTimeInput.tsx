import { forwardRef, useEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { CalendarDays, Clock3 } from 'lucide-react';
import { CalendarPopover } from '@/components/ui/CalendarPopover';
import { formatBrazilianDateInput, isoDateToBrazilian, parseBrazilianDate } from '@/utils/date';

type DateType = 'date' | 'datetime-local' | 'time';

interface DateTimeInputProps extends InputHTMLAttributes<HTMLInputElement> {
  type: DateType;
  inputId?: string;
  error?: string;
}

const PLACEHOLDER: Record<DateType, string> = { date: 'DD/MM/AAAA', 'datetime-local': 'DD/MM/AAAA HH:MM', time: 'HH:MM' };

function formatTime(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}
function split(type: DateType, value: string) {
  if (type === 'time') return { date: '', time: value.slice(0, 5) };
  return { date: value.slice(0, 10), time: value.slice(11, 16) };
}
function toText(type: DateType, value: string) {
  const { date, time } = split(type, value);
  return type === 'time' ? time : type === 'date' ? isoDateToBrazilian(date) : [isoDateToBrazilian(date), time].filter(Boolean).join(' ');
}
function mask(type: DateType, text: string) {
  if (type === 'time') return formatTime(text);
  if (type === 'date') return formatBrazilianDateInput(text);
  const digits = text.replace(/\D/g, '').slice(0, 12);
  return digits.length > 8 ? `${formatBrazilianDateInput(digits.slice(0, 8))} ${formatTime(digits.slice(8))}` : formatBrazilianDateInput(digits);
}
/** Valor no formato do input nativo; null enquanto o texto estiver incompleto ou inválido. */
function fromText(type: DateType, text: string): string | null {
  if (!text.trim()) return '';
  const [first, second = ''] = text.trim().split(' ');
  const time = type === 'time' ? first : second;
  if (type !== 'date' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  if (type === 'time') return time;
  const { iso } = parseBrazilianDate(first, { allowFuture: true });
  return iso && (type === 'date' ? iso : `${iso}T${time}`);
}

/**
 * Data e hora no visual do sistema: aceita digitação e abre o calendário próprio.
 * Um input oculto mantém o contrato dos campos nativos (valor, name e onChange).
 */
export const DateTimeInput = forwardRef<HTMLInputElement, DateTimeInputProps>(function DateTimeInput(
  { type, inputId, error, value, defaultValue, className = '', disabled, readOnly, min, max, name, required, onChange, onBlur, placeholder, ...props },
  ref,
) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLInputElement>(null);
  const nativeRef = useRef<HTMLInputElement | null>(null);
  const [inner, setInner] = useState(String(defaultValue ?? ''));
  const current = String(value ?? inner);
  const [text, setText] = useState(() => toText(type, current));
  const [open, setOpen] = useState(false);
  const { date, time } = split(type, current);
  const locked = disabled || readOnly;
  const minDate = min ? String(min).slice(0, 10) : undefined;
  const maxDate = max ? String(max).slice(0, 10) : undefined;

  useEffect(() => { setText((shown) => fromText(type, shown) === current ? shown : toText(type, current)); }, [current, type]);

  const commit = (next: string) => {
    if (next === current || !nativeRef.current) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(nativeRef.current, next);
    nativeRef.current.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const allowed = (next: string) => type === 'time' || !next || !((minDate && next.slice(0, 10) < minDate) || (maxDate && next.slice(0, 10) > maxDate));
  const defaultTime = () => `${String(new Date().getHours()).padStart(2, '0')}:00`;
  const Icon = type === 'time' ? Clock3 : CalendarDays;

  return <div ref={wrapperRef} className="relative">
    <input
      ref={textRef} id={inputId} type="text" inputMode="numeric" autoComplete="off" value={text} disabled={disabled} readOnly={readOnly}
      placeholder={placeholder ?? PLACEHOLDER[type]} aria-invalid={Boolean(error)} aria-describedby={error ? `${inputId}-error` : undefined} aria-label={props['aria-label']} aria-required={required}
      onChange={(event) => {
        const shown = mask(type, event.target.value);
        setText(shown);
        const next = fromText(type, shown);
        if (next !== null && allowed(next)) commit(next);
      }}
      onBlur={(event) => { setText(toText(type, current)); onBlur?.(event); }}
      className={`h-11 w-full rounded-xl border bg-white px-3.5 pr-12 text-sm tabular-nums text-surface-900 shadow-[0_1px_2px_rgb(0_0_0/0.03)] outline-none transition duration-200 placeholder:text-surface-400 hover:border-surface-400 focus:ring-4 disabled:bg-surface-100 ${error ? 'border-error-400 focus:border-error-500 focus:ring-error-100' : 'border-surface-300 focus:border-primary-500 focus:ring-primary-100'} ${className}`}
    />
    <button type="button" disabled={locked} aria-haspopup="dialog" aria-expanded={open} aria-label={type === 'time' ? 'Abrir horários' : 'Abrir calendário'} onClick={() => setOpen((shown) => !shown)} className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-surface-500 transition hover:bg-primary-50 hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 focus-visible:ring-offset-0 disabled:opacity-40"><Icon size={17} /></button>
    <input
      {...props} ref={(node) => { nativeRef.current = node; if (typeof ref === 'function') ref(node); else if (ref) ref.current = node; }}
      type={type} name={name} value={current} required={required} disabled={disabled} tabIndex={-1} aria-hidden="true" className="sr-only bottom-0 left-4"
      onFocus={() => textRef.current?.focus()} onChange={(event) => { setInner(event.target.value); onChange?.(event); }}
    />
    <CalendarPopover
      open={open && !locked} anchorRef={wrapperRef} mode={type === 'datetime-local' ? 'datetime' : type} date={date} time={time} min={minDate} max={maxDate}
      onDate={(iso) => commit(!iso || type === 'date' ? iso : `${iso}T${time || defaultTime()}`)}
      onTime={(next) => commit(type === 'time' ? next : `${date || new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}T${next}`)}
      onClose={(returnFocus) => { setOpen(false); if (returnFocus) textRef.current?.focus(); }}
    />
  </div>;
});
