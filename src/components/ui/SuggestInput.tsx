import { useId, useState, type KeyboardEvent } from 'react';
import { Input } from '@/components/ui/Input';

interface SuggestInputProps {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  placeholder?: string;
}

/** Campo de texto livre com sugestões no visual do sistema (no lugar do datalist). */
export function SuggestInput({ label, value, options, onChange, placeholder }: SuggestInputProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const term = value.trim().toLocaleLowerCase('pt-BR');
  const exact = options.some((option) => option.toLocaleLowerCase('pt-BR') === term);
  // Com uma opção já escolhida, mostra todas para permitir a troca.
  const visible = !term || exact ? options : options.filter((option) => option.toLocaleLowerCase('pt-BR').includes(term));
  const expanded = open && visible.length > 0;
  const choose = (option: string) => { onChange(option); setOpen(false); setActive(-1); };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!visible.length) return;
      setOpen(true);
      setActive((index) => event.key === 'ArrowDown' ? (index + 1) % visible.length : (index <= 0 ? visible.length : index) - 1);
    } else if (event.key === 'Enter' && expanded && visible[active]) {
      event.preventDefault();
      choose(visible[active]);
    } else if (event.key === 'Escape') setOpen(false);
  };

  return <div className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setActive(-1); } }}>
    <Input id={id} label={label} value={value} placeholder={placeholder} autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls={`${id}-list`} aria-activedescendant={expanded && active >= 0 ? `${id}-${active}` : undefined} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={handleKeyDown} onChange={(event) => { onChange(event.target.value); setOpen(true); setActive(-1); }} />
    {expanded && <div id={`${id}-list`} role="listbox" aria-label={label} className="absolute inset-x-0 top-full z-40 mt-1.5 max-h-72 origin-top animate-scale-in overflow-y-auto overscroll-contain rounded-xl border border-surface-200 bg-white p-1.5 shadow-elevated">
      {visible.map((option, index) => <button key={option} id={`${id}-${index}`} type="button" role="option" tabIndex={-1} aria-selected={option === value} onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setActive(index)} onClick={() => choose(option)} className={`flex min-h-10 w-full items-center rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 ${option === value ? 'bg-primary-50 font-semibold text-primary-800' : index === active ? 'bg-surface-100 text-surface-950' : 'text-surface-700'}`}>{option}</button>)}
    </div>}
  </div>;
}
