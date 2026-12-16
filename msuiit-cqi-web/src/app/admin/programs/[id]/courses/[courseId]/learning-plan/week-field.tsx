"use client";

import { useState } from "react";
import { parseWeeks, weekCount } from "@/lib/weeks";

// How many weeks a learning plan entry runs. Which weeks those are follows
// from the order of the entries. A label that isn't week numbers (such as
// "Midterm") stays a free-text field. Going past the course's weeks is warned
// about, not blocked.
export function WeekField({
  weeks,
  usedWeeks,
  defaultValue,
  className,
}: {
  weeks: number | null | undefined;
  // Weeks taken by the plan's other entries.
  usedWeeks: number;
  defaultValue?: string;
  className: string;
}) {
  const initial = defaultValue ? weekCount(defaultValue) : 1;
  const [count, setCount] = useState(initial);
  const total = usedWeeks + count;
  const over = !!weeks && total > weeks;

  if (defaultValue && !parseWeeks(defaultValue)) {
    return (
      <label className="text-sm">
        Week label
        <input
          name="weekLabel"
          required
          defaultValue={defaultValue}
          className={`mt-1 ${className}`}
        />
      </label>
    );
  }

  return (
    <label className="text-sm">
      Number of weeks
      <input
        name="weekCount"
        type="number"
        required
        min={1}
        defaultValue={initial}
        onChange={(e) => setCount(Number(e.target.value))}
        aria-invalid={over}
        className={`mt-1 ${className} ${over ? "border-red-500" : ""}`}
      />
      {over && (
        <span role="alert" className="mt-1 block text-xs text-red-600 dark:text-red-400">
          The plan would run {total} weeks; this course has {weeks}.
        </span>
      )}
    </label>
  );
}
