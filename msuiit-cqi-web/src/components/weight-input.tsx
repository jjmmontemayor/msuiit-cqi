"use client";

import { useState } from "react";

// A percentage that may not take a CLO's tasks past 100%. Typing more than
// what is left turns it red and says so. What was typed stays in the field, but
// is not saved until it is lowered (the input's max also stops the form being
// sent).
export function WeightInput({
  name,
  defaultValue,
  max,
  label,
  autoSubmit = false,
  className,
}: {
  name: string;
  defaultValue: number;
  // The most this task can take: 100 minus the other tasks of the CLO.
  max: number;
  label: string;
  autoSubmit?: boolean;
  className: string;
}) {
  const [value, setValue] = useState(String(defaultValue));
  const over = value !== "" && Number(value) > max;

  return (
    <div className="relative">
      <input
        name={name}
        type="number"
        min={0}
        max={Math.max(max, 0)}
        value={value}
        aria-invalid={over}
        title={
          over
            ? `Not allowed: ${label} would go past 100%. At most ${max}% is left.`
            : undefined
        }
        onChange={(e) => setValue(e.target.value)}
        onBlur={(e) => {
          if (autoSubmit && !over && value !== String(defaultValue)) {
            e.currentTarget.form?.requestSubmit();
          }
        }}
        className={`${className} ${
          over ? "border-red-500 bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200" : ""
        }`}
      />
      {over && (
        <p
          role="alert"
          className="absolute left-0 top-full z-10 mt-0.5 w-44 rounded border border-red-300 bg-white p-1 text-[10px] leading-tight text-red-600 shadow dark:border-red-800 dark:bg-neutral-950 dark:text-red-400"
        >
          Not saved: would pass 100%. At most {Math.max(max, 0)}% is left.
        </p>
      )}
    </div>
  );
}
