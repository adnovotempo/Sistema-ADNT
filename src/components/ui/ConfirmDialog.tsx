import { useEffect, type ReactNode } from 'react';
import { AlertTriangle, Archive } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Conteúdo extra, como um campo de motivo. */
  children?: ReactNode;
  /** "archive" usa as cores neutras do arquivamento em vez das de exclusão. */
  tone?: 'danger' | 'archive';
  /** Ícone próprio (usa as cores neutras de "archive"). */
  icon?: ReactNode;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Excluir',
  loading = false,
  onConfirm,
  onCancel,
  children,
  tone = 'danger',
  icon,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [loading, onCancel, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex animate-fade-in items-center justify-center bg-surface-950/55 px-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !loading) onCancel();
    }}>
      <div role="dialog" aria-modal="true" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-description" className="w-full max-w-md animate-scale-in rounded-2xl border border-surface-200 bg-white p-6 shadow-elevated">
        {icon ? <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-700">{icon}</div> : tone === 'archive' ? <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-100 text-surface-800"><Archive size={23} /></div> : <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-error-50 text-error-600"><AlertTriangle size={23} /></div>}
        <h2 id="confirm-dialog-title" className="mt-5 text-xl font-bold text-surface-950">{title}</h2>
        <p id="confirm-dialog-description" className="mt-2 text-sm leading-6 text-surface-600">{description}</p>
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onCancel} disabled={loading}>Cancelar</Button>
          <Button variant={tone === 'archive' ? 'primary' : 'danger'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}
