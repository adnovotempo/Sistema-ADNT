import { Loader2 } from 'lucide-react';
interface LoadingScreenProps { message?: string; fullPage?: boolean; }
export function LoadingScreen({ message = 'Carregando...', fullPage = true }: LoadingScreenProps) {
  return <div role="status" aria-live="polite" className={`flex animate-fade-in flex-col items-center justify-center gap-3 text-sm text-surface-600 ${fullPage ? 'min-h-[50vh]' : 'py-12'}`}>
    <span className="relative flex h-11 w-11 items-center justify-center"><span className="absolute inset-0 animate-ping rounded-full bg-primary-200/60" /><span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-card ring-1 ring-surface-200"><Loader2 size={20} className="animate-spin text-primary-600" /></span></span>
    <span className="font-medium">{message}</span>
  </div>;
}
