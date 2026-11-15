import type { ReactNode } from 'react';
interface BadgeProps { tone?: 'primary' | 'secondary' | 'neutral' | 'success' | 'warning' | 'error'; children: ReactNode; }
const tones: Record<NonNullable<BadgeProps['tone']>, string> = { primary: 'bg-primary-50 text-primary-700', secondary: 'bg-secondary-50 text-secondary-700', neutral: 'bg-surface-100 text-surface-700', success: 'bg-success-50 text-success-700', warning: 'bg-warning-50 text-warning-700', error: 'bg-error-50 text-error-700' };
export function Badge({ tone = 'neutral', children }: BadgeProps) { return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${tones[tone]}`}>{children}</span>; }
