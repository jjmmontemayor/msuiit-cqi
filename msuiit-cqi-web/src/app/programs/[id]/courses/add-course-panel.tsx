"use client";

import { useMemo, useState } from "react";
import type { Course } from "@/lib/api";
import { TERM_LABELS } from "@/lib/term-labels";

const input =
  "mt-1 w-full rounded-md border border-neutral-300 px-3 py-1.5 text-sm dark:border-neutral-700 dark:bg-neutral-900";
const locked = "bg-neutral-100 text-neutral-600 dark:bg-neutral-800";
const submit =
  "rounded-md bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300";

// One form for both cases. Typing a code that is already in the catalog fills
// in that course's details (and links it); any other code creates a new course.
export function AddCoursePanel({
  availableCourses,
  linkedCodes,
  action,
  open,
}: {
  availableCourses: Course[];
  // Codes of courses already in this program.
  linkedCodes: string[];
  action: (formData: FormData) => void | Promise<void>;
  open?: boolean;
}) {
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [credits, setCredits] = useState("3");
  const [weeks, setWeeks] = useState("18");
  const [description, setDescription] = useState("");
  const [prerequisites, setPrerequisites] = useState("");
  const [remarks, setRemarks] = useState("");
  const [focused, setFocused] = useState(false);

  const q = code.trim().toLowerCase();
  const match = q
    ? availableCourses.find((c) => c.code.toLowerCase() === q)
    : undefined;
  const alreadyLinked = !match && linkedCodes.some((c) => c.toLowerCase() === q);

  const suggestions = useMemo(
    () =>
      q && !match
        ? availableCourses
            .filter(
              (c) =>
                c.code.toLowerCase().includes(q) ||
                c.title.toLowerCase().includes(q),
            )
            .slice(0, 8)
        : [],
    [availableCourses, q, match],
  );

  // Once the course is added, start over so the form is ready for the next one.
  async function submitAndReset(formData: FormData) {
    await action(formData);
    setCode('');
    setTitle('');
    setCredits('3');
    setWeeks('18');
    setDescription('');
    setPrerequisites('');
    setRemarks('');
  }

  function fill(c: Course) {
    setCode(c.code);
    setTitle(c.title);
    setCredits(c.credits != null ? String(c.credits) : "");
    setWeeks(c.weeks != null ? String(c.weeks) : "");
    setDescription(c.description ?? "");
    setPrerequisites(c.prerequisites ?? "");
    setRemarks(c.prerequisiteRemarks ?? "");
    setFocused(false);
  }

  function changeCode(value: string) {
    const hit = availableCourses.find(
      (c) => c.code.toLowerCase() === value.trim().toLowerCase(),
    );
    setCode(value);
    // Typing reopens the suggestions even if picking one closed them.
    setFocused(true);
    if (hit) fill(hit);
    else if (match) {
      // Left an existing course: clear what it filled in.
      setTitle("");
      setDescription("");
      setPrerequisites("");
      setRemarks("");
    }
  }

  return (
    <details
      open={open}
      className="rounded-md border border-neutral-200 dark:border-neutral-800"
    >
      <summary className="cursor-pointer select-none px-4 py-2.5 text-sm font-medium">
        + Add course
      </summary>
      <form
        action={submitAndReset}
        className="grid gap-3 border-t border-neutral-200 p-4 dark:border-neutral-800"
      >
        <input type="hidden" name="courseId" value={match?.id ?? ""} />
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="relative text-sm">
            Code
            <input
              name="code"
              required
              maxLength={20}
              autoComplete="off"
              placeholder="CSC101"
              value={code}
              onChange={(e) => changeCode(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              className={input}
            />
            {focused && suggestions.length > 0 && (
              <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-md border border-neutral-200 bg-white py-1 text-sm shadow-lg dark:border-neutral-700 dark:bg-neutral-950">
                {suggestions.map((c) => (
                  <li
                    key={c.id}
                    // mousedown runs before the input's blur closes the list.
                    onMouseDown={(e) => {
                      e.preventDefault();
                      fill(c);
                    }}
                    className="cursor-pointer px-3 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <span className="font-medium">{c.code}</span>
                    <span className="ml-2 text-neutral-600 dark:text-neutral-400">
                      {c.title}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </label>
          <label className="text-sm sm:col-span-2">
            Title
            <input
              name="title"
              required
              maxLength={255}
              value={title}
              readOnly={!!match}
              onChange={(e) => setTitle(e.target.value)}
              className={`${input} ${match ? locked : ""}`}
            />
          </label>
        </div>

        {match && (
          <p className="text-xs text-neutral-500">
            {match.code} is already in the course catalog. Its details are
            filled in and it will be added to this program.
          </p>
        )}
        {alreadyLinked && (
          <p className="text-xs text-red-600">
            {code.trim()} is already in this program.
          </p>
        )}

        <label className="text-sm">
          Description
          <textarea
            name="description"
            rows={3}
            value={description}
            readOnly={!!match}
            onChange={(e) => setDescription(e.target.value)}
            className={`${input} ${match ? locked : ""}`}
          />
        </label>

        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm">
            Prerequisite course (optional)
            <select
              name="prerequisites"
              value={prerequisites}
              disabled={!!match}
              onChange={(e) => setPrerequisites(e.target.value)}
              className={`${input} ${match ? locked : ""}`}
            >
              <option value="">None</option>
              {prerequisites && !availableCourses.some((c) => c.code === prerequisites) && (
                <option value={prerequisites}>{prerequisites}</option>
              )}
              {availableCourses.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Additional remarks (optional)
            <input
              name="prerequisiteRemarks"
              maxLength={255}
              value={remarks}
              readOnly={!!match}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. 3rd year standing, 90% of the course completed"
              className={`${input} ${match ? locked : ""}`}
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <label className="text-sm">
            Units
            <input
              name="credits"
              type="number"
              min={0}
              value={credits}
              readOnly={!!match}
              onChange={(e) => setCredits(e.target.value)}
              className={`${input} ${match ? locked : ""}`}
            />
          </label>
          <label className="text-sm">
            Weeks
            <input
              name="weeks"
              type="number"
              min={1}
              max={52}
              value={weeks}
              readOnly={!!match}
              onChange={(e) => setWeeks(e.target.value)}
              className={`${input} ${match ? locked : ""}`}
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="text-sm">
            Year
            <select name="yearLevel" defaultValue="" className={input}>
              <option value="">&mdash;</option>
              {[1, 2, 3, 4, 5, 6].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Semester
            <select name="term" defaultValue="" className={input}>
              <option value="">&mdash;</option>
              {["1st Sem", "2nd Sem", "Summer"].map((t) => (
                <option key={t} value={t}>
                  {TERM_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Category
            <select name="category" defaultValue="" className={input}>
              <option value="">Uncategorized</option>
              <option value="MAJOR">Major</option>
              <option value="MINOR">Minor</option>
              <option value="ELECTIVE">Elective</option>
            </select>
          </label>
        </div>

        <div>
          <button type="submit" disabled={alreadyLinked} className={submit}>
            Add Course
          </button>
        </div>
      </form>
    </details>
  );
}
