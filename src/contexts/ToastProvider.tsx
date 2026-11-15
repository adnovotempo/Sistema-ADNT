import { createContext, useCallback, useMemo, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';
export interface ToastMessage { id: number; message: string; tone: ToastTone; }
interface ToastContextValue { showToast: (message: string, tone?: ToastTone) => void; }
export const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const toneStyles: Record<ToastTone, string> = {
  success: 'border-success-200 bg-success-50 text-success-800',
  error: 'border-error-200 bg-error-50 text-error-800',
  info: 'border-primary-200 bg-primary-50 text-primary-800',
};
const toneIcons: Record<ToastTone, typeof CheckCircle2> = { success: CheckCircle2, error: XCircle, info: Info };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const showToast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = Date.now();
    setToasts((current) => [...current, { id, message, tone }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4000);
  }, []);
  const value = useMemo(() => ({ showToast }), [showToast]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed right-4 top-20 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3" aria-live="polite">
        {toasts.map((toast) => {
          const Icon = toneIcons[toast.tone];
          return (
            <div key={toast.id} className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-elevated animate-fade-in ${toneStyles[toast.tone]}`}>
              <Icon size={18} className="mt-0.5 shrink-0" />
              <p className="flex-1">{toast.message}</p>
              <button type="button" aria-label="Fechar aviso" className="rounded-md p-0.5 opacity-70 transition hover:opacity-100" onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}>
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
