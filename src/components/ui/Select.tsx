import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Children,
  forwardRef,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  children: ReactNode;
  containerClassName?: string;
  uiSize?: 'sm' | 'md';
  /** Versão para fundos escuros. */
  tone?: 'light' | 'dark';
}

interface SelectOption {
  value: string;
  label: string;
  disabled: boolean;
}

interface MenuPosition {
  left: number;
  top?: number;
  bottom?: number;
  width: number;
  maxHeight: number;
}

function nodeText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  return Children.toArray(node).map(nodeText).join('');
}

function readOptions(children: ReactNode): SelectOption[] {
  const options: SelectOption[] = [];

  Children.forEach(children, (child) => {
    if (!isValidElement<{ value?: string | number; disabled?: boolean; children?: ReactNode }>(child)) return;

    if (child.type === 'option') {
      const label = nodeText(child.props.children).trim();
      options.push({
        value: String(child.props.value ?? label),
        label,
        disabled: Boolean(child.props.disabled),
      });
      return;
    }

    if (child.props.children) options.push(...readOptions(child.props.children));
  });

  return options;
}

function assignRef<T>(ref: ForwardedRef<T>, value: T | null) {
  if (typeof ref === 'function') ref(value);
  else if (ref) ref.current = value;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    label,
    error,
    id,
    name,
    className = '',
    containerClassName = '',
    uiSize = 'md',
    tone = 'light',
    children,
    value,
    defaultValue,
    onChange,
    disabled,
    ...props
  },
  forwardedRef,
) {
  const generatedId = useId();
  const reduceMotion = useReducedMotion();
  const selectId = id ?? name ?? `select-${generatedId.replace(/:/g, '')}`;
  const triggerId = `${selectId}-trigger`;
  const menuId = `${selectId}-menu`;
  const nativeSelectRef = useRef<HTMLSelectElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const options = useMemo(() => readOptions(children), [children]);
  const [uncontrolledValue, setUncontrolledValue] = useState(() =>
    String(defaultValue ?? options.find((option) => !option.disabled)?.value ?? ''),
  );
  const currentValue = String(value ?? uncontrolledValue);
  const selectedOption = options.find((option) => option.value === currentValue);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);

  const filteredOptions = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    if (!term) return options;
    return options.filter((option) => option.label.toLocaleLowerCase('pt-BR').includes(term));
  }, [options, search]);

  const selectableIndexes = useMemo(
    () => filteredOptions.map((option, index) => (!option.disabled ? index : -1)).filter((index) => index >= 0),
    [filteredOptions],
  );

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const roomBelow = window.innerHeight - rect.bottom - 12;
    const roomAbove = rect.top - 12;
    const preferredHeight = options.length >= 7 ? 326 : Math.min(294, options.length * 44 + 16);
    const openAbove = roomBelow < Math.min(preferredHeight, 220) && roomAbove > roomBelow;
    const availableHeight = Math.max(120, Math.min(preferredHeight, openAbove ? roomAbove - 6 : roomBelow - 6));

    setMenuPosition({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8)),
      width: Math.min(rect.width, window.innerWidth - 16),
      maxHeight: availableHeight,
      ...(openAbove
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
  }, [options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();

    const handlePositionChange = () => updateMenuPosition();
    window.addEventListener('resize', handlePositionChange);
    window.addEventListener('scroll', handlePositionChange, true);
    return () => {
      window.removeEventListener('resize', handlePositionChange);
      window.removeEventListener('scroll', handlePositionChange, true);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;

    const selectedIndex = filteredOptions.findIndex((option) => option.value === currentValue && !option.disabled);
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : (selectableIndexes[0] ?? -1));

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
        setSearch('');
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [currentValue, filteredOptions, open, selectableIndexes]);

  useEffect(() => {
    if (open && options.length >= 7) searchRef.current?.focus();
  }, [open, options.length]);

  const closeMenu = (returnFocus = true) => {
    setOpen(false);
    setSearch('');
    if (returnFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const chooseOption = (option: SelectOption) => {
    if (option.disabled || disabled) return;
    const nativeSelect = nativeSelectRef.current;
    if (!nativeSelect) return;

    const valueSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
    valueSetter?.call(nativeSelect, option.value);
    nativeSelect.dispatchEvent(new Event('change', { bubbles: true }));
    if (value === undefined) setUncontrolledValue(option.value);
    closeMenu();
  };

  const moveActive = (direction: 1 | -1) => {
    if (selectableIndexes.length === 0) return;
    const currentSelectableIndex = selectableIndexes.indexOf(activeIndex);
    const nextSelectableIndex = currentSelectableIndex < 0
      ? direction === 1 ? 0 : selectableIndexes.length - 1
      : (currentSelectableIndex + direction + selectableIndexes.length) % selectableIndexes.length;
    setActiveIndex(selectableIndexes[nextSelectableIndex]);
  };

  const handleKeyboard = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) setOpen(true);
      else moveActive(event.key === 'ArrowDown' ? 1 : -1);
      return;
    }

    if (event.key === 'Home' && open) {
      event.preventDefault();
      setActiveIndex(selectableIndexes[0] ?? -1);
      return;
    }

    if (event.key === 'End' && open) {
      event.preventDefault();
      setActiveIndex(selectableIndexes[selectableIndexes.length - 1] ?? -1);
      return;
    }

    if (event.key === 'Enter' && open && activeIndex >= 0) {
      event.preventDefault();
      chooseOption(filteredOptions[activeIndex]);
    }
  };

  const openAbove = menuPosition?.bottom !== undefined;
  const hidden = { opacity: 0, scale: reduceMotion ? 1 : 0.96, y: reduceMotion ? 0 : openAbove ? 8 : -8 };
  const menu = typeof document !== 'undefined'
    ? createPortal(
        <AnimatePresence>{open && menuPosition && <motion.div
          key="menu"
          initial={hidden}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ ...hidden, pointerEvents: 'none', transition: { duration: 0.14, ease: 'easeIn' } }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          ref={menuRef}
          id={menuId}
          role="listbox"
          aria-labelledby={triggerId}
          className="fixed z-[120] overflow-hidden rounded-xl border border-surface-200 bg-white p-1.5 shadow-[0_18px_45px_rgba(15,23,42,0.18)]"
          style={{ ...menuPosition, transformOrigin: openAbove ? 'bottom' : 'top' }}
          onKeyDown={handleKeyboard}
        >
          {options.length >= 7 && (
            <div className="relative mb-1.5 border-b border-surface-100 pb-1.5">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-[calc(50%+3px)] text-surface-400" />
              <input
                ref={searchRef}
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={handleKeyboard}
                placeholder="Pesquisar opções..."
                aria-label="Pesquisar opções"
                className="h-10 w-full rounded-lg border border-transparent bg-surface-50 pl-9 pr-9 text-sm text-surface-900 outline-none transition placeholder:text-surface-400 focus:border-primary-300 focus:bg-white focus:ring-2 focus:ring-primary-100"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    searchRef.current?.focus();
                  }}
                  aria-label="Limpar pesquisa"
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-[calc(50%+3px)] items-center justify-center rounded-md text-surface-400 transition hover:bg-surface-200 hover:text-surface-700"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}

          <div className="overflow-y-auto overscroll-contain" style={{ maxHeight: options.length >= 7 ? menuPosition.maxHeight - 57 : menuPosition.maxHeight }}>
            {filteredOptions.length === 0 ? (
              <p className="px-3 py-7 text-center text-sm text-surface-500">Nenhuma opção encontrada.</p>
            ) : (
              filteredOptions.map((option, index) => {
                const selected = option.value === currentValue;
                const active = index === activeIndex;
                return (
                  <button
                    key={`${option.value}-${index}`}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    disabled={option.disabled}
                    onMouseEnter={() => !option.disabled && setActiveIndex(index)}
                    onClick={() => chooseOption(option)}
                    className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition ${
                      selected
                        ? 'bg-primary-50 font-semibold text-primary-800'
                        : active
                          ? 'bg-surface-100 text-surface-950'
                          : 'text-surface-700 hover:bg-surface-100 hover:text-surface-950'
                    } disabled:cursor-not-allowed disabled:text-surface-400 disabled:hover:bg-transparent`}
                  >
                    <span className="min-w-0 truncate">{option.label}</span>
                    {selected && <Check size={16} className="shrink-0 text-primary-600" aria-hidden="true" />}
                  </button>
                );
              })
            )}
          </div>
        </motion.div>}</AnimatePresence>,
        document.body,
      )
    : null;

  return (
    <div className={`space-y-1.5 ${containerClassName}`}>
      {label && <label htmlFor={triggerId} className="block text-sm font-semibold text-surface-800">{label}</label>}
      <div className={`relative ${className}`}>
        <select
          ref={(node) => {
            nativeSelectRef.current = node;
            assignRef(forwardedRef, node);
          }}
          id={selectId}
          name={name}
          value={value}
          defaultValue={value === undefined ? defaultValue : undefined}
          onChange={(event) => {
            setUncontrolledValue(event.target.value);
            onChange?.(event);
          }}
          disabled={disabled}
          aria-hidden="true"
          tabIndex={-1}
          className="sr-only"
          {...props}
        >
          {children}
        </select>
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${selectId}-error` : undefined}
          onClick={() => {
            setOpen((isOpen) => !isOpen);
            if (open) setSearch('');
          }}
          onKeyDown={handleKeyboard}
          className={`${uiSize === 'sm' ? 'h-9 rounded-lg px-3 text-xs' : 'h-11 rounded-xl px-3.5 text-sm'} flex w-full items-center justify-between gap-3 border text-left font-medium outline-none transition duration-200 focus-visible:ring-4 focus-visible:ring-offset-0 enabled:active:scale-[0.985] disabled:cursor-not-allowed ${tone === 'dark' ? `bg-white/[0.08] text-white hover:border-white/40 hover:bg-white/[0.12] focus-visible:border-primary-400 focus-visible:ring-primary-400/30 ${open ? 'border-primary-400 ring-4 ring-primary-400/30' : 'border-white/20'}` : 'bg-white text-surface-900 shadow-sm hover:border-surface-400 focus-visible:border-primary-500 focus-visible:ring-primary-100 disabled:bg-surface-100 disabled:text-surface-500'} ${tone === 'dark' ? '' : error ? 'border-error-400 focus-visible:border-error-500 focus-visible:ring-error-100' : open ? 'border-primary-400 bg-white ring-4 ring-primary-100' : 'border-surface-300'}`}
        >
          <span className={`min-w-0 truncate ${currentValue === '' ? 'text-surface-500' : ''}`}>
            {selectedOption?.label ?? 'Selecione uma opção'}
          </span>
          <ChevronDown
            size={uiSize === 'sm' ? 15 : 17}
            className={`shrink-0 transition-transform duration-300 ease-spring ${tone === 'dark' ? 'text-white/70' : open ? 'text-primary-600' : 'text-surface-500'} ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
        {menu}
      </div>
      {error && <p id={`${selectId}-error`} className="text-xs font-medium text-error-700">{error}</p>}
    </div>
  );
});
