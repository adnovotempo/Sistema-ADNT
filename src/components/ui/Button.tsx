import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}
const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-gradient-to-b from-primary-500 to-primary-600 text-white shadow-soft ring-1 ring-inset ring-primary-700/20 hover:from-primary-600 hover:to-primary-700 hover:shadow-glow enabled:hover:-translate-y-px active:from-primary-700 active:to-primary-800',
  secondary: 'bg-surface-900 text-white shadow-soft hover:bg-surface-800 enabled:hover:-translate-y-px active:bg-surface-950',
  outline: 'border border-surface-300 bg-white text-surface-800 shadow-soft hover:border-primary-300 hover:bg-primary-50 hover:text-primary-800',
  ghost: 'text-surface-700 hover:bg-surface-100 hover:text-surface-950',
  danger: 'bg-error-600 text-white shadow-soft hover:bg-error-700 enabled:hover:-translate-y-px active:bg-error-800',
};
const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-9 rounded-lg px-3 text-xs', md: 'h-10 rounded-xl px-4 text-sm', lg: 'h-12 rounded-xl px-5 text-sm',
};
export function Button({ variant = 'primary', size = 'md', loading = false, fullWidth = false, disabled, children, className = '', ...props }: ButtonProps) {
  return <button type="button" disabled={disabled || loading} aria-busy={loading || undefined} className={`inline-flex select-none items-center justify-center gap-2 font-semibold transition-all duration-200 ease-out focus-visible:outline-none enabled:active:translate-y-0 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`} {...props}>{loading && <Loader2 size={16} className="animate-spin" />}{children}</button>;
}
