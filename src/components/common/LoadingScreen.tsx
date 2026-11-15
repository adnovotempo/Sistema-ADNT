import { Loader2 } from 'lucide-react';
interface LoadingScreenProps { message?: string; fullPage?: boolean; }
export function LoadingScreen({ message = 'Carregando...', fullPage = true }: LoadingScreenProps) { return <div className={`flex items-center justify-center gap-3 text-sm text-surface-600 ${fullPage ? 'min-h-[50vh]' : 'py-12'}`}><Loader2 size={20} className="animate-spin text-primary-600" /><span>{message}</span></div>; }
