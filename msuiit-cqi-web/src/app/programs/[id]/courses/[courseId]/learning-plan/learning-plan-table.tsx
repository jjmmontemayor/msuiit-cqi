"use client";

import { useState, useTransition } from "react";
import {
  deleteLearningPlanEntry,
  updateLearningPlanEntry,
  reorderLearningPlanEntries,
} from "@/app/actions";
import type { AssessmentTask, Clo, LearningPlanEntry } from "@/lib/api";
import { weeksUsed } from "@/lib/weeks";
import { EntryForm } from "@/app/programs/[id]/courses/[courseId]/learning-plan/entry-form";
import { EntryAssessments } from "@/app/programs/[id]/courses/[courseId]/learning-plan/entry-assessments";
import { DeleteButton, EditButton } from "@/components/icon-buttons";

export function LearningPlanTable({
  programId,
  courseId,
  offeringId,
  entries,
  tasks,
  clos,
  weeks,
}: {
  programId: string;
  courseId: string;
  offeringId: string;
  entries: LearningPlanEntry[];
  tasks: AssessmentTask[];
  clos: Clo[];
  weeks?: number | null;
}) {
  const [rows, setRows] = useState(entries);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleDrop(targetIndex: number) {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      return;
    }
    const next = [...rows];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(targetIndex, 0, moved);
    setRows(next);
    setDragIndex(null);
    startTransition(async () => {
      await reorderLearningPlanEntries(
        programId,
        courseId,
        next.map((e) => e.id),
      );
    });
  }

  return (
    <div className="mt-3 overflow-x-auto rounded-md border border-neutral-200 dark:border-neutral-800">
      <table className="min-w-full text-sm">
        <thead className="bg-neutral-100 dark:bg-neutral-900">
          <tr>
            <th className="w-6 px-2 py-2" />
            <th className="px-3 py-2 text-left">Week</th>
            <th className="px-3 py-2 text-left">Topics</th>
            <th className="px-3 py-2 text-left">Lesson Outcome</th>
            <th className="px-3 py-2 text-left">CLO</th>
            <th className="px-3 py-2 text-left">Methodology</th>
            <th className="px-3 py-2 text-left">Resources</th>
            <th className="px-3 py-2 text-left">Assessment</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody className={isPending ? "opacity-50" : undefined}>
          {rows.map((entry, i) =>
            entry.id === editingId ? (
              <tr
                key={entry.id}
                className="border-t border-neutral-200 dark:border-neutral-800"
              >
                <td colSpan={9} className="p-3">
                  <EntryForm
                    action={updateLearningPlanEntry.bind(
                      null,
                      programId,
                      courseId,
                      entry.id,
                    )}
                    clos={clos}
                    weeks={weeks}
                    usedWeeks={weeksUsed(rows, entry.id)}
                    entry={entry}
                    title={`Edit ${entry.weekLabel}`}
                    submitLabel="Save"
                    onDone={() => setEditingId(null)}
                  />
                </td>
              </tr>
            ) : (
            <tr
              key={entry.id}
              draggable
              onDragStart={() => setDragIndex(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(i)}
              className={`border-t border-neutral-200 align-top dark:border-neutral-800 ${
                dragIndex === i ? "opacity-40" : ""
              }`}
            >
              <td className="cursor-grab px-2 py-2 text-center text-neutral-400 active:cursor-grabbing">
                &#8942;&#8942;
              </td>
              <td className="whitespace-nowrap px-3 py-2 font-medium">
                {entry.weekLabel}
              </td>
              <td className="px-3 py-2">{entry.topics}</td>
              <td className="whitespace-pre-line px-3 py-2 text-neutral-600 dark:text-neutral-400">
                {entry.lessonOutcome}
              </td>
              <td className="px-3 py-2">{entry.coLabels}</td>
              <td className="whitespace-pre-line px-3 py-2 text-neutral-600 dark:text-neutral-400">
                {entry.methodology}
              </td>
              <td className="whitespace-pre-line px-3 py-2 text-neutral-600 dark:text-neutral-400">
                {entry.learningResources}
              </td>
              <td className="min-w-48 px-3 py-2 text-neutral-600 dark:text-neutral-400">
                <EntryAssessments
                  programId={programId}
                  courseId={courseId}
                  offeringId={offeringId}
                  entryId={entry.id}
                  tasks={tasks.filter((t) => t.learningPlanEntryId === entry.id)}
                  weekClos={clos.filter((c) =>
                    (entry.coLabels ?? "")
                      .split(",")
                      .some((l) => l.trim() === c.code),
                  )}
                />
                {entry.assessment &&
                  !tasks.some((t) => t.learningPlanEntryId === entry.id) && (
                    <p className="mt-1 text-xs text-neutral-500">
                      {entry.assessment}
                    </p>
                  )}
              </td>
              <td className="px-3 py-2">
                <div className="flex items-center gap-1">
                  <EditButton
                    title={`Edit ${entry.weekLabel}`}
                    onClick={() => setEditingId(entry.id)}
                  />
                  <form
                    action={deleteLearningPlanEntry.bind(
                      null,
                      programId,
                      courseId,
                      entry.id,
                    )}
                  >
                    <DeleteButton />
                  </form>
                </div>
              </td>
            </tr>
            ),
          )}
        </tbody>
      </table>
      {!!weeks && weeksUsed(rows) > weeks && (
        <p className="border-t border-neutral-200 px-3 py-2 text-xs text-red-600 dark:border-neutral-800 dark:text-red-400">
          The plan runs {weeksUsed(rows)} weeks; this course has {weeks}.
        </p>
      )}
    </div>
  );
}
