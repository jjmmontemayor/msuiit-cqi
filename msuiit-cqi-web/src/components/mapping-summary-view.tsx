'use client';

import { Fragment, useState, type ReactNode } from 'react';
import { totalCount, type PloSummaryRow } from '@/lib/mapping-summary';
import type { LevelColorsById } from '@/lib/mapping-level-colors';
import type { MappingLevel } from '@/lib/api';
import { termLabel } from '@/lib/term-labels';

type View = 'table' | 'chart' | 'years';

// Switches a section between its table and a chart, to save space.
export function ViewToggle({
  table,
  chart,
  years,
}: {
  table: ReactNode;
  chart: ReactNode;
  years?: ReactNode;
}) {
  const [view, setView] = useState<View>('chart');
  const tab = (v: View, label: string) => (
    <button
      type="button"
      onClick={() => setView(v)}
      aria-pressed={view === v}
      className={`px-3 py-1 text-xs font-medium ${
        view === v
          ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
          : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800'
      }`}
    >
      {label}
    </button>
  );
  return (
    <div className="space-y-3">
      <div className="inline-flex overflow-hidden rounded-md border border-neutral-300 dark:border-neutral-700">
        {tab('table', 'Table')}
        {tab('chart', 'Chart')}
        {years && tab('years', 'By year')}
      </div>
      {view === 'table' ? table : view === 'years' && years ? years : chart}
    </div>
  );
}

// The PLO's code with its text.
function PloLabel({ row }: { row: PloSummaryRow }) {
  return (
    <div className="min-w-0">
      <div className="text-sm font-medium">{row.ploCode}</div>
      <div className="line-clamp-3 text-xs text-neutral-500 dark:text-neutral-400" title={row.ploDescription}>
        {row.ploDescription}
      </div>
    </div>
  );
}

const ROW = 'grid grid-cols-[minmax(9rem,16rem)_1fr_auto] items-center gap-3';

