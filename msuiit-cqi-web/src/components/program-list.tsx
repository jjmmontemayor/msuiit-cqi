'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Program } from '@/lib/api';

// The programs on the home page, with a search box.
export function ProgramList({ programs }: { programs: Program[] }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = programs.filter(
    (p) => !q || p.code.toLowerCase().includes(q) || p.name.toLowerCase().includes(q),
  );

  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search programs…"
        aria-label="Search programs"
        className="mt-3 block w-full max-w-sm rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900"
      />
      {shown.length === 0 ? (
        <p className="mt-3 text-sm text-neutral-500">No programs match &ldquo;{query}&rdquo;.</p>
      ) : (
        <ul className="mt-3 divide-y divide-neutral-200 rounded-md border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
          {shown.map((program) => (
            <li key={program.id}>
              <Link
                href={`/programs/${program.code}`}
                className="flex items-center justify-between px-4 py-3 hover:bg-neutral-100 dark:hover:bg-neutral-900"
              >
                <span>
                  <span className="font-medium">{program.code}</span>
                  <span className="ml-2 text-neutral-600 dark:text-neutral-400">
                    {program.name}
                  </span>
                </span>
                <span className="text-neutral-400">&rarr;</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
