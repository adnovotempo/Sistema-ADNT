import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

interface ConsentCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Texto do consentimento específico (LGPD, art. 11, I, para dados sensíveis). */
  children: ReactNode;
  error?: boolean;
  name?: string;
}

export function ConsentCheckbox({ checked, onChange, children, error = false, name = 'consentimento_lgpd' }: ConsentCheckboxProps) {
  return (
    <div className={`rounded-2xl border p-4 transition sm:p-5 ${error ? 'border-error-300 bg-error-50' : checked ? 'border-primary-300 bg-primary-50/60' : 'border-surface-200 bg-surface-50'}`}>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name={name} required checked={checked} onChange={(event) => onChange(event.target.checked)} aria-invalid={error} className="mt-1 h-4 w-4 shrink-0 accent-primary-600" />
        <span className="text-sm leading-6 text-surface-700">{children}</span>
      </label>
      <p className="mt-3 pl-7 text-xs leading-5 text-surface-500">
        <ShieldCheck size={14} className="mr-1.5 inline -translate-y-px text-primary-600" />
        Leia a <Link to="/privacidade" target="_blank" className="font-semibold text-primary-700 underline underline-offset-2">Política de Privacidade</Link>. Você pode revogar este consentimento quando quiser.
      </p>
    </div>
  );
}
