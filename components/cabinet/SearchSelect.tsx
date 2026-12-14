'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

export interface SelectOption {
  value: string;
  label: string;
  group?: string;
}

interface SearchSelectProps {
  label: string;
  placeholder: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
  emptyText?: string;
}

/** Combobox with type-to-filter, for long lists such as subjects (WAI-ARIA combobox pattern). */
export default function SearchSelect({ label, placeholder, options, value, onChange, error, emptyText = 'Нічого не знайдено' }: SearchSelectProps) {
  const id = useId();
  const listId = `${id}-list`;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const selected = options.find(o => o.value === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? options.filter(o => o.label.toLowerCase().includes(q)) : options).slice(0, 80);
  }, [options, query]);

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  useEffect(() => { setActive(0); }, [query, open]);

  function pick(o: SelectOption) {
    onChange(o.value);
    setQuery('');
    setOpen(false);
  }

  let lastGroup: string | undefined;
  return (
    <div ref={wrapRef} className="relative">
      <label htmlFor={id} className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">{label}</label>
      <div className="relative">
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && filtered[active] ? `${id}-opt-${active}` : undefined}
          aria-invalid={!!error}
          value={open ? query : selected?.label ?? ''}
          placeholder={selected ? selected.label : placeholder}
          onFocus={() => setOpen(true)}
          onChange={e => { setQuery(e.target.value); setOpen(true); }}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(a => Math.min(a + 1, filtered.length - 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
            else if (e.key === 'Enter' && open && filtered[active]) { e.preventDefault(); pick(filtered[active]); }
            else if (e.key === 'Escape') { setOpen(false); }
          }}
          className={`w-full h-12 rounded-xl border bg-slate-50 pl-4 pr-10 text-[15px] text-[var(--dash-text)] placeholder:text-[var(--dash-text-muted)] focus:outline-none focus:bg-white focus:border-[var(--dash-accent)] ${error ? 'border-red-400' : 'border-transparent'}`}
        />
        <svg className={`pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--dash-text-muted)] transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>
      {error && <p className="mt-1.5 text-[13px] text-red-600">{error}</p>}
      {open && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-2 w-full max-h-72 overflow-y-auto rounded-xl bg-white shadow-xl border border-[var(--dash-border)] py-1">
          {filtered.length === 0 && <li className="px-4 py-3 text-sm text-[var(--dash-text-muted)]">{emptyText}</li>}
          {filtered.map((o, i) => {
            const header = o.group && o.group !== lastGroup && !query ? o.group : null;
            lastGroup = o.group;
            return (
              <li key={o.value} role="presentation">
                {header && <p className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--dash-text-muted)]">{header}</p>}
                <div
                  id={`${id}-opt-${i}`}
                  role="option"
                  aria-selected={o.value === value}
                  onMouseDown={e => { e.preventDefault(); pick(o); }}
                  onMouseEnter={() => setActive(i)}
                  className={`px-4 py-2.5 text-[15px] cursor-pointer ${i === active ? 'bg-[var(--dash-accent-bg)]' : ''} ${o.value === value ? 'font-semibold text-[var(--dash-accent)]' : 'text-[var(--dash-text)]'}`}
                >
                  {o.label}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
