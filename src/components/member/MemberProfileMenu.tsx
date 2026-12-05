import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, UserRoundPen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PessoaAvatar } from '@/components/pessoas/PessoaAvatar';

/** Foto do membro no cabeçalho, com acesso a "Meus dados" e à saída. */
export function MemberProfileMenu({ name, fullName, photo, onLogout }: { name: string; fullName: string; photo: string | null; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  const item = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors';
  return <div ref={ref} className="relative">
    <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`Menu de ${name}`} onClick={() => setOpen((value) => !value)} className="flex items-center gap-1.5 rounded-full p-0.5 pr-1.5 transition hover:bg-surface-100 active:scale-95">
      <PessoaAvatar nome={fullName} fotoUrl={photo} className="h-10 w-10 text-sm" />
      <ChevronDown size={15} className={`hidden text-surface-500 transition-transform duration-200 sm:block ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && <div role="menu" className="absolute right-0 top-12 z-50 w-60 origin-top-right animate-scale-in rounded-2xl border border-surface-200 bg-white p-2 shadow-elevated">
      <div className="border-b border-surface-100 px-3 pb-2.5 pt-1.5"><p className="truncate text-sm font-bold text-surface-950">{name}</p><p className="truncate text-[13px] text-surface-500">{fullName}</p></div>
      <div className="mt-1">
        <Link role="menuitem" to="/membro?aba=dados" onClick={() => setOpen(false)} className={`${item} text-surface-800 hover:bg-surface-100`}><UserRoundPen size={17} />Meus dados</Link>
        <button role="menuitem" type="button" onClick={() => { setOpen(false); onLogout(); }} className={`${item} text-error-700 hover:bg-error-50`}><LogOut size={17} />Sair</button>
      </div>
    </div>}
  </div>;
}
