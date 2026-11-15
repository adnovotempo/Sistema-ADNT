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
  primary: 'bg-primary-600 text-white shadow-soft hover:bg-primary-700 active:bg-primary-800',
  secondary: 'bg-surface-900 text-white shadow-soft hover:bg-surface-800 active:bg-surface-950',
  outline: 'border border-surface-300 bg-white text-surface-800 hover:border-primary-400 hover:bg-primary-50 hover:text-primary-800',
  ghost: 'text-surface-700 hover:bg-surface-100 hover:text-surface-950',
  danger: 'bg-error-600 text-white hover:bg-error-700 active:bg-error-800',
};
const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-9 rounded-lg px-3 text-xs', md: 'h-10 rounded-lg px-4 text-sm', lg: 'h-12 rounded-xl px-5 text-sm',
};
export function Button({ variant = 'primary', size = 'md', loading = false, fullWidth = false, disabled, children, className = '', ...props }: ButtonProps) {
  return <button type="button" disabled={disabled || loading} className={`inline-flex items-center justify-center gap-2 font-semibold transition focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`} {...props}>{loading && <Loader2 size={16} className="animate-spin" />}{children}</button>;
}
