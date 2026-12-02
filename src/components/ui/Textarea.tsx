import { forwardRef, type TextareaHTMLAttributes } from 'react';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, id, name, className = '', ...props },
  ref,
) {
  const textareaId = id ?? name;
  return (
    <div className="group/field space-y-1.5">
      {label && <label htmlFor={textareaId} className="block text-sm font-semibold text-surface-800 transition-colors duration-200 group-focus-within/field:text-primary-700">{label}</label>}
      <textarea
        ref={ref}
        id={textareaId}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${textareaId}-error` : undefined}
        className={`min-h-28 w-full resize-y rounded-xl border bg-white px-3.5 py-3 text-sm text-surface-900 outline-none transition duration-200 placeholder:text-surface-400 hover:border-surface-400 focus:border-primary-500 focus:ring-4 focus:ring-primary-100 disabled:bg-surface-100 ${error ? 'border-error-400' : 'border-surface-300'} ${className}`}
        {...props}
      />
      {error && <p id={`${textareaId}-error`} className="text-xs font-medium text-error-700">{error}</p>}
    </div>
  );
});
