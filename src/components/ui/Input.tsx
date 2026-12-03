import {
  createElement,
  forwardRef,
  isValidElement,
  useId,
  type ElementType,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { DateTimeInput } from '@/components/ui/DateTimeInput';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: ReactNode | ElementType;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, icon, id, className = '', containerClassName = '', ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? props.name ?? generatedId;
  const iconNode = icon && (isValidElement(icon) ? icon : createElement(icon as ElementType, { size: 16 }));

  const { type } = props;
  if (type === 'date' || type === 'datetime-local' || type === 'time') {
    return <div className={`group/field space-y-1.5 ${containerClassName}`}>
      {label && <label htmlFor={inputId} className="block text-sm font-semibold text-surface-800 transition-colors duration-200 group-focus-within/field:text-primary-700">{label}</label>}
      <DateTimeInput {...props} ref={ref} type={type as 'date' | 'datetime-local' | 'time'} inputId={inputId} error={error} className={className} />
      {error && <p id={`${inputId}-error`} className="text-xs font-medium text-error-700">{error}</p>}
    </div>;
  }

  return <div className={`group/field space-y-1.5 ${containerClassName}`}>
    {label && <label htmlFor={inputId} className="block text-sm font-semibold text-surface-800 transition-colors duration-200 group-focus-within/field:text-primary-700">{label}</label>}
    <div className="relative">
      {iconNode && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-surface-400 transition duration-200 group-focus-within/field:scale-110 group-focus-within/field:text-primary-600">{iconNode}</span>}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={`h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-surface-900 shadow-[0_1px_2px_rgb(0_0_0/0.03)] outline-none transition duration-200 placeholder:text-surface-400 hover:border-surface-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-100 disabled:bg-surface-100 ${icon ? 'pl-10' : ''} ${error ? 'border-error-400 focus:border-error-500 focus:ring-error-100' : 'border-surface-300'} ${className}`}
        {...props}
      />
    </div>
    {error && <p id={`${inputId}-error`} className="text-xs font-medium text-error-700">{error}</p>}
  </div>;
});
