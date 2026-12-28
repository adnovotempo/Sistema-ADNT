import { createContext, useCallback, useMemo, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';
export interface ToastAction { label: string; onClick: () => void; }
/** `persistent` mantém o aviso na tela até a pessoa fechar; `action` acrescenta um botão. */
export interface ToastOptions { action?: ToastAction; persistent?: boolean; }
export interface ToastMessage { id: number; message: string; tone: ToastTone; action?: ToastAction; }
interface ToastContextValue { showToast: (message: string, tone?: ToastTone, options?: ToastOptions) => void; }
export const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const toneStyles: Record<ToastTone, string> = {
  success: 'border-success-200 bg-success-50 text-success-800',
  error: 'border-error-200 bg-error-50 text-error-800',
  info: 'border-primary-200 bg-primary-50 text-primary-800',
};
const toneIcons: Record<ToastTone, typeof CheckCircle2> = { success: CheckCircle2, error: XCircle, info: Info };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const showToast = useCallback((message: string, tone: ToastTone = 'info', options?: ToastOptions) => {
    const id = Date.now();
    setToasts((current) => [...current, { id, message, tone, action: options?.action }]);
    if (!options?.persistent) window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4000);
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
              {toast.action && <button type="button" onClick={toast.action.onClick} className="-my-1.5 min-h-[36px] shrink-0 rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-primary-700">{toast.action.label}</button>}
              <button type="button" aria-label="Fechar aviso" className="-m-2 rounded-md p-2.5 opacity-70 transition hover:opacity-100" onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}>
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