// The courses behind a clicked bar segment.
function CourseList({
  row,
  level,
  weighted,
  onClose,
}: {
  row: PloSummaryRow;
  level: MappingLevel;
  weighted?: boolean;
  onClose: () => void;
}) {
  const courses = row.courses
    .map((c) => ({ code: c.courseCode, title: c.courseTitle, year: c.yearLevel, term: c.term, n: c.countsByLevelId[level.id] ?? 0 }))
    .filter((c) => c.n > 0)
    .sort(
      (a, b) =>
        (a.year ?? 99) - (b.year ?? 99) ||
        termLabel(a.term).localeCompare(termLabel(b.term)) ||
        a.code.localeCompare(b.code),
    );
  return (
    <div className="mt-1 rounded-md border border-neutral-200 bg-neutral-50 p-3 text-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium">
          {row.ploCode} at {level.displayCode} ({level.label}): {courses.length}{' '}
          course{courses.length === 1 ? '' : 's'}
        </p>
        <button type="button" onClick={onClose} className="text-xs text-neutral-500 hover:underline">
          Close
        </button>
      </div>
      <table className="mt-2 w-full text-left text-sm">
        <thead className="text-xs text-neutral-500">
          <tr>
            <th className="py-1 pr-3 font-medium">Course</th>
            <th className="py-1 pr-3 font-medium">Title</th>
            <th className="py-1 pr-3 text-center font-medium">Year</th>
            <th className="py-1 pr-3 text-center font-medium">Sem</th>
            <th className="py-1 pr-3 text-right font-medium">CLOs</th>
            {weighted && <th className="py-1 text-right font-medium">Points</th>}
          </tr>
        </thead>
        <tbody>
          {courses.map((c) => (
            <tr key={c.code} className="border-t border-neutral-200 dark:border-neutral-800">
              <td className="whitespace-nowrap py-1 pr-3 font-medium">{c.code}</td>
              <td className="py-1 pr-3">{c.title}</td>
              <td className="py-1 pr-3 text-center">{c.year ?? '—'}</td>
              <td className="py-1 pr-3 text-center">{termLabel(c.term)}</td>
              <td className="py-1 pr-3 text-right">{c.n}</td>
              {weighted && <td className="py-1 text-right">{c.n * level.weight}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Legend({
  levels,
  colors,
  showWeight,
}: {
  levels: MappingLevel[];
  colors: LevelColorsById;
  showWeight?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400">
      {levels.map((l) => (
        <span key={l.id} className="inline-flex items-center gap-1.5">
          <span className={`inline-block h-3 w-3 rounded-sm ${colors[l.id]?.badge ?? ''}`} />
          {l.displayCode} = {l.label}
          {showWeight && ` (×${l.weight})`}
        </span>
      ))}
    </div>
  );
}

// One bar per PLO: how many CLOs map to it, split by mapping level. A PLO with
// no bar is not covered by any course yet.
export function MappingCountChart({
  rows,
  mappingLevels,
  levelColors,
}: {
  rows: PloSummaryRow[];
  mappingLevels: MappingLevel[];
  levelColors: LevelColorsById;
}) {
  const levels = [...mappingLevels].sort((a, b) => a.weight - b.weight);
  const max = Math.max(1, ...rows.map((r) => totalCount(r.countsByLevelId)));
  const lowest = levels[0]?.id;
  const [picked, setPicked] = useState<{ ploId: string; levelId: string } | null>(null);
  return (
    <div className="space-y-3">
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        Each bar shows how many course learning outcomes (CLOs) support a PLO,
        split by mapping level. A good design usually has every PLO supported,
        and builds up to the higher levels.
      </p>
      <Legend levels={levels} colors={levelColors} />
      <ul className="space-y-2">
        {rows.map((row) => {
          const total = totalCount(row.countsByLevelId);
          const onlyLowest =
            total > 0 && levels.length > 1 && Object.keys(row.countsByLevelId).every((id) => id === lowest);
          return (
            <li key={row.ploId}>
             <div className={ROW}>
              <PloLabel row={row} />
              <div className="h-6 rounded bg-neutral-100 dark:bg-neutral-900">
                <div className="flex h-full" style={{ width: `${(total / max) * 100}%` }}>
                  {levels.map((l) => {
                    const n = row.countsByLevelId[l.id] ?? 0;
                    if (!n) return null;
                    return (
                      <button
                        type="button"
                        key={l.id}
                        onClick={() =>
                          setPicked(picked?.ploId === row.ploId && picked.levelId === l.id ? null : { ploId: row.ploId, levelId: l.id })
                        }
                        title={`${l.displayCode} = ${l.label}: ${n} (click to see the courses)`}
                        className={`flex items-center justify-center text-xs font-medium first:rounded-l last:rounded-r hover:brightness-110 ${levelColors[l.id]?.badge ?? ''} ${picked?.ploId === row.ploId && picked.levelId === l.id ? 'ring-2 ring-neutral-900 ring-offset-1 dark:ring-neutral-100' : ''}`}
                        style={{ width: `${(n / total) * 100}%` }}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>
              <span className="w-44 text-xs text-neutral-500">
                {total === 0
                  ? 'Not supported by any course yet'
                  : onlyLowest
                    ? `${total} CLO${total === 1 ? '' : 's'}, lowest level only`
                    : `${total} CLO${total === 1 ? '' : 's'}`}
              </span>
             </div>
             {picked?.ploId === row.ploId && (
               <CourseList
                 row={row}
                 level={levels.find((l) => l.id === picked.levelId)!}
                 onClose={() => setPicked(null)}
               />
             )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// One bar per PLO: the weighted total, which is the sum of each mapping's level
// weight. Shows which levels carry the weight of a PLO.
export function WeightChart({
  rows,
  mappingLevels,
  levelColors,
}: {
  rows: PloSummaryRow[];
  mappingLevels: MappingLevel[];
  levelColors: LevelColorsById;
}) {
  const levels = [...mappingLevels].sort((a, b) => a.weight - b.weight);
  const data = rows.map((r) => {
    const parts = levels.map((l) => ({ level: l, value: (r.countsByLevelId[l.id] ?? 0) * l.weight }));
    return { row: r, parts, total: parts.reduce((s, p) => s + p.value, 0) };
  });
  const max = Math.max(1, ...data.map((d) => d.total));
  const [picked, setPicked] = useState<{ ploId: string; levelId: string } | null>(null);
  const average = data.length ? data.reduce((s, d) => s + d.total, 0) / data.length : 0;
  return (
    <div className="space-y-3">
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        Each bar is a PLO&apos;s weighted total: every mapping adds its level&apos;s
        weight. Longer bars are PLOs the curriculum develops more strongly;
        very short ones may need more courses.
      </p>
      <Legend levels={levels} colors={levelColors} showWeight />
      <ul className="space-y-2">
        {data.map(({ row, parts, total }) => (
          <li key={row.ploId}>
           <div className={ROW}>
            <PloLabel row={row} />
            <div className="relative h-6 rounded bg-neutral-100 dark:bg-neutral-900">
              <div className="flex h-full" style={{ width: `${(total / max) * 100}%` }}>
                {parts.map(({ level, value }) =>
                  value ? (
                    <button
                      type="button"
                      key={level.id}
                      onClick={() =>
                        setPicked(picked?.ploId === row.ploId && picked.levelId === level.id ? null : { ploId: row.ploId, levelId: level.id })
                      }
                      title={`${level.displayCode}: ${row.countsByLevelId[level.id]} × ${level.weight} = ${value} (click to see the courses)`}
                      className={`flex items-center justify-center text-xs font-medium first:rounded-l last:rounded-r hover:brightness-110 ${levelColors[level.id]?.badge ?? ''} ${picked?.ploId === row.ploId && picked.levelId === level.id ? 'ring-2 ring-neutral-900 ring-offset-1 dark:ring-neutral-100' : ''}`}
                      style={{ width: `${(value / total) * 100}%` }}
                    >
                      {value}
                    </button>
                  ) : null,
                )}
              </div>
              {average > 0 && (
                <div
                  className="absolute inset-y-0 border-l border-dashed border-neutral-500"
                  style={{ left: `${(average / max) * 100}%` }}
                  title={`Average ${average.toFixed(1)}`}
                />
              )}
            </div>
            <span className="w-44 text-xs text-neutral-500">
              {total === 0 ? 'No weight yet' : `Weighted total ${total}`}
            </span>
           </div>
           {picked?.ploId === row.ploId && (
             <CourseList
               row={row}
               level={levels.find((l) => l.id === picked.levelId)!}
               weighted
               onClose={() => setPicked(null)}
             />
           )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-neutral-500">Dashed line: average across PLOs ({average.toFixed(1)}).</p>
    </div>
  );
}

// How each PLO builds up over the years of the program: for every year level,
// the mapping levels reached by that year's courses. Read left to right it shows
// where a PLO is first introduced and how far it is developed by the last year.
export function ProgressionChart({
  rows,
  mappingLevels,
  levelColors,
}: {
  rows: PloSummaryRow[];
  mappingLevels: MappingLevel[];
  levelColors: LevelColorsById;
}) {
  const levels = [...mappingLevels].sort((a, b) => a.weight - b.weight);
  const [picked, setPicked] = useState<{ ploId: string; year: number | null } | null>(null);
  const years = [
    ...new Set(rows.flatMap((r) => r.courses.map((c) => c.yearLevel).filter((y): y is number => y != null))),
  ].sort((a, b) => a - b);
  const hasUnscheduled = rows.some((r) => r.courses.some((c) => c.yearLevel == null));
  const columns: (number | null)[] = hasUnscheduled ? [...years, null] : years;

  if (years.length === 0) {
    return (
      <p className="text-sm text-neutral-500">
        The courses have no year level yet. Set a year level for each course on
        the Courses page to see how the PLOs build up over the years.
      </p>
    );
  }

  const cellOf = (row: PloSummaryRow, year: number | null) => {
    const inYear = row.courses.filter((c) => (c.yearLevel ?? null) === year);
    const counts: Record<string, number> = {};
    for (const c of inYear)
      for (const [id, n] of Object.entries(c.countsByLevelId)) counts[id] = (counts[id] ?? 0) + n;
    return { inYear, counts };
  };

  // Semesters in use, in order; courses with none set go under "—".
  const termsUsed = (['1', '2', 'Summer'] as const).filter((t) =>
    rows.some((r) => r.courses.some((c) => termLabel(c.term) === t)),
  );
  const semesters: string[] = [
    ...termsUsed,
    ...(rows.some((r) => r.courses.some((c) => termLabel(c.term) === '—')) ? ['—'] : []),
  ];
  const semCounts = (row: PloSummaryRow, year: number | null, sem: string) => {
    const counts: Record<string, number> = {};
    for (const c of row.courses) {
      if ((c.yearLevel ?? null) !== year || termLabel(c.term) !== sem) continue;
      for (const [id, n] of Object.entries(c.countsByLevelId)) counts[id] = (counts[id] ?? 0) + n;
    }
    return counts;
  };
  const semMax = Math.max(
    1,
    ...rows.flatMap((r) =>
      columns.flatMap((y) =>
        semesters.map((sem) => Object.values(semCounts(r, y, sem)).reduce((a, b) => a + b, 0)),
      ),
    ),
  );

  return (
    <div className="space-y-3">
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        Each row is a PLO and each column a year level. Inside a year, one small
        bar per semester shows how many CLOs map to the PLO and at which level,
        so you can see where the PLO starts and whether it goes deeper by the
        last year. Click a year&apos;s bars to see its courses.
      </p>
      <Legend levels={levels} colors={levelColors} />
      <div className="overflow-x-auto rounded-md border border-neutral-200 dark:border-neutral-800">
        <table className="min-w-full text-sm">
          <thead className="bg-neutral-100 dark:bg-neutral-900">
            <tr>
              <th className="px-3 py-2 text-left">PLO</th>
              {columns.map((y) => (
                <th key={y ?? 'none'} className="px-3 py-2 text-center">
                  {y == null ? 'No year set' : `Year ${y}`}
                </th>
              ))}
              <th className="px-3 py-2 text-left">Progress</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const cells = columns.map((y) => ({ y, ...cellOf(row, y) }));
              const first = cells.find((c) => c.y != null && Object.keys(c.counts).length > 0);
              const topWeight = Math.max(0, ...levels.map((l) => (Object.keys(row.countsByLevelId).includes(l.id) ? l.weight : 0)));
              const lastYear = years[years.length - 1];
              const reachedLast = cells.find((c) => c.y === lastYear);
              const lastTop = Math.max(0, ...levels.map((l) => ((reachedLast?.counts[l.id] ?? 0) > 0 ? l.weight : 0)));
              const note =
                Object.keys(row.countsByLevelId).length === 0
                  ? 'Not supported by any course'
                  : !first
                    ? 'No year set for its courses'
                    : `Starts in Year ${first.y}${
                        lastTop === 0
                          ? `; nothing in Year ${lastYear}`
                          : lastTop < topWeight
                            ? `; higher level reached before Year ${lastYear}`
                            : `; reaches its top level in Year ${lastYear}`
                      }`;
              return (
                <Fragment key={row.ploId}>
                  <tr className="border-t border-neutral-200 align-top dark:border-neutral-800">
                    <td className="px-3 py-2">
                      <PloLabel row={row} />
                    </td>
                    {cells.map(({ y, counts, inYear }) => {
                      const present = levels.filter((l) => (counts[l.id] ?? 0) > 0);
                      const active = picked?.ploId === row.ploId && picked.year === y;
                      return (
                        <td key={y ?? 'none'} className="px-2 py-2 text-center">
                          {present.length === 0 ? (
                            <span className="text-neutral-300 dark:text-neutral-700">&mdash;</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPicked(active ? null : { ploId: row.ploId, year: y })}
                              title={`${inYear.length} course${inYear.length === 1 ? '' : 's'} (click to see them)`}
                              className={`w-full min-w-36 space-y-1 rounded p-1.5 text-left hover:bg-neutral-100 dark:hover:bg-neutral-800 ${active ? 'ring-2 ring-neutral-900 dark:ring-neutral-100' : ''}`}
                            >
                              {semesters.map((sem) => {
                                const sc = semCounts(row, y, sem);
                                const total = Object.values(sc).reduce((a, b) => a + b, 0);
                                return (
                                  <div key={sem} className="flex items-center gap-1.5">
                                    <span className="w-9 shrink-0 text-[10px] text-neutral-500">
                                      {sem === '—' ? 'n/a' : sem === 'Summer' ? 'Sum' : `Sem ${sem}`}
                                    </span>
                                    <span className="h-3.5 flex-1 rounded-sm bg-neutral-100 dark:bg-neutral-900">
                                      {total > 0 && (
                                        <span className="flex h-full" style={{ width: `${(total / semMax) * 100}%` }}>
                                          {levels.map((l) =>
                                            sc[l.id] ? (
                                              <span
                                                key={l.id}
                                                title={`${l.displayCode} = ${l.label}: ${sc[l.id]}`}
                                                className={`flex items-center justify-center text-[9px] font-medium first:rounded-l-sm last:rounded-r-sm ${levelColors[l.id]?.badge ?? ''}`}
                                                style={{ width: `${(sc[l.id] / total) * 100}%` }}
                                              >
                                                {sc[l.id]}
                                              </span>
                                            ) : null,
                                          )}
                                        </span>
                                      )}
                                    </span>
                                  </div>
                                );
                              })}
                            </button>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 text-xs text-neutral-500">{note}</td>
                  </tr>
                  {picked?.ploId === row.ploId && (
                    <tr>
                      <td colSpan={columns.length + 2} className="px-3 pb-3">
                        <div className="rounded-md border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-neutral-900">
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-medium">
                              {row.ploCode},{' '}
                              {picked.year == null ? 'courses with no year set' : `Year ${picked.year}`}
                            </p>
                            <button type="button" onClick={() => setPicked(null)} className="text-xs text-neutral-500 hover:underline">
                              Close
                            </button>
                          </div>
                          <table className="mt-2 w-full text-left text-sm">
                            <thead className="text-xs text-neutral-500">
                              <tr>
                                <th className="py-1 pr-3 font-medium">Course</th>
                                <th className="py-1 pr-3 font-medium">Title</th>
                                <th className="py-1 pr-3 text-center font-medium">Sem</th>
                                <th className="py-1 font-medium">Levels</th>
                              </tr>
                            </thead>
                            <tbody>
                              {row.courses
                                .filter((c) => (c.yearLevel ?? null) === picked.year)
                                .sort((a, b) => termLabel(a.term).localeCompare(termLabel(b.term)) || a.courseCode.localeCompare(b.courseCode))
                                .map((c) => (
                                  <tr key={c.courseCode} className="border-t border-neutral-200 dark:border-neutral-800">
                                    <td className="whitespace-nowrap py-1 pr-3 font-medium">{c.courseCode}</td>
                                    <td className="py-1 pr-3">{c.courseTitle}</td>
                                    <td className="py-1 pr-3 text-center">{termLabel(c.term)}</td>
                                    <td className="py-1">
                                      {levels
                                        .filter((l) => (c.countsByLevelId[l.id] ?? 0) > 0)
                                        .map((l) => `${l.displayCode}${c.countsByLevelId[l.id] > 1 ? ` ×${c.countsByLevelId[l.id]}` : ''}`)
                                        .join(', ')}
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
