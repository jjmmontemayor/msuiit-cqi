"use client";

import { useId, useTransition } from "react";
import {
  addEntryAssessment,
  deleteAssessmentTask,
  setAssessmentIncluded,
  setEntryTaskClos,
} from "@/app/actions";
import type { AssessmentTask, Clo } from "@/lib/api";
import { ASSESSMENT_TYPES } from "@/app/programs/[id]/courses/[courseId]/learning-plan/presets";

// Assessments of one learning plan week: bordered chips (remove with x, tick
// to count the assessment toward CLO computation) plus a field to add more.
// When the week targets several CLOs, each assessment picks which of them it
// counts toward.
export function EntryAssessments({
  programId,
  courseId,
  offeringId,
  entryId,
  tasks,
  weekClos,
}: {
  programId: string;
  courseId: string;
  offeringId: string;
  entryId: string;
  tasks: AssessmentTask[];
  weekClos: Clo[];
}) {
  const [isPending, startTransition] = useTransition();
  const typesId = useId();

  const linksOf = (t: AssessmentTask) =>
    t.clos && t.clos.length > 0
      ? t.clos
      : t.cloId
        ? [{ cloId: t.cloId, weight: t.weight }]
        : [];

  function toggleClo(t: AssessmentTask, cloId: string, on: boolean) {
    const links = linksOf(t);
    // In the week's CLO order, keeping the weight each one already has.
    const chosen = weekClos
      .filter((c) => (c.id === cloId ? on : links.some((l) => l.cloId === c.id)))
      .map((c) => ({
        cloId: c.id,
        weight: links.find((l) => l.cloId === c.id)?.weight ?? 0,
      }));
    startTransition(() =>
      setEntryTaskClos(programId, courseId, t.id, t.maxScore, chosen),
    );
  }

  return (
    <div className={isPending ? "opacity-50" : undefined}>
      <div className="flex flex-wrap gap-1">
        {tasks.map((t) => (
          <span
            key={t.id}
            className="inline-flex flex-wrap items-center gap-1 rounded-md border border-neutral-300 px-2 py-0.5 text-xs dark:border-neutral-700"
          >
            <input
              type="checkbox"
              checked={t.included}
              title="Include in CLO computation"
              aria-label={`Include ${t.name} in CLO computation`}
              onChange={(e) =>
                startTransition(() =>
                  setAssessmentIncluded(
                    programId,
                    courseId,
                    t.id,
                    e.target.checked,
                  ),
                )
              }
            />
            <span className={t.included ? undefined : "text-neutral-500"}>
              {t.name}
            </span>
            <button
              type="button"
              title="Remove"
              aria-label={`Remove ${t.name}`}
              onClick={() =>
                startTransition(() =>
                  deleteAssessmentTask(programId, courseId, t.id),
                )
              }
              className="text-neutral-400 hover:text-red-600"
            >
              &times;
            </button>
            {weekClos.length > 1 && (
              <span className="flex basis-full flex-wrap gap-x-2 text-neutral-500">
                {weekClos.map((c) => {
                  const links = linksOf(t);
                  const on = links.some((l) => l.cloId === c.id);
                  return (
                    <label key={c.id} className="flex items-center gap-0.5">
                      <input
                        type="checkbox"
                        checked={on}
                        // At least one CLO stays.
                        disabled={isPending || (on && links.length === 1)}
                        aria-label={`${t.name} counts toward ${c.code}`}
                        onChange={(e) => toggleClo(t, c.id, e.target.checked)}
                      />
                      {c.code}
                    </label>
                  );
                })}
              </span>
            )}
          </span>
        ))}
      </div>
      {/* Pick a type from the list, or type any other name. */}
      <form
        action={(formData) => {
          const name = String(formData.get("name") ?? "").trim();
          if (!name) return;
          startTransition(() =>
            addEntryAssessment(programId, courseId, offeringId, entryId, name),
          );
        }}
        className="mt-1 flex gap-1"
      >
        <input
          name="name"
          required
          list={typesId}
          autoComplete="off"
          placeholder="Add assessment…"
          aria-label="New assessment"
          className="w-full min-w-0 rounded-md border border-neutral-300 px-2 py-1 text-xs dark:border-neutral-700 dark:bg-neutral-900"
        />
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md border border-neutral-300 px-2 py-1 text-xs hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
        >
          Add
        </button>
        <datalist id={typesId}>
          {ASSESSMENT_TYPES.map(([type]) => (
            <option key={type} value={type} />
          ))}
        </datalist>
      </form>
    </div>
  );
}
