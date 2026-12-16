"use client";

import { useId, useRef, useState } from "react";

// A search box over earlier entries. Pick one, or type something new and add
// it. The value is saved with the enclosing form as soon as it is chosen.
export function EvidencePicker({
  name,
  defaultValue,
  options,
  className,
  placeholder,
}: {
  name: string;
  defaultValue: string;
  options: string[];
  className: string;
  placeholder?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [query, setQuery] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const listId = useId();
  const hidden = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

  const q = query.trim().toLowerCase();
  const matches = options.filter((o) => !q || o.toLowerCase().includes(q));
  const typed = query.trim();
  const isNew =
    typed !== "" && !options.some((o) => o.toLowerCase() === typed.toLowerCase());

  function commit(next: string) {
    setValue(next);
    setQuery(next);
    setOpen(false);
    // Write the value before submitting; state hasn't re-rendered yet.
    if (hidden.current) {
      const changed = hidden.current.value !== next;
      hidden.current.value = next;
      if (changed) hidden.current.form?.requestSubmit();
    }
  }

  return (
    <div
      ref={box}
      className="relative"
      onBlur={(e) => {
        // Leaving the whole control: keep what was typed as a new entry.
        if (!box.current?.contains(e.relatedTarget as Node)) {
          setOpen(false);
          commit(query.trim());
        }
      }}
    >
      <input ref={hidden} type="hidden" name={name} defaultValue={value} />
      <input
        value={query}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(isNew ? typed : (matches[0] ?? typed));
          } else if (e.key === "Escape") {
            setQuery(value);
            setOpen(false);
          }
        }}
        className={className}
      />
      {open && (matches.length > 0 || isNew) && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-neutral-300 bg-white p-1 text-sm shadow-lg dark:border-neutral-700 dark:bg-neutral-900"
        >
          {matches.map((o) => (
            <li key={o}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => commit(o)}
                className="block w-full rounded px-2 py-1.5 text-left hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                {o}
              </button>
            </li>
          ))}
          {isNew && (
            <li>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => commit(typed)}
                className="block w-full rounded px-2 py-1.5 text-left font-medium hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                + Add &ldquo;{typed}&rdquo;
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
