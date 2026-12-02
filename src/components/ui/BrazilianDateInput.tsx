import { useRef } from 'react';
import { CalendarDays } from 'lucide-react';
import { formatBrazilianDateInput, isoDateToBrazilian, parseBrazilianDate, todayIsoDate } from '@/utils/date';

interface BrazilianDateInputProps {
  id?: string;
  name?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  containerClassName?: string;
  autoComplete?: string;
  allowFuture?: boolean;
}

export function BrazilianDateInput({
  id,
  name,
  label = 'Data de nascimento',
  value,
  onChange,
  error,
  required,
  containerClassName = '',
  autoComplete = 'bday',
  allowFuture = false,
}: BrazilianDateInputProps) {
  const inputId = id ?? name ?? 'data_nascimento';
  const pickerRef = useRef<HTMLInputElement>(null);

  const openPicker = () => {
    const picker = pickerRef.current;
    if (!picker) return;
    try {
      picker.showPicker();
    } catch {
      picker.focus();
    }
  };

  const parsed = parseBrazilianDate(value, {allowFuture});

  return (
    <div className={`group/field space-y-1.5 ${containerClassName}`}>
      {label && <label htmlFor={inputId} className="block text-sm font-semibold text-surface-800 transition-colors duration-200 group-focus-within/field:text-primary-700">{label}</label>}
      <div className="relative">
        <input
          id={inputId}
          name={name}
          value={value}
          onChange={(event) => onChange(formatBrazilianDateInput(event.target.value))}
          inputMode="numeric"
          autoComplete={autoComplete}
          maxLength={10}
          placeholder="DD/MM/AAAA"
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : `${inputId}-hint`}
          className={`h-11 w-full rounded-xl border bg-white px-3.5 pr-12 text-sm text-surface-900 outline-none transition duration-200 placeholder:text-surface-400 hover:border-surface-400 focus:ring-4 ${error ? 'border-error-400 focus:border-error-500 focus:ring-error-100' : 'border-surface-300 focus:border-primary-500 focus:ring-primary-100'}`}
        />
        <button
          type="button"
          onClick={openPicker}
          className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-surface-500 transition hover:bg-primary-50 hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200"
          aria-label="Abrir calendário"
        >
          <CalendarDays size={17} />
        </button>
        <input
          ref={pickerRef}
          type="date"
          value={parsed.iso ?? ''}
          max={allowFuture ? undefined : todayIsoDate()}
          onChange={(event) => onChange(isoDateToBrazilian(event.target.value))}
          className="pointer-events-none absolute right-2 top-1/2 h-px w-px -translate-y-1/2 opacity-0"
          tabIndex={-1}
          aria-hidden="true"
        />
      </div>
      {error
        ? <p id={`${inputId}-error`} className="text-xs font-medium text-error-700">{error}</p>
        : <p id={`${inputId}-hint`} className="text-xs text-surface-500">Digite dia, mês e ano ou escolha no calendário.</p>}
    </div>
  );
}
