'use client';

import { useEffect, useRef, useState } from 'react';
import type { Program } from '@/lib/api';

// A dropdown with a search box. The first choice, All Programs, has no code.
export function ProgramPicker({
  programs,
  currentCode,
  onSelect,
}: {
  programs: Program[];
  currentCode: string | null;
  onSelect: (code: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const q = query.trim().toLowerCase();
  const matches = programs.filter(
    (p) => !q || p.code.toLowerCase().includes(q) || p.name.toLowerCase().includes(q),
  );
  const options: { code: string | null; label: string }[] = [
    ...('all programs'.includes(q) ? [{ code: null, label: 'All Programs' }] : []),
    ...matches.map((p) => ({ code: p.code, label: `${p.code} — ${p.name}` })),
  ];

  const current = programs.find((p) => p.code === currentCode);
  const choose = (code: string | null) => {
    setOpen(false);
    setQuery('');
    onSelect(code);
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          setActive(0);
        }}
        className="mt-1 flex w-full items-center justify-between gap-2 rounded-md border border-neutral-300 px-2 py-1.5 text-left text-sm dark:border-neutral-700 dark:bg-neutral-900"
      >
        <span className="truncate">{current ? current.code : 'All Programs'}</span>
        <span className="text-neutral-400">&#9662;</span>
      </button>
      {open && (
        <div className="absolute inset-x-0 z-20 mt-1 rounded-md border border-neutral-300 bg-white p-2 shadow-lg dark:border-neutral-700 dark:bg-neutral-900">
          <input
            autoFocus
            value={query}
            placeholder="Search programs…"
            aria-label="Search programs"
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, options.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === 'Enter' && options[active]) {
                e.preventDefault();
                choose(options[active].code);
              }
            }}
            className="w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-950"
          />
          <ul role="listbox" className="mt-2 max-h-60 overflow-y-auto">
            {options.length === 0 && (
              <li className="px-2 py-1.5 text-sm text-neutral-500">No matching programs</li>
            )}
            {options.map((o, i) => (
              <li
                key={o.code ?? 'all'}
                role="option"
                aria-selected={o.code === currentCode}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(o.code)}
                className={`cursor-pointer rounded px-2 py-1.5 text-sm ${
                  i === active ? 'bg-neutral-100 dark:bg-neutral-800' : ''
                } ${o.code === currentCode ? 'font-medium' : ''}`}
              >
                {o.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
