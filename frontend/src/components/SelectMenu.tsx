import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

export interface SelectOption { value: string; label: string }

export default function SelectMenu({ label, value, options, onChange, disabled = false, placeholder = 'Select an option', className = '' }: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  function choose(next: string) {
    onChange(next);
    setOpen(false);
    trigger.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape' && open) { event.stopPropagation(); setOpen(false); return; }
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setOpen((current) => !current); return; }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (!open) { setOpen(true); return; }
    if (!options.length) return;
    const index = Math.max(0, options.findIndex((option) => option.value === value));
    const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
    choose(options[next].value);
  }

  return <div className={`select-menu${className ? ` ${className}` : ''}`} ref={root} onKeyDown={(event) => {
    if (event.key === 'Escape' && open) { event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
  }}>
    <button ref={trigger} type="button" role="combobox" aria-label={label} aria-expanded={open} aria-controls={listId} aria-haspopup="listbox" disabled={disabled} className={`select-menu-trigger${value ? '' : ' is-placeholder'}`} onClick={() => setOpen((current) => !current)} onKeyDown={handleKeyDown}>
      <span>{selected?.label ?? placeholder}</span><svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
    {open && <div id={listId} role="listbox" aria-label={label} className="select-menu-options">{options.map((option) => <button key={option.value} type="button" role="option" aria-selected={option.value === value} className="select-menu-option" onClick={() => choose(option.value)}>{option.label}{option.value === value && <span aria-hidden="true">✓</span>}</button>)}</div>}
  </div>;
}
