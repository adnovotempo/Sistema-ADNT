import { useId, type ReactNode } from 'react';
import { ActivePill } from '@/components/ui/ActivePill';

interface SegmentedTabsProps<T extends string> {
  label: string;
  value: T;
  items: readonly { id: T; label: string; icon?: ReactNode }[];
  onChange: (id: T) => void;
  disabled?: boolean;
  className?: string;
}

export function SegmentedTabs<T extends string>({ label, value, items, onChange, disabled, className = '' }: SegmentedTabsProps<T>) {
  const pillId = useId();
  return <nav aria-label={label} className={`scrollbar-none flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl bg-surface-200/60 p-1 ${className}`}>
    {items.map((item) => {
      const active = item.id === value;
      return <button key={item.id} type="button" aria-pressed={active} disabled={disabled} onClick={() => onChange(item.id)} className={`relative isolate flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-semibold outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-55 ${active ? 'text-surface-950' : 'text-surface-600 hover:text-surface-950'}`}>
        {active && <ActivePill id={pillId} className="rounded-lg bg-white shadow-card" />}
        {item.icon}{item.label}
      </button>;
    })}
  </nav>;
}
