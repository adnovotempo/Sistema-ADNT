import type { HTMLAttributes, ReactNode } from 'react';
interface CardProps extends HTMLAttributes<HTMLDivElement> { interactive?: boolean; children: ReactNode; }
export function Card({ interactive = false, className = '', children, ...props }: CardProps) { return <div className={`rounded-2xl border border-surface-200/80 bg-white shadow-card ${interactive ? 'transition-all duration-300 ease-out hover:-translate-y-1 hover:border-primary-200 hover:shadow-elevated' : ''} ${className}`} {...props}>{children}</div>; }
