'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

interface Stat {
  id: string;
  code: string;
  name: string;
  createdAt: string;
  plos: number;
  courses: number;
  coursesWithClos: number;
  mappings: number;
  lastEditor: string | null;
  lastEditedAt: string | null;
}

const FIELDS = [
  ['plos', 'PLOs'],
  ['courses', 'Courses'],
  ['coursesWithClos', 'Courses with CLOs'],
  ['mappings', 'CLO-PLO mappings'],
] as const;
type Field = (typeof FIELDS)[number][0];

const POLL_MS = 4000;
const HIGHLIGHT_MS = 20000;

function ago(ms: number, now: number): string {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 10) return 'just now';
  if (s < 60) return `${s}s ago`;
  return `${Math.round(s / 60)} min ago`;
}

// Setup progress of every program, refreshed every few seconds. A number that
// changes is highlighted with how much it moved, and a program that appears
// while the page is open is marked New, so a workshop can be followed live.
export function LiveProgramStats() {
  const [stats, setStats] = useState<Stat[] | null>(null);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [changes, setChanges] = useState<Record<string, { at: number; delta: Partial<Record<Field, number>> }>>({});
  const [added, setAdded] = useState<Record<string, number>>({});
  const prev = useRef<Map<string, Stat>>(new Map());
  const first = useRef(true);

  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const res = await fetch('/dashboard/live-stats', { cache: 'no-store' });
        if (!res.ok) throw new Error(String(res.status));
        const next: Stat[] = await res.json();
        if (stop) return;
        const at = Date.now();
        if (!first.current) {
          const newOnes: Record<string, number> = {};
          const moved: Record<string, Partial<Record<Field, number>>> = {};
          for (const s of next) {
            const old = prev.current.get(s.id);
            if (!old) {
              newOnes[s.id] = at;
              continue;
            }
            const delta: Partial<Record<Field, number>> = {};
            for (const [f] of FIELDS) if (s[f] !== old[f]) delta[f] = s[f] - old[f];
            if (Object.keys(delta).length) moved[s.id] = delta;
          }
          if (Object.keys(newOnes).length) setAdded((a) => ({ ...a, ...newOnes }));
          if (Object.keys(moved).length) {
            setChanges((c) => {
              const out = { ...c };
              for (const [id, delta] of Object.entries(moved)) {
                const merged = { ...(c[id]?.delta ?? {}) };
                for (const [k, v] of Object.entries(delta)) {
                  merged[k as Field] = (merged[k as Field] ?? 0) + (v as number);
                }
                out[id] = { at, delta: merged };
              }
              return out;
            });
          }
        }
        first.current = false;
        prev.current = new Map(next.map((s) => [s.id, s]));
        setStats(next);
        setError(false);
      } catch {
        if (!stop) setError(true);
      }
    }
    load();
    const poll = setInterval(load, POLL_MS);
    const clock = setInterval(() => setNow(Date.now()), 5000);
    return () => {
      stop = true;
      clearInterval(poll);
      clearInterval(clock);
    };
  }, []);

  const rows = stats
    ? [...stats].sort((a, b) => {
        const ra = Math.max(changes[a.id]?.at ?? 0, added[a.id] ?? 0);
        const rb = Math.max(changes[b.id]?.at ?? 0, added[b.id] ?? 0);
        return rb - ra || a.code.localeCompare(b.code);
      })
    : [];
  const total = (f: Field) => rows.reduce((n, r) => n + r[f], 0);

  return (
    <section className="rounded-md border border-neutral-200 p-4 dark:border-neutral-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-medium">
            Live program setup
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                error
                  ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                  : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${error ? 'bg-red-500' : 'animate-pulse bg-emerald-500'}`}
              />
              {error ? 'Connection lost, retrying' : 'Live'}
            </span>
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Updates every few seconds. Numbers that change are highlighted, and
            programs added meanwhile are marked New.
          </p>
        </div>
      </div>

      {!stats ? (
        <p className="mt-3 text-sm text-neutral-500">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-neutral-500">No programs yet.</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-md border border-neutral-200 dark:border-neutral-800">
          <table className="min-w-full text-sm">
            <thead className="bg-neutral-100 text-left text-xs text-neutral-500 dark:bg-neutral-900">
              <tr>
                <th className="px-3 py-2 font-normal">Program</th>
                {FIELDS.map(([f, label]) => (
                  <th key={f} className="px-3 py-2 text-right font-normal">
                    {label}
                  </th>
                ))}
                <th className="px-3 py-2 font-normal">Last change by</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {rows.map((s) => {
                const change = changes[s.id];
                const addedAt = added[s.id];
                const fresh = (at?: number) => at != null && now - at < HIGHLIGHT_MS;
                const isNew = fresh(addedAt);
                const recent = fresh(change?.at);
                const savedAt = s.lastEditedAt ? new Date(s.lastEditedAt).getTime() : 0;
                const lastAt = Math.max(savedAt, change?.at ?? 0, addedAt ?? 0);
                return (
                  <tr
                    key={s.id}
                    className={isNew || recent ? 'bg-emerald-50 dark:bg-emerald-950/30' : undefined}
                  >
                    <td className="px-3 py-2">
                      <Link href={`/programs/${s.id}/setup/details`} className="hover:underline">
                        <span className="font-medium">{s.code}</span>
                        <span className="ml-2 text-neutral-600 dark:text-neutral-400">{s.name}</span>
                      </Link>
                      {addedAt != null && (
                        <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
                          New
                        </span>
                      )}
                    </td>
                    {FIELDS.map(([f]) => {
                      const d = recent ? change?.delta[f] : undefined;
                      return (
                        <td key={f} className="px-3 py-2 text-right tabular-nums">
                          <span className={d ? 'font-semibold text-emerald-700 dark:text-emerald-300' : undefined}>
                            {s[f]}
                          </span>
                          {d ? (
                            <span className="ml-1 text-xs text-emerald-600 dark:text-emerald-400">
                              {d > 0 ? `+${d}` : d}
                            </span>
                          ) : null}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 text-xs text-neutral-500">
                      {lastAt ? (
                        <>
                          {s.lastEditor && <span className="font-medium text-neutral-700 dark:text-neutral-300">{s.lastEditor}</span>}
                          {s.lastEditor && ' · '}
                          {ago(lastAt, now)}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-neutral-50 text-xs text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400">
              <tr>
                <td className="px-3 py-2 font-medium">All programs</td>
                {FIELDS.map(([f]) => (
                  <td key={f} className="px-3 py-2 text-right tabular-nums font-medium">
                    {total(f)}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
