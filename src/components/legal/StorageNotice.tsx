import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Cookie, X } from 'lucide-react';
import { isStandaloneDisplay } from '@/lib/appPaths';

const KEY = 'adnt.aviso-armazenamento.v1';

/** Aviso informativo: o site usa apenas armazenamento essencial (sem rastreamento). */
export function StorageNotice() {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try { setVisible(!localStorage.getItem(KEY) && !isStandaloneDisplay()); } catch { setVisible(false); }
  }, []);

  if (!visible || pathname.startsWith('/dashboard')) return null;
  const close = () => { try { localStorage.setItem(KEY, new Date().toISOString()); } catch { /* navegador sem armazenamento */ } setVisible(false); };

  return (
    <div role="region" aria-label="Aviso de privacidade" className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl animate-slide-up sm:bottom-5 md:inset-x-auto md:left-5" style={{ marginBottom: pathname.startsWith('/membro') ? 'calc(80px + env(safe-area-inset-bottom))' : undefined }}>
      <div className="flex items-start gap-3 rounded-2xl border border-surface-200 bg-white/95 p-4 shadow-elevated backdrop-blur-xl">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><Cookie size={18} /></span>
        <p className="flex-1 text-xs leading-5 text-surface-600">
          Usamos apenas armazenamento <strong className="text-surface-900">essencial</strong> para login e funcionamento do site — sem cookies de publicidade ou rastreamento.{' '}
          <Link to="/privacidade" onClick={close} className="-my-2.5 inline-block py-2.5 font-semibold text-primary-700 underline underline-offset-2">Saiba mais</Link>
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={close} className="min-h-[40px] rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-bold text-white shadow-soft transition hover:bg-primary-700 active:scale-95">Entendi</button>
          <button type="button" onClick={close} aria-label="Fechar aviso" className="flex h-10 w-10 items-center justify-center rounded-lg text-surface-400 transition hover:bg-surface-100 hover:text-surface-700"><X size={16} /></button>
        </div>
      </div>
    </div>
  );
}
