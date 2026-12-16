'use client';

import { useState } from 'react';

interface Option {
  value: string;
  label: string;
}

interface Row {
  key: number;
  programId: string;
  role: string;
}

const select =
  'rounded-md border border-neutral-300 px-2 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900';

// One row per program a person can reach, each with its own role. The role
// fields are named role:<programId>, which the save actions already read; a
// program with no row gets no access.
export function ProgramAccess({
  programs,
  roles,
  initial,
}: {
  programs: { id: string; code: string; name: string }[];
  roles: Option[];
  initial: { programId: string; role: string }[];
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    initial.map((r, i) => ({ key: i, ...r })),
  );
  const [nextKey, setNextKey] = useState(initial.length);

  const unused = programs.filter((p) => !rows.some((r) => r.programId === p.id));
  const update = (key: number, change: Partial<Row>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));

  const add = (programId: string) => {
    setRows((all) => [...all, { key: nextKey, programId, role: roles[1]?.value ?? roles[0].value }]);
    setNextKey((k) => k + 1);
  };

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">Program access</div>
      {rows.length === 0 && (
        <p className="text-sm text-neutral-500">Not in any program.</p>
      )}
      {rows.map((row) => (
        <div key={row.key} className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Program"
            value={row.programId}
            onChange={(e) => update(row.key, { programId: e.target.value })}
            className={select}
          >
            {programs
              .filter((p) => p.id === row.programId || unused.includes(p))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code}
                </option>
              ))}
          </select>
          <select
            aria-label={`Role in ${programs.find((p) => p.id === row.programId)?.code ?? 'program'}`}
            name={`role:${row.programId}`}
            value={row.role}
            onChange={(e) => update(row.key, { role: e.target.value })}
            className={select}
          >
            {roles.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setRows((all) => all.filter((r) => r.key !== row.key))}
            aria-label="Remove from program"
            title="Remove from program"
            className="rounded-md px-2 py-1 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
          >
            Remove
          </button>
        </div>
      ))}
      {unused.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Add to a program"
            value=""
            onChange={(e) => e.target.value && add(e.target.value)}
            className={select}
          >
            <option value="">+ Add to a program…</option>
            {unused.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code}
              </option>
            ))}
          </select>
          {unused.length > 1 && (
            <button
              type="button"
              onClick={() => unused.forEach((p, i) => {
                setRows((all) => [
                  ...all,
                  { key: nextKey + i, programId: p.id, role: roles[1]?.value ?? roles[0].value },
                ]);
                if (i === unused.length - 1) setNextKey((k) => k + unused.length);
              })}
              className="text-sm text-neutral-600 underline dark:text-neutral-400"
            >
              Add to all programs
            </button>
          )}
        </div>
      )}
    </div>
  );
}
