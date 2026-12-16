"use client";

import { useState } from "react";

// A percentage that may not take a CLO's tasks past 100%. Typing more than
// what is left turns it red and says so; leaving the field puts it back to the
// most that is allowed, so nothing is lost or rejected.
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
    <div>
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
          const input = e.currentTarget;
          let next = input.value;
          if (next !== "" && Number(next) > max) next = String(Math.max(max, 0));
          setValue(next);
          input.value = next;
          if (autoSubmit && next !== String(defaultValue)) {
            input.form?.requestSubmit();
          }
        }}
        className={`${className} ${
          over ? "border-red-500 bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200" : ""
        }`}
      />
      {over && (
        <p role="alert" className="mt-0.5 text-[10px] leading-tight text-red-600 dark:text-red-400">
          Not allowed: would pass 100%. At most {Math.max(max, 0)}% is left.
        </p>
      )}
    </div>
  );
}
