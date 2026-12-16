"use client";

import { useState } from "react";

interface CloOption {
  id: string;
  code: string;
  // What is left of this CLO's 100% without this task.
  weightLeft: number;
}

const input =
  "w-16 rounded-md border border-neutral-300 px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-900";

// Scored once, counted toward several CLOs: tick the CLOs and split the task's
// max score between them (for example 60 and 40 of 100). The points add up to
// the max score, so each CLO's share of a student's score is worked out for
// them in the grading sheet.
export function TaskClosEditor({
  action,
  clos,
  maxScore,
  current,
}: {
  action: (formData: FormData) => void | Promise<void>;
  clos: CloOption[];
  maxScore: number;
  current: Record<string, { points: number; weight: number }>;
}) {
  const [rows, setRows] = useState(current);
  const used = clos.filter((c) => rows[c.id]);
  const total = used.reduce((sum, c) => sum + (rows[c.id]?.points ?? 0), 0);
  const balanced = total === maxScore;

  return (
    <details className="text-xs">
      <summary className="cursor-pointer select-none text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200">
        {used.length > 1
          ? `Counts toward ${used.map((c) => c.code).join(" + ")}`
          : "Also count toward other CLOs"}
      </summary>
      <form action={action} className="mt-2 space-y-2 rounded-md border border-neutral-200 p-2 dark:border-neutral-800">
        <p className="text-neutral-500">
          One score out of {maxScore}. Split the {maxScore} points between the
          CLOs this task counts toward.
        </p>
        <div className="grid grid-cols-[auto_1fr_5rem_5rem] items-center gap-x-3 gap-y-1">
          <span />
          <span />
          <span className="text-neutral-500">Points</span>
          <span className="text-neutral-500">Weight (%)</span>
          {clos.map((c) => {
            const row = rows[c.id];
            return (
              <div key={c.id} className="contents">
                <input
                  type="checkbox"
                  name={`use:${c.id}`}
                  checked={!!row}
                  onChange={(e) =>
                    setRows((all) => {
                      const next = { ...all };
                      if (e.target.checked) next[c.id] = { points: 0, weight: 0 };
                      else delete next[c.id];
                      return next;
                    })
                  }
                  aria-label={`Count toward ${c.code}`}
                />
                <span>{c.code}</span>
                <input
                  type="number"
                  name={`points:${c.id}`}
                  min={0}
                  max={maxScore}
                  disabled={!row}
                  value={row?.points ?? ""}
                  onChange={(e) =>
                    setRows((all) => ({
                      ...all,
                      [c.id]: { ...all[c.id], points: Number(e.target.value) },
                    }))
                  }
                  className={input}
                />
                <input
                  type="number"
                  name={`weight:${c.id}`}
                  min={0}
                  max={Math.max(c.weightLeft, 0)}
                  disabled={!row}
                  title={`At most ${Math.max(c.weightLeft, 0)}% is left in ${c.code}`}
                  value={row?.weight ?? ""}
                  onChange={(e) =>
                    setRows((all) => ({
                      ...all,
                      [c.id]: {
                        ...all[c.id],
                        weight: Math.min(Number(e.target.value), Math.max(c.weightLeft, 0)),
                      },
                    }))
                  }
                  className={input}
                />
              </div>
            );
          })}
        </div>
        {used.length > 1 && (
          <p className={balanced ? "text-neutral-500" : "text-red-600 dark:text-red-400"}>
            {balanced
              ? `Points add up to ${maxScore}.`
              : `Points add up to ${total}, but the max score is ${maxScore}.`}
          </p>
        )}
        <button
          type="submit"
          disabled={used.length > 1 && !balanced}
          className="rounded-md border border-neutral-300 px-3 py-1 hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-900"
        >
          Save
        </button>
      </form>
    </details>
  );
}
