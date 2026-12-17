"use client";

import Link from "next/link";
import { useState } from "react";
import { DeleteButton, DoneButton, EditButton } from "@/components/icon-buttons";
import { ConfirmForm } from "@/app/programs/[id]/courses/[courseId]/learning-plan/confirm-form";
import { TERM_LABELS } from "@/lib/term-labels";

const YEARS = [1, 2, 3, 4, 5, 6];
const TERMS = Object.keys(TERM_LABELS);

const field =
  "w-full rounded border border-neutral-300 bg-white px-1.5 py-0.5 text-sm dark:border-neutral-700 dark:bg-neutral-900";

// One course in the combined curriculum table. Read-only until its pencil is
// clicked; then every editable cell becomes a field in the same column, so the
// columns keep their widths. Text fields save when you leave them (or press
// Enter), the year and semester selects save as soon as they change.
export function CourseTableRow({
  id,
  href,
  code,
  title,
  electiveGroup,
  yearLevel,
  term,
  credits,
  yearLabel,
  termLabel,
  unitsLabel,
  categoryLabel,
  detailsAction,
  scheduleAction,
  deleteAction,
  categoryEditor,
  tone,
}: {
  id: string;
  href: string;
  code: string;
  title: string;
  electiveGroup: string | null;
  yearLevel: number | null;
  term: string | null;
  credits: number | null;
  yearLabel: string;
  termLabel: string;
  unitsLabel: string;
  categoryLabel: string;
  detailsAction: (formData: FormData) => void | Promise<void>;
  scheduleAction: (formData: FormData) => void | Promise<void>;
  deleteAction: () => Promise<void>;
  categoryEditor: React.ReactNode;
  tone: string;
}) {
  const [editing, setEditing] = useState(false);
  // Controlled, so React's form reset after a save can't flip a field back to
  // its old value while the page reloads.
  const [codeValue, setCodeValue] = useState(code);
  const [titleValue, setTitleValue] = useState(title);
  const [creditsValue, setCreditsValue] = useState(credits == null ? "" : String(credits));
  const [yearValue, setYearValue] = useState(yearLevel == null ? "" : String(yearLevel));
  const [termValue, setTermValue] = useState(term ?? "");
  const detailsForm = `details-${id}`;
  const scheduleForm = `schedule-${id}`;

  const saveOnBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const saved: Record<string, string> = {
      code,
      title,
      credits: credits == null ? "" : String(credits),
    };
    if (input.value !== saved[input.name] && input.form?.checkValidity()) {
      input.form.requestSubmit();
    }
  };
  const saveSchedule = (
    e: React.ChangeEvent<HTMLSelectElement>,
    set: (value: string) => void,
  ) => {
    set(e.currentTarget.value);
    const form = e.currentTarget.form;
    // Wait for the new value to reach the select before the form is read.
    queueMicrotask(() => form?.requestSubmit());
  };

  return (
    <tr
      className={`border-t border-neutral-200 dark:border-neutral-800 ${tone} ${
        editing ? "ring-1 ring-inset ring-neutral-400" : ""
      }`}
    >
      <td className="whitespace-nowrap px-3 py-2 font-medium">
        {editing ? (
          <input
            form={detailsForm}
            name="code"
            required
            maxLength={20}
            value={codeValue}
            onChange={(e) => setCodeValue(e.target.value)}
            aria-label={`Code of ${code}`}
            onBlur={saveOnBlur}
            className={`${field} w-24`}
          />
        ) : (
          <Link href={href} className="hover:underline">
            {code}
          </Link>
        )}
      </td>
      <td className="px-3 py-2 text-neutral-600 dark:text-neutral-400">
        {editing ? (
          <input
            form={detailsForm}
            name="title"
            required
            maxLength={255}
            value={titleValue}
            onChange={(e) => setTitleValue(e.target.value)}
            aria-label={`Title of ${code}`}
            onBlur={saveOnBlur}
            className={field}
          />
        ) : (
          <>
            {title}
            {electiveGroup && (
              <span className="ml-2 text-xs text-neutral-400">
                ({electiveGroup})
              </span>
            )}
          </>
        )}
      </td>
      <td className="whitespace-nowrap px-3 py-2">
        {editing ? (
          <select
            form={scheduleForm}
            name="yearLevel"
            value={yearValue}
            aria-label={`Year for ${code}`}
            onChange={(e) => saveSchedule(e, setYearValue)}
            className={field}
          >
            <option value="">&mdash;</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        ) : (
          yearLabel
        )}
      </td>
      <td className="whitespace-nowrap px-3 py-2">
        {editing ? (
          <select
            form={scheduleForm}
            name="term"
            value={termValue}
            aria-label={`Semester for ${code}`}
            onChange={(e) => saveSchedule(e, setTermValue)}
            className={field}
          >
            <option value="">&mdash;</option>
            {TERMS.map((t) => (
              <option key={t} value={t}>
                {TERM_LABELS[t]}
              </option>
            ))}
            {term && !TERMS.includes(term) && (
              <option value={term}>{term}</option>
            )}
          </select>
        ) : (
          termLabel
        )}
      </td>
      <td className="whitespace-nowrap px-3 py-2 text-right">
        {editing ? (
          <input
            form={detailsForm}
            name="credits"
            type="number"
            min={0}
            value={creditsValue}
            onChange={(e) => setCreditsValue(e.target.value)}
            aria-label={`Units of ${code}`}
            onBlur={saveOnBlur}
            className={`${field} w-16 text-right`}
          />
        ) : (
          unitsLabel
        )}
      </td>
      <td className="whitespace-nowrap px-3 py-2">
        {editing ? categoryEditor : categoryLabel}
      </td>
      <td className="px-3 py-2 text-right">
        <form id={detailsForm} action={detailsAction} />
        <form id={scheduleForm} action={scheduleAction} />
        {editing ? (
          <div className="flex items-center justify-end gap-1">
            <ConfirmForm
              action={deleteAction}
              message={`Delete ${code}? It is removed from this program, and from the catalog if no other program uses it.`}
            >
              <DeleteButton title={`Delete ${code}`} />
            </ConfirmForm>
            <DoneButton
              title={`Done editing ${code}`}
              onClick={() => setEditing(false)}
              className="inline-flex items-center justify-center rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800"
            />
          </div>
        ) : (
          <EditButton title={`Edit ${code}`} onClick={() => setEditing(true)} />
        )}
      </td>
    </tr>
  );
}
