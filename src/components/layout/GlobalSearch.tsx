import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive, Building2, CalendarDays, ClipboardList, CreditCard, FileMusic, FileText, GraduationCap,
  Group, LoaderCircle, Megaphone, Music2, Search, Users, Wallet, X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCongregation } from '@/hooks/useCongregation';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { searchDashboard } from '@/services/globalSearch';
import type { DashboardSearchCategory, DashboardSearchResult } from '@/types/search';

const CATEGORY_ICONS: Record<DashboardSearchCategory, typeof Search> = {
  Navegação: Search, Pessoas: Users, Famílias: Users, Departamentos: Building2,
  Grupos: Group, Louvor: Music2, Coral: FileMusic, 'Pré-cadastros': ClipboardList, Cartões: CreditCard,
  EBD: GraduationCap, Patrimônio: Archive, Agenda: CalendarDays,
  Comunicação: Megaphone, Documentos: FileText, Financeiro: Wallet,
};

export function GlobalSearch() {
  const navigate = useNavigate();
  const { permissaoCodes } = useCurrentUser();
  const { congregacaoAtualId } = useCongregation();
  const rootRef = useRef<HTMLDivElement>(null);
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<DashboardSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (window.matchMedia('(max-width: 639px)').matches) setMobileOpen(true);
        else desktopInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  useEffect(() => {
    if (mobileOpen) window.setTimeout(() => mobileInputRef.current?.focus(), 30);
  }, [mobileOpen]);

  useEffect(() => {
    let current = true;
    const term = query.trim();
    if (term.length < 2) {
      setResults([]);
      setLoading(false);
      return () => { current = false; };
    }
    setLoading(true);
    const timer = window.setTimeout(() => {
      void searchDashboard(term, permissaoCodes, congregacaoAtualId)
        .then((items) => { if (current) { setResults(items); setActiveIndex(0); } })
        .finally(() => { if (current) setLoading(false); });
    }, 250);
    return () => { current = false; window.clearTimeout(timer); };
  }, [congregacaoAtualId, permissaoCodes, query]);

  const grouped = useMemo(() => results.reduce<Array<[DashboardSearchCategory, DashboardSearchResult[]]>>((groups, result) => {
    const existing = groups.find(([category]) => category === result.category);
    if (existing) existing[1].push(result);
    else groups.push([result.category, [result]]);
    return groups;
  }, []), [results]);

  const choose = (result: DashboardSearchResult) => {
    setOpen(false); setMobileOpen(false); setQuery(''); setResults([]);
    navigate(result.path);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') { setOpen(false); setMobileOpen(false); return; }
    if (!results.length) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex((index) => (index + 1) % results.length); }
    if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex((index) => (index - 1 + results.length) % results.length); }
    if (event.key === 'Enter') { event.preventDefault(); choose(results[activeIndex] ?? results[0]); }
  };

  const panel = <SearchPanel query={query} loading={loading} grouped={grouped} results={results} activeIndex={activeIndex} onChoose={choose} />;

  return <div ref={rootRef} className="relative">
    <button type="button" className="flex h-10 w-10 items-center justify-center rounded-xl border border-surface-200 bg-white text-surface-600 shadow-sm transition hover:border-primary-300 hover:text-primary-700 sm:hidden" onClick={() => setMobileOpen(true)} aria-label="Abrir pesquisa geral"><Search size={18} /></button>
    <div className="relative hidden sm:block">
      <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-surface-400" />
      <input ref={desktopInputRef} value={query} onChange={(event) => { setQuery(event.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={handleKeyDown} className="h-10 w-[250px] rounded-xl border border-surface-200 bg-surface-50 pl-10 pr-14 text-sm text-surface-900 outline-none transition placeholder:text-surface-400 hover:border-surface-300 focus:w-[320px] focus:border-primary-400 focus:bg-white focus:ring-2 focus:ring-primary-100 xl:w-[310px] xl:focus:w-[390px]" placeholder="Pesquisar no sistema..." aria-label="Pesquisa geral do painel" />
      <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-surface-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-surface-400">Ctrl K</kbd>
      {open && query.trim().length >= 2 && <div className="absolute left-0 top-12 z-50 max-h-[70vh] w-[390px] overflow-y-auto rounded-2xl border border-surface-200 bg-white p-2 shadow-elevated">{panel}</div>}
    </div>
    {mobileOpen && <div className="fixed inset-0 z-[80] bg-surface-950/50 p-3 backdrop-blur-sm sm:hidden" onMouseDown={(event) => { if (event.target === event.currentTarget) setMobileOpen(false); }}><div className="animate-fade-in-up rounded-2xl bg-white p-3 shadow-elevated"><div className="flex items-center gap-2"><div className="relative min-w-0 flex-1"><Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-surface-400" /><input ref={mobileInputRef} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={handleKeyDown} className="h-11 w-full rounded-xl border border-surface-300 bg-surface-50 pl-10 pr-3 text-sm outline-none focus:border-primary-500 focus:bg-white focus:ring-2 focus:ring-primary-100" placeholder="O que você procura?" /></div><button type="button" onClick={() => setMobileOpen(false)} className="rounded-xl p-3 text-surface-500 hover:bg-surface-100" aria-label="Fechar pesquisa"><X size={19} /></button></div><div className="mt-2 max-h-[70vh] overflow-y-auto">{query.trim().length < 2 ? <p className="px-3 py-8 text-center text-sm text-surface-500">Digite pelo menos 2 caracteres.</p> : panel}</div></div></div>}
  </div>;
}

function SearchPanel({ query, loading, grouped, results, activeIndex, onChoose }: { query: string; loading: boolean; grouped: Array<[DashboardSearchCategory, DashboardSearchResult[]]>; results: DashboardSearchResult[]; activeIndex: number; onChoose: (result: DashboardSearchResult) => void }) {
  if (loading) return <div className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-surface-500"><LoaderCircle size={18} className="animate-spin text-primary-600" />Pesquisando...</div>;
  if (!results.length) return <div className="px-4 py-10 text-center"><p className="font-semibold text-surface-800">Nenhum resultado</p><p className="mt-1 text-xs text-surface-500">Não encontramos “{query.trim()}” nos módulos permitidos.</p></div>;
  let offset = 0;
  return <>{grouped.map(([category, items]) => { const start = offset; offset += items.length; const Icon = CATEGORY_ICONS[category]; return <div key={category} className="mb-2 last:mb-0"><p className="px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-surface-400">{category}</p>{items.map((result, index) => { const selected = start + index === activeIndex; return <button type="button" key={result.id} onMouseDown={(event) => event.preventDefault()} onClick={() => onChoose(result)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${selected ? 'bg-primary-50 text-primary-900' : 'hover:bg-surface-50'}`}><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${selected ? 'bg-primary-100 text-primary-700' : 'bg-surface-100 text-surface-600'}`}><Icon size={17} /></span><span className="min-w-0"><span className="block truncate text-sm font-bold">{result.title}</span><span className="block truncate text-xs text-surface-500">{result.description}</span></span></button>; })}</div>; })}</>;
}
